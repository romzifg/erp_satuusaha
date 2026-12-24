<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('access_roles', function (Blueprint $t) {
            $t->string('id', 40)->primary();
            $t->string('name', 64)->unique();
            $t->json('permissions');
            $t->boolean('builtin')->default(false);
        });
        Schema::create('user_access_roles', function (Blueprint $t) {
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('role_id', 40);
            $t->foreign('role_id')->references('id')->on('access_roles');
            $t->primary(['user_id', 'role_id']);
        });
        Schema::create('access_history', function (Blueprint $t) {
            $t->id();
            $t->foreignId('actor')->constrained('users');
            $t->string('action');
            $t->text('subject');
            $t->json('before_state')->nullable();
            $t->json('after_state')->nullable();
            $t->dateTime('created');
        });
        foreach ([
            'admin' => ['Administrator', []],
            'hr' => ['Pengelola HRIS', ['att-mgmt', 'leave-mgmt', 'leave-settings', 'users-mgmt', 'division-mgmt', 'loc-setting', 'approval-setting', 'reports', 'workplace-edit']],
            'cashier' => ['Kasir', ['pos']],
            'stock' => ['Pengelola Stok', ['inventory']],
            'finance' => ['Keuangan', ['accounting', 'entries']],
            'viewer' => ['Pembaca Laporan', ['reports', 'accounting']],
        ] as $id => [$name,$permissions]) {
            DB::table('access_roles')->insert(['id' => $id, 'name' => $name, 'permissions' => json_encode($permissions), 'builtin' => true]);
        }
        Schema::create('pos_materials', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
            $t->string('unit');
            $t->unsignedInteger('cost');
            $t->decimal('stock', 16, 3)->default(0);
            $t->decimal('minimum', 16, 3)->default(0);
        });
        Schema::create('pos_products', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
            $t->unsignedInteger('price');
            $t->boolean('active')->default(true);
        });
        Schema::create('pos_recipe', function (Blueprint $t) {
            $t->foreignId('product')->constrained('pos_products');
            $t->foreignId('material')->constrained('pos_materials');
            $t->decimal('qty', 16, 3);
            $t->primary(['product', 'material']);
        });
        Schema::create('pos_settings', function (Blueprint $t) {
            $t->id();
            $t->string('shop');
            $t->text('header');
            $t->text('footer');
            $t->unsignedTinyInteger('width');
        });
        DB::table('pos_settings')->insert(['id' => 1, 'shop' => 'SatuUsaha', 'header' => '', 'footer' => 'Terima kasih!', 'width' => 58]);
        Schema::create('pos_sales', function (Blueprint $t) {
            $t->id();
            $t->uuid('token')->unique();
            $t->foreignId('actor')->constrained('users');
            $t->string('cashier');
            $t->dateTime('created')->index();
            $t->json('lines');
            $t->json('receipt');
            $t->unsignedBigInteger('total');
            $t->unsignedBigInteger('cost');
            $t->unsignedBigInteger('paid');
            $t->enum('method', ['Tunai', 'Transfer', 'QRIS']);
        });
        Schema::create('pos_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('material')->constrained('pos_materials');
            $t->decimal('delta', 16, 3);
            $t->string('note');
            $t->foreignId('sale')->nullable()->constrained('pos_sales');
            $t->foreignId('actor')->constrained('users');
            $t->dateTime('created');
        });
        Schema::create('accounting_entries', function (Blueprint $t) {
            $t->id();
            $t->date('day')->index();
            $t->enum('kind', ['Pendapatan', 'Beban']);
            $t->string('category');
            $t->string('note')->default('');
            $t->unsignedBigInteger('amount');
            $t->foreignId('actor')->constrained('users');
            $t->dateTime('created');
        });
        DB::statement('ALTER TABLE pos_materials ADD CHECK (stock >= 0 AND minimum >= 0)');
        DB::statement('ALTER TABLE pos_recipe ADD CHECK (qty > 0)');
        DB::statement('ALTER TABLE pos_sales ADD CHECK (paid >= total AND total > 0)');
    }

    public function down(): void
    {
        foreach (['accounting_entries', 'pos_movements', 'pos_sales', 'pos_settings', 'pos_recipe', 'pos_products', 'pos_materials', 'access_history', 'user_access_roles', 'access_roles'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
