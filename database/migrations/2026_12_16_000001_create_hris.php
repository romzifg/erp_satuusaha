<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('divisions', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
            $t->text('description')->nullable();
            $t->boolean('isActive')->default(true);
        });
        Schema::create('positions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('divisionId')->constrained('divisions');
            $t->string('name');
            $t->text('description')->nullable();
            $t->boolean('isActive')->default(true);
            $t->unique(['divisionId', 'name']);
        });
        Schema::table('users', function (Blueprint $t) {
            $t->boolean('isActive')->default(true);
            $t->string('phone', 30)->nullable();
            $t->date('joinDate')->nullable();
            $t->string('avatarUrl')->nullable();
            $t->foreignId('divisionId')->nullable()->constrained('divisions');
            $t->foreignId('positionId')->nullable()->constrained('positions');
        });
        Schema::create('office_locations', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->double('latitude');
            $t->double('longitude');
            $t->unsignedInteger('radiusMeters');
            $t->boolean('isActive')->default(true);
        });
        Schema::create('attendances', function (Blueprint $t) {
            $t->id();
            $t->foreignId('userId')->constrained('users');
            $t->date('date');
            $t->unique(['userId', 'date']);
            $t->string('workType')->nullable();
            $t->string('status');
            $t->foreignId('officeLocationId')->nullable()->constrained('office_locations');
            $t->boolean('isWithinRadius')->nullable();
            $t->unsignedInteger('workDurationMinutes')->nullable();
            $t->text('notes')->nullable();
            foreach (['clockIn', 'clockOut'] as $prefix) {
                $t->dateTime($prefix.'Time')->nullable();
                $t->string($prefix.'Photo')->nullable();
                $t->double($prefix.'Lat')->nullable();
                $t->double($prefix.'Lng')->nullable();
            }
        });
        Schema::create('approval_configs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('divisionId')->constrained('divisions');
            $t->unsignedSmallInteger('levelOrder');
            $t->string('roleLabel');
            $t->foreignId('approverUserId')->nullable()->constrained('users');
            $t->unique(['divisionId', 'levelOrder']);
        });
        Schema::create('leave_types', function (Blueprint $t) {
            $t->string('code', 50)->primary();
            $t->string('name');
            $t->text('description')->nullable();
            foreach (['requiresQuota', 'alwaysAvailable', 'isPaid', 'isSystem', 'isActive'] as $flag) {
                $t->boolean($flag)->default(in_array($flag, ['requiresQuota', 'isPaid', 'isActive']));
            }
        });
        foreach (['annual' => 'Cuti Tahunan', 'marriage' => 'Cuti Menikah', 'maternity' => 'Cuti Melahirkan', 'paternity' => 'Cuti Ayah', 'emergency' => 'Cuti Darurat', 'sick' => 'Cuti Sakit', 'unpaid' => 'Cuti Tidak Dibayar'] as $code => $name) {
            $free = in_array($code, ['sick', 'unpaid']);
            DB::table('leave_types')->insert(compact('code', 'name') + ['alwaysAvailable' => $free, 'requiresQuota' => ! $free, 'isPaid' => $code !== 'unpaid', 'isSystem' => $free]);
        }
        Schema::create('leave_balances', function (Blueprint $t) {
            $t->id();
            $t->foreignId('userId')->constrained('users');
            $t->unsignedSmallInteger('year');
            $t->string('leaveType', 50);
            $t->foreign('leaveType')->references('code')->on('leave_types');
            $t->unsignedSmallInteger('totalDays');
            $t->unsignedSmallInteger('usedDays')->default(0);
            $t->unique(['userId', 'year', 'leaveType']);
        });
        Schema::create('leave_requests', function (Blueprint $t) {
            $t->id();
            $t->foreignId('userId')->constrained('users');
            $t->string('leaveType', 50);
            $t->foreign('leaveType')->references('code')->on('leave_types');
            $t->date('startDate');
            $t->date('endDate');
            $t->unsignedSmallInteger('totalDays');
            $t->text('reason');
            $t->string('status')->default('pending');
            $t->unsignedSmallInteger('currentApprovalLevel')->default(1);
            $t->dateTime('submittedAt');
            $t->dateTime('resolvedAt')->nullable();
        });
        Schema::create('leave_approvals', function (Blueprint $t) {
            $t->id();
            $t->foreignId('leaveRequestId')->constrained('leave_requests');
            $t->unsignedSmallInteger('approvalLevel');
            $t->string('approvalRole');
            $t->string('status');
            $t->foreignId('approverId')->nullable()->constrained('users');
            $t->text('notes')->nullable();
            $t->dateTime('actedAt')->nullable();
            $t->unique(['leaveRequestId', 'approvalLevel']);
        });
        foreach (['announcements', 'calendar_events'] as $table) {
            Schema::create($table, function (Blueprint $t) use ($table) {
                $t->id();
                $t->string('title');
                $t->boolean('isActive')->default(true);
                $t->foreignId('createdBy')->nullable()->constrained('users');
                if ($table === 'announcements') {
                    $t->string('category')->default('Perusahaan');
                    $t->text('body');
                    $t->dateTime('publishedAt');
                } else {
                    $t->date('eventDate');
                    $t->time('startTime')->nullable();
                    $t->time('endTime')->nullable();
                    $t->string('location')->nullable();
                    $t->string('eventType')->default('company');
                }
            });
        }
    }

    public function down(): void
    {
        foreach (['calendar_events', 'announcements', 'leave_approvals', 'leave_requests', 'leave_balances', 'leave_types', 'approval_configs', 'attendances', 'office_locations'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('divisionId');
            $t->dropConstrainedForeignId('positionId');
            $t->dropColumn(['isActive', 'phone', 'joinDate', 'avatarUrl']);
        });
        Schema::dropIfExists('positions');
        Schema::dropIfExists('divisions');
    }
};
