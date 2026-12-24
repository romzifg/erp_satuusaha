<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pos_movements', function (Blueprint $table) {
            $table->string('kind', 16)->default('in');
            $table->index('created');
        });

        DB::table('pos_movements')->update(['kind' => DB::raw("CASE
            WHEN sale IS NOT NULL THEN 'sale'
            WHEN note REGEXP '^Transfer #[0-9]+ · ' THEN 'transfer'
            WHEN delta < 0 THEN 'out'
            ELSE 'in' END")]);
    }

    public function down(): void
    {
        Schema::table('pos_movements', function (Blueprint $table) {
            $table->dropIndex(['created']);
            $table->dropColumn('kind');
        });
    }
};
