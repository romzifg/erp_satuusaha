<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WarehouseController extends Controller
{
    public function index()
    {
        return DB::transaction(fn () => [
            'warehouses' => DB::table('warehouses')->orderBy('id')->get(),
            'materials' => DB::table('pos_materials')->orderBy('name')->get(['id', 'name', 'unit', 'stock']),
            'stock' => DB::table('warehouse_stock')->where('qty', '>', 0)->get(),
            'moves' => DB::table('warehouse_moves as m')->join('users as u', 'u.id', '=', 'm.actor')->select('m.*', 'u.name as operator')->orderByDesc('m.id')->limit(100)->get(),
        ]);
    }

    public function create(Request $r)
    {
        return ['id' => DB::table('warehouses')->insertGetId($r->validate(['name' => 'required|string|max:80|unique:warehouses,name']))];
    }

    public function move(Request $r)
    {
        $d = $r->validate(['token' => 'required|uuid', 'material' => 'required|integer|exists:pos_materials,id', 'source' => 'required|integer|exists:warehouses,id', 'destination' => 'required|integer|exists:warehouses,id', 'note' => 'required|string|max:120', 'qty' => 'required|numeric|decimal:0,3|between:0.001,1000000000']);
        $source = (int) $d['source'];
        $dest = (int) $d['destination'];
        abort_if($source === $dest, 422, 'Gudang asal dan tujuan harus berbeda.');

        return DB::transaction(function () use ($d, $source, $dest) {
            // All transfers and POS sales lock the same material before changing balances.
            $m = DB::table('pos_materials')->where('id', $d['material'])->lockForUpdate()->firstOrFail();
            $prior = DB::table('warehouse_moves')->where('token', $d['token'])->first();
            if ($prior) {
                abort_unless($prior->actor === auth()->id() && $prior->material === $m->id && $prior->source === $source && $prior->destination === $dest && $prior->qty == $d['qty'], 409, 'Permintaan sudah diproses.');

                return ['id' => $prior->id];
            }
            $id = DB::table('warehouse_moves')->insertGetId($d + ['actor' => auth()->id(), 'created' => now()]);
            $qty = (int) round($d['qty'] * 1000);
            foreach ([$source => -$qty, $dest => $qty] as $warehouse => $delta) {
                $key = ['warehouse' => $warehouse, 'material' => $m->id];
                $before = $warehouse === 1 ? $m->stock : DB::table('warehouse_stock')->where($key)->lockForUpdate()->value('qty');
                $after = (int) round(($before ?? 0) * 1000) + $delta;
                abort_if($after < 0, 409, 'Stok gudang asal tidak cukup.');
                if ($warehouse === 1) {
                    DB::table('pos_materials')->where('id', $m->id)->update(['stock' => $after / 1000]);
                    DB::table('pos_movements')->insert(['kind' => 'transfer', 'material' => $m->id, 'actor' => auth()->id(), 'delta' => $delta / 1000, 'created' => now(), 'note' => 'Transfer #'.$id.' · '.$d['note']]);
                } else {
                    DB::table('warehouse_stock')->updateOrInsert($key, ['qty' => $after / 1000]);
                }
            }

            return compact('id');
        }, 3);
    }
}
