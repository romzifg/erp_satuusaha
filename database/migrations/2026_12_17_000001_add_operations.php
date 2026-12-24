<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('work_shifts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('employee')->constrained('users');
            $t->date('day');
            $t->time('start');
            $t->time('end');
            $t->unique(['employee', 'day']);
        });
        Schema::create('payslips', function (Blueprint $t) {
            $t->id();
            $t->foreignId('employee')->constrained('users');
            $t->char('period', 7);
            $t->unique(['employee', 'period']);
            foreach (['base', 'allowance', 'thr', 'severance', 'tax', 'health', 'social', 'deduction', 'overtime', 'refund', 'net'] as $key) {
                $t->unsignedBigInteger($key)->default(0);
            }
            $t->unsignedSmallInteger('present');
            $t->unsignedSmallInteger('leave_days');
            $t->foreignId('creator')->constrained('users');
            $t->dateTime('paid_at')->nullable();
            $t->foreignId('paid_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        Schema::create('staff_claims', function (Blueprint $t) {
            $t->id();
            $t->foreignId('employee')->constrained('users');
            $t->date('day');
            $t->enum('kind', ['Lembur', 'Reimbursement']);
            $t->string('note');
            $t->unsignedInteger('minutes')->nullable();
            $t->unsignedBigInteger('amount');
            $t->string('status')->default('Menunggu');
            $t->foreignId('reviewer')->nullable()->constrained('users');
            $t->foreignId('payslip_id')->nullable()->constrained('payslips');
            $t->timestamps();
        });
        Schema::create('staff_goals', function (Blueprint $t) {
            $t->id();
            $t->foreignId('employee')->constrained('users');
            $t->char('period', 7);
            $t->string('title');
            $t->unsignedInteger('target');
            $t->unsignedInteger('actual')->default(0);
            $t->string('review')->nullable();
            $t->timestamps();
        });
        Schema::create('office_assets', function (Blueprint $t) {
            $t->id();
            $t->string('code')->unique();
            $t->string('title');
            $t->date('day');
            $t->unsignedBigInteger('amount');
            $t->foreignId('employee')->nullable()->constrained('users');
            $t->timestamps();
        });
        Schema::create('projects', function (Blueprint $t) {
            $t->id();
            $t->string('title');
            $t->date('due');
            $t->timestamps();
        });
        Schema::create('project_tasks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('project_id')->constrained();
            $t->foreignId('employee')->constrained('users');
            $t->string('title');
            $t->date('due');
            $t->string('status')->default('Baru');
            $t->timestamps();
        });
        Schema::create('contacts', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('phone');
            $t->string('email')->nullable();
            $t->string('kind');
            $t->timestamps();
        });
        Schema::create('deals', function (Blueprint $t) {
            $t->id();
            $t->foreignId('contact_id')->constrained();
            $t->string('title');
            $t->unsignedBigInteger('amount');
            $t->date('due');
            $t->string('status')->default('Prospek');
            $t->timestamps();
        });
        Schema::create('trade_documents', function (Blueprint $t) {
            $t->id();
            $t->string('code')->unique();
            $t->foreignId('contact_id')->constrained();
            $t->foreignId('deal_id')->nullable()->unique()->constrained();
            $t->string('title');
            $t->enum('kind', ['Piutang', 'Utang']);
            $t->date('day');
            $t->date('due');
            $t->unsignedBigInteger('amount');
            $t->unsignedBigInteger('paid')->default(0);
            $t->timestamps();
        });
        Schema::create('trade_payments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('document')->constrained('trade_documents');
            $t->date('day');
            $t->unsignedBigInteger('amount');
            $t->uuid('token')->unique();
            $t->foreignId('actor')->constrained('users');
            $t->timestamps();
        });
        Schema::create('budgets', function (Blueprint $t) {
            $t->id();
            $t->char('period', 7);
            $t->string('category');
            $t->unsignedBigInteger('amount');
            $t->unique(['period', 'category']);
            $t->timestamps();
        });
        Schema::create('journal_adjustments', function (Blueprint $t) {
            $t->id();
            $t->date('day');
            $t->string('title');
            $t->string('debit');
            $t->string('credit');
            $t->unsignedBigInteger('amount');
            $t->foreignId('actor')->constrained('users');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['journal_adjustments', 'budgets', 'trade_payments', 'trade_documents', 'deals', 'contacts', 'project_tasks', 'projects', 'office_assets', 'staff_goals', 'staff_claims', 'payslips', 'work_shifts'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
