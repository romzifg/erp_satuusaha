<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pos_sync_issues', function (Blueprint $table) {
            $table->uuid('token');
            $table->foreignId('actor')->constrained('users');
            $table->primary(['token', 'actor']);
            $table->text('reason');
            $table->json('items');
            $table->timestamp('sold_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pos_sync_issues');
    }
};
