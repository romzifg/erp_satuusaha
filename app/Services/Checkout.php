<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class Checkout
{
    public static function receipt($sale): array
    {
        return ['id' => $sale->id, 'created' => Carbon::parse($sale->created)->toIso8601String(), 'cashier' => $sale->cashier, 'method' => $sale->method, 'total' => $sale->total, 'paid' => $sale->paid, 'lines' => json_decode($sale->lines, true), 'receipt' => json_decode($sale->receipt, true)];
    }

    public static function record(array $data, int $actor): array
    {
        return DB::transaction(function () use ($data, $actor) {
            // Serialize retries by cashier. Always use the current database price and recipe.
            $employee = DB::table('users')->where('id', $actor)->lockForUpdate()->firstOrFail();
            $prior = DB::table('pos_sales')->where('token', $data['token'])->first();
            if ($prior) {
                abort_unless($prior->actor === $actor, 409, 'Token transaksi telah digunakan.');

                return self::receipt($prior);
            }
            $cart = collect($data['items'])->keyBy('id');
            $products = DB::table('pos_products')->whereIn('id', $cart->keys())->where('active', 1)->orderBy('id')->sharedLock()->get();
            abort_if($products->count() !== $cart->count(), 409, 'Produk tidak aktif. Perbarui katalog.');
            $total = 0;
            $lines = [];
            $needs = [];
            $recipes = DB::table('pos_recipe')->whereIn('product', $cart->keys())->sharedLock()->get()->groupBy('product');
            foreach ($products as $p) {
                $item = $cart[$p->id];
                $qty = (int) $item['qty'];
                abort_if($p->price !== (int) $item['price'] || ! isset($recipes[$p->id]), 409, 'Harga atau resep berubah. Perbarui katalog.');
                if (isset($data['sold'])) {
                    $current = $recipes[$p->id]->mapWithKeys(fn ($row) => [$row->material => (int) round($row->qty * 1000)])->all();
                    abort_if($current != $item['recipe'], 409, 'Resep berubah untuk '.$p->name.'. Perlu rekonsiliasi.');
                }
                $total += $p->price * $qty;
                $lines[] = ['id' => $p->id, 'name' => $p->name, 'price' => $p->price, 'qty' => $qty];
                foreach ($recipes[$p->id] as $r) {
                    // Accumulate demand in thousandths of a unit across all products.
                    $amount = (int) round($r->qty * 1000) * $qty;
                    $needs[$r->material] = ($needs[$r->material] ?? 0) + $amount;
                }
            }
            $paid = (int) $data['paid'];
            $method = $data['method'];
            abort_if($total <= 0 || $paid < $total || ($method !== 'Tunai' && $paid !== $total), 422, 'Nominal pembayaran tidak sesuai.');
            $materials = DB::table('pos_materials')->whereIn('id', array_keys($needs))->orderBy('id')->lockForUpdate()->get();
            $cost = 0;
            foreach ($materials as $m) {
                abort_if(round($m->stock * 1000) < $needs[$m->id], 409, 'Stok tidak cukup untuk '.$m->name);
                $cost += $needs[$m->id] * $m->cost;
                abort_if($cost > 1e15, 422, 'Harga pokok melebihi batas.');
            }
            $created = isset($data['sold']) ? Carbon::createFromTimestamp($data['sold'], config('app.timezone')) : now();
            $id = DB::table('pos_sales')->insertGetId(compact('actor', 'total', 'paid', 'method', 'created') + ['token' => $data['token'], 'cashier' => $employee->name, 'cost' => intdiv($cost + 500, 1000), 'lines' => json_encode($lines), 'receipt' => json_encode(DB::table('pos_settings')->find(1))]);
            foreach ($materials as $m) {
                $qty = $needs[$m->id] / 1000;
                DB::table('pos_materials')->where('id', $m->id)->decrement('stock', $qty);
                DB::table('pos_movements')->insert(['kind' => 'sale', 'material' => $m->id, 'delta' => -$qty, 'actor' => $actor, 'sale' => $id, 'note' => 'Penjualan', 'created' => $created]);
            }

            return self::receipt(DB::table('pos_sales')->find($id));
        }, 3);
    }
}
