<?php

namespace App\Http\Controllers;

use App\Services\Access;
use App\Services\Checkout;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class BusinessController
{
    private function assets(): array
    {
        $path = public_path('build/manifest.json');
        abort_unless(is_file($path), 503, 'Build frontend belum tersedia.');
        $manifest = json_decode(file_get_contents($path), true);
        $entry = 'resources/js/terminal.tsx';
        abort_unless(isset($manifest[$entry]), 503, 'Jalankan npm run build.');
        $files = [];
        $visit = function ($key) use (&$visit, &$files, $manifest) {
            $chunk = $manifest[$key];
            if (isset($files[$chunk['file']])) {
                return;
            }
            $files[$chunk['file']] = true;
            foreach ($chunk['css'] ?? [] as $css) {
                $files[$css] = true;
            }
            foreach ($chunk['imports'] ?? [] as $import) {
                $visit($import);
            }
        };
        $visit($entry);

        return array_map(fn ($file) => '/build/'.$file, array_keys($files));
    }

    public function shell()
    {
        return response()->view('terminal', ['assets' => $this->assets()])->header('Cache-Control', 'no-store');
    }

    public function worker()
    {
        $assets = [...$this->assets(), '/kasir', '/manifest.webmanifest', '/kasir.webmanifest', '/satuusaha.svg', '/satuusaha-192.png', '/satuusaha-512.png'];
        $worker = file_get_contents(resource_path('js/worker.js'));
        $version = hash('sha256', json_encode($assets).$worker.file_get_contents(resource_path('views/terminal.blade.php')).file_get_contents(public_path('manifest.webmanifest')).file_get_contents(public_path('kasir.webmanifest')));

        return response('const version="su-pos-'.$version.'", assets='.json_encode($assets).";\n".$worker)
            ->header('Content-Type', 'application/javascript')->header('Cache-Control', 'no-cache');
    }

    public function terminal(Request $r)
    {
        $device = $r->validate(['device' => 'required|uuid'])['device'];
        $id = auth()->id();
        $issued = now()->timestamp;
        $grant = Crypt::encryptString(json_encode(compact('device', 'id', 'issued')));
        $products = DB::table('pos_products')->where('active', 1)->orderBy('name')->get(['id', 'name', 'price']);
        $recipes = DB::table('pos_recipe')->whereIn('product', $products->pluck('id'))->orderBy('material')->get()->groupBy('product');
        foreach ($products as $product) {
            $product->recipe = collect($recipes[$product->id] ?? [])->mapWithKeys(fn ($row) => [$row->material => (int) round($row->qty * 1000)]);
        }
        $stock = DB::table('pos_materials')->pluck('stock', 'id')->map(fn ($qty) => (int) round($qty * 1000));

        return response()->json(compact('grant', 'issued', 'device', 'id', 'products', 'stock') + ['name' => $r->user()->name, 'receipt' => DB::table('pos_settings')->find(1)])->header('Cache-Control', 'no-store');
    }

    public function activate(Request $r)
    {
        $r->validate(['password' => 'required|current_password', 'device' => 'required|uuid', 'recovery' => 'nullable|string|max:2048']);
        $id = auth()->id();
        abort_unless($r->integer('actor') === $id, 403);
        $device = $r->device;
        $secret = base64_encode(random_bytes(32));
        if ($r->filled('recovery')) {
            $saved = $this->decode($r->recovery);
            abort_unless($saved['id'] === $id && $saved['device'] === $device && isset($saved['secret']), 403);
            $secret = $saved['secret'];
        }
        $recovery = Crypt::encryptString(json_encode(compact('id', 'device', 'secret')));

        return response()->json(compact('secret', 'recovery'))->header('Cache-Control', 'no-store');
    }

    private function decode(string $value): array
    {
        try {
            return json_decode(Crypt::decryptString($value), true);
        } catch (DecryptException) {
            abort(403, 'Izin perangkat tidak valid.');
        }
    }

    public function catalog()
    {
        $products = DB::table('pos_products as p')->join('pos_recipe as r', 'p.id', '=', 'r.product')->join('pos_materials as m', 'r.material', '=', 'm.id')->where('p.active', 1)->groupBy('p.id', 'p.name', 'p.price')->selectRaw('p.id,p.name,p.price,CAST(FLOOR(MIN(m.stock/r.qty)) AS UNSIGNED) as available')->orderBy('p.name')->get();
        $sales = DB::table('pos_sales')->when(! Access::allowed('all-sales'), fn ($q) => $q->where('actor', auth()->id()))->orderByDesc('id')->limit(50)->get()->map(fn ($s) => Checkout::receipt($s));

        return compact('products', 'sales');
    }

    public function sell(Request $request)
    {
        $data = $request->validate(['token' => 'required|uuid', 'items' => 'required|array|list|min:1|max:200', 'items.*.id' => 'required|integer|distinct|min:1', 'items.*.qty' => 'required|integer|min:1|max:100000', 'items.*.price' => 'required|integer|min:1|max:2000000000', 'method' => 'required|in:Tunai,Transfer,QRIS', 'paid' => 'required|integer|min:1|max:1000000000000']);

        if ($request->has('grant')) {
            $offline = $request->validate(['grant' => 'required|string|max:2048', 'device' => 'required|uuid', 'sold' => 'required|integer', 'items.*.recipe' => 'required|array|min:1', 'items.*.recipe.*' => 'required|integer|min:1']);
            $grant = $this->decode($offline['grant']);
            abort_unless(isset($grant['issued']) && $grant['id'] === auth()->id() && $grant['device'] === $offline['device'], 403, 'Login dengan akun kasir asal.');
            $sold = (int) $offline['sold'];
            abort_unless($data['method'] === 'Tunai' && $sold >= $grant['issued'] && $sold <= min(now()->timestamp + 120, $grant['issued'] + 86400), 422, 'Waktu atau metode transaksi offline tidak valid.');
            $data['sold'] = $sold;
            foreach ($data['items'] as $index => &$item) {
                $item['recipe'] = $offline['items'][$index]['recipe'];
            }
            unset($item);
        }

        if (! isset($data['sold'])) {
            return Checkout::record($data, auth()->id());
        }
        $key = ['actor' => auth()->id(), 'token' => $data['token']];
        try {
            $receipt = Checkout::record($data, auth()->id());
            DB::table('pos_sync_issues')->where($key)->delete();

            return $receipt;
        } catch (HttpExceptionInterface $e) {
            if ($e->getStatusCode() === 409) {
                DB::table('pos_sync_issues')->upsert([$key + [
                    'reason' => $e->getMessage(),
                    'items' => json_encode(collect($data['items'])->map(fn ($item) => ['id' => $item['id'], 'qty' => $item['qty']])),
                    'sold_at' => Carbon::createFromTimestamp($data['sold'], config('app.timezone')),
                    'created_at' => now(), 'updated_at' => now(),
                ]], ['actor', 'token'], ['reason', 'updated_at']);
            }
            throw $e;
        }
    }

    public function inventory()
    {
        $materials = DB::table('pos_materials')->orderBy('name')->get()->each(function ($m) {
            $m->stock = (float) $m->stock;
            $m->minimum = (float) $m->minimum;
        });
        $recipes = DB::table('pos_recipe')->get()->groupBy('product');
        $products = DB::table('pos_products')->orderBy('name')->get()->each(function ($p) use ($recipes) {
            $p->active = (bool) $p->active;
            $p->recipe = ($recipes[$p->id] ?? collect())->map(fn ($r) => ['id' => $r->material, 'qty' => (float) $r->qty]);
        });

        $issues = DB::table('pos_sync_issues as i')->join('users as u', 'u.id', '=', 'i.actor')
            ->orderByDesc('i.updated_at')->get(['i.token', 'i.reason', 'i.sold_at', 'i.items', 'u.name'])
            ->each(function ($issue) use ($products) {
                $issue->items = collect(json_decode($issue->items))->map(fn ($item) => $item->qty.' × '.($products->firstWhere('id', $item->id)->name ?? '#'.$item->id))->join(', ');
            });

        return compact('materials', 'products', 'issues');
    }

    public function movements(Request $request)
    {
        $request->validate([
            'material' => 'nullable|integer|min:1',
            'kind' => 'nullable|in:in,out,adjustment,sale,transfer',
            'from' => 'nullable|date_format:Y-m-d',
            'to' => ['nullable', 'date_format:Y-m-d', Rule::when($request->filled('from'), 'after_or_equal:from')],
            'page' => 'sometimes|integer|min:1',
        ]);

        $rows = DB::table('pos_movements as v')
            ->join('pos_materials as m', 'v.material', '=', 'm.id')
            ->join('users as u', 'u.id', '=', 'v.actor')
            ->select('v.*', 'm.name', 'm.unit', 'u.name as operator')
            ->when($request->filled('material'), fn ($q) => $q->where('v.material', $request->integer('material')))
            ->when($request->filled('kind'), fn ($q) => $q->where('v.kind', $request->input('kind')))
            ->when($request->filled('from'), fn ($q) => $q->where('v.created', '>=', $request->input('from')))
            ->when($request->filled('to'), fn ($q) => $q->where('v.created', '<', $request->date('to')->addDay()))
            ->orderByDesc('v.id')->paginate(20);
        $rows->each(function ($row) {
            $row->created = Carbon::parse($row->created)->toIso8601String();
        });

        return $rows;
    }

    public function material(Request $request)
    {
        $id = $request->integer('id');
        $data = $request->validate(['id' => 'sometimes|integer|min:1|exists:pos_materials,id', 'name' => ['required', 'string', 'max:250', Rule::unique('pos_materials')->ignore($id)], 'unit' => 'required_without:id|nullable|string|max:100', 'cost' => 'required|integer|min:0|max:2000000000', 'minimum' => 'required|numeric|decimal:0,3|between:0,1000000000']);
        if ($id) {
            unset($data['unit'],$data['id']);
            DB::table('pos_materials')->where('id', $id)->update($data);
        } else {
            $id = DB::table('pos_materials')->insertGetId($data);
        }

        return compact('id');
    }

    public function stock(Request $request)
    {
        $data = $request->validate([
            'id' => 'required|integer',
            'delta' => 'required_without:target|prohibits:target|numeric|decimal:0,3|between:-1000000000,1000000000',
            'target' => 'required_without:delta|numeric|decimal:0,3|between:0,1000000000',
            'expected' => 'required_with:target|numeric|decimal:0,3|min:0',
            'note' => 'required|string|max:250',
        ]);

        return DB::transaction(function () use ($data) {
            $m = DB::table('pos_materials')->where('id', $data['id'])->lockForUpdate()->firstOrFail();
            $before = (int) round($m->stock * 1000);
            if (isset($data['target'])) {
                abort_if($before !== (int) round($data['expected'] * 1000), 409,
                    'Stok berubah sejak form dibuka. Muat ulang dan periksa kembali stok fisik.');
                $delta = (int) round($data['target'] * 1000) - $before;
                $kind = 'adjustment';
            } else {
                $delta = (int) round($data['delta'] * 1000);
                $kind = $delta > 0 ? 'in' : 'out';
            }
            abort_if(! $delta, 422, 'Jumlah stok tidak berubah.');
            abort_if($before + $delta < 0, 422, 'Stok tidak cukup untuk pengeluaran ini.');
            DB::table('pos_materials')->where('id', $m->id)->update(['stock' => ($before + $delta) / 1000]);

            return ['id' => DB::table('pos_movements')->insertGetId([
                'material' => $m->id, 'kind' => $kind, 'delta' => $delta / 1000,
                'actor' => auth()->id(), 'note' => $data['note'], 'created' => now(),
            ])];
        });
    }

    public function product(Request $request)
    {
        $id = $request->integer('id');
        $data = $request->validate(['id' => 'sometimes|integer|min:1|exists:pos_products,id', 'name' => ['required', 'string', 'max:250', Rule::unique('pos_products')->ignore($id)], 'price' => 'required|integer|min:1|max:2000000000', 'active' => 'required|boolean', 'recipe' => 'required|array|list|min:1|max:200', 'recipe.*.id' => 'required|integer|distinct|exists:pos_materials,id', 'recipe.*.qty' => 'required|numeric|decimal:0,3|between:0.001,1000000000']);

        return DB::transaction(function () use ($id, $data) {
            $items = $data['recipe'];
            unset($data['id'],$data['recipe']);
            if ($id) {
                DB::table('pos_products')->where('id', $id)->update($data);
                DB::table('pos_recipe')->where('product', $id)->delete();
            } else {
                $id = DB::table('pos_products')->insertGetId($data);
            }
            foreach ($items as $item) {
                DB::table('pos_recipe')->insert(['product' => $id, 'material' => $item['id'], 'qty' => $item['qty']]);
            }

            return compact('id');
        });
    }

    public function settings()
    {
        return ['receipt' => DB::table('pos_settings')->find(1)];
    }

    public function format(Request $request)
    {
        $data = $request->validate(['shop' => 'required|string|max:250', 'header' => 'nullable|string|max:250', 'footer' => 'nullable|string|max:250', 'width' => 'required|integer|in:58,80']);
        $data['header'] ??= '';
        $data['footer'] ??= '';
        DB::table('pos_settings')->where('id', 1)->update($data);

        return ['ok' => true];
    }

    public function entry(Request $request)
    {
        $data = $request->validate(['day' => 'required|date_format:Y-m-d', 'kind' => 'required|in:Pendapatan,Beban', 'category' => 'required|string|max:250', 'note' => 'nullable|string|max:250', 'amount' => 'required|integer|between:1,1000000000000']);
        $data['note'] ??= '';

        return ['id' => DB::table('accounting_entries')->insertGetId($data + ['actor' => auth()->id(), 'created' => now()])];
    }

    public function report(Request $request)
    {
        $range = $request->validate(['from' => 'required|date_format:Y-m-d', 'to' => 'required|date_format:Y-m-d|after_or_equal:from']);

        return DB::transaction(function () use ($range) {
            $sales = DB::table('pos_sales')->where('created', '>=', $range['from'])->where('created', '<', Carbon::parse($range['to'])->addDay())->selectRaw('count(*) as orders,sum(total) as revenue,sum(cost) as cost')->first();
            $orders = $sales->orders;
            $revenue = (int) $sales->revenue;
            $cost = (int) $sales->cost;
            $entries = DB::table('accounting_entries')->whereBetween('day', [$range['from'], $range['to']])->orderByDesc('day')->orderByDesc('id')->get();
            $income = $entries->where('kind', 'Pendapatan')->sum('amount');
            $expenses = $entries->where('kind', 'Beban')->sum('amount');
            $gross = $revenue - $cost;
            $profit = $gross + $income - $expenses;

            return compact('orders','revenue','cost','gross','income','expenses','profit','entries');
        });
    }
}
