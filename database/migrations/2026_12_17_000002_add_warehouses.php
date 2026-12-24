<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('warehouses', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
        });
        DB::table('warehouses')->insert(['id' => 1, 'name' => 'Stok POS']);
        Schema::create('warehouse_stock', function (Blueprint $t) {
            $t->foreignId('warehouse')->constrained('warehouses');
            $t->foreignId('material')->constrained('pos_materials');
            $t->primary(['warehouse', 'material']);
            $t->decimal('qty', 16, 3);
        });
        Schema::create('warehouse_moves', function (Blueprint $t) {
            $t->id();
            $t->uuid('token')->unique();
            $t->foreignId('material')->constrained('pos_materials');
            $t->foreignId('source')->constrained('warehouses');
            $t->foreignId('destination')->constrained('warehouses');
            $t->decimal('qty', 16, 3);
            $t->string('note');
            $t->foreignId('actor')->constrained('users');
            $t->dateTime('created');
        });
    }

    public function down(): void
    {
        if (DB::table('warehouse_stock')->where('qty', '>', 0)->exists()) {
            throw new RuntimeException('Kembalikan stok gudang ke POS sebelum rollback.');
        }
        Schema::dropIfExists('warehouse_moves');
        Schema::dropIfExists('warehouse_stock');
        Schema::dropIfExists('warehouses');
    }
};
