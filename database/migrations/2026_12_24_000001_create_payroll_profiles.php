<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payroll_profiles', function (Blueprint $table) {
            $table->foreignId('employee')->primary()->constrained('users');
            foreach (['base', 'allowance', 'tax', 'health', 'social', 'deduction'] as $column) {
                $table->unsignedBigInteger($column)->default(0);
            }
            $table->foreignId('updated_by')->constrained('users');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payroll_profiles');
    }
};
