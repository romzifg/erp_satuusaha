<?php

namespace App\Http\Controllers;

use App\Services\Access;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class LeaveController extends Controller
{
    private function balance($userId, $year)
    {
        return DB::table('leave_balances')->where(compact('userId', 'year'));
    }

    public function types(Request $r, ?int $id = null)
    {
        $year = $r->integer('year', now()->year);
        $balances = $this->balance($id ?? auth()->id(), $year)->selectRaw('*, totalDays-usedDays as remainingDays')->get()->keyBy('leaveType');
        $types = DB::table('leave_types')->when(! $r->is('api/leave-types/hr*'), fn ($q) => $q->where('isActive', 1))->get()->map(fn ($t) => $this->flags($t));
        if ($r->is('api/leaves/balances')) {
            return $this->ok($balances->values()->each(function ($b) use ($types) {
                $b->type = $types->firstWhere('code', $b->leaveType);
            }));
        }
        foreach ($types as $t) {
            $t->balance = $balances[$t->code] ?? null;
        }
        if ($r->is('api/leave-types/eligible')) {
            $types = $types->filter(fn ($t) => ! $t->requiresQuota || $t->balance)->values();
        }

        return $this->ok($types);
    }

    public function save(Request $r, ?string $code = null)
    {
        $type = DB::table('leave_types')->where('code', $code);
        $system = $code !== null && $type->firstOrFail()->isSystem;
        abort_if($system && $r->isMethod('delete'), 422, 'Jenis bawaan ini dilindungi.');
        if ($r->isMethod('delete')) {
            $type->update(['isActive' => false]);

            return $this->ok();
        }
        $data = $r->validate(['name' => [$code ? 'sometimes' : 'required', 'string', 'max:150'], 'description' => 'nullable|string|max:2000', 'isActive' => 'sometimes|boolean', 'requiresQuota' => 'sometimes|boolean', 'isPaid' => 'sometimes|boolean']);
        if ($system) {
            unset($data['requiresQuota'],$data['isPaid'],$data['isActive']);
        }
        if (isset($data['requiresQuota'])) {
            $data['alwaysAvailable'] = ! $data['requiresQuota'];
        }
        if ($code === null) {
            $r->merge(['code' => $r->code ?: Str::slug($data['name'], '_')]);
            $r->validate(['code' => 'required|alpha_dash:ascii|max:50|unique:leave_types,code']);
            $code = $r->code;
            DB::table('leave_types')->insert($data + compact('code'));
        } else {
            $type->update($data);
        }

        return $this->ok($this->flags(DB::table('leave_types')->where('code', $code)->first()));
    }

    public function quota(Request $r, int $id, string $code)
    {
        $r->validate(['year' => 'required|integer|between:1900,2200', 'totalDays' => 'required|integer|between:0,366']);

        return DB::transaction(function () use ($r, $id, $code) {
            DB::table('users')->where('id', $id)->lockForUpdate()->firstOrFail();
            DB::table('leave_types')->where(['code' => $code, 'requiresQuota' => 1])->firstOrFail();
            $key = ['year' => $r->integer('year'), 'userId' => $id, 'leaveType' => $code];
            $q = DB::table('leave_balances')->where($key);
            abort_if($q->lockForUpdate()->value('usedDays') > $r->totalDays, 422, 'Kuota kurang dari jumlah terpakai.');
            if (! $r->totalDays) {
                $q->delete();
            } else {
                DB::table('leave_balances')->updateOrInsert($key, ['totalDays' => $r->totalDays]);
            }

            return $this->ok();
        });
    }

    private function present($leave)
    {
        $leave->type = $this->flags(DB::table('leave_types')->where('code', $leave->leaveType)->first());
        $leave->approvals = DB::table('leave_approvals')->where('leaveRequestId', $leave->id)->orderBy('approvalLevel')->get();
        foreach ($leave->approvals as $a) {
            $a->approver = $a->approverId ? DB::table('users')->select('id', 'name')->find($a->approverId) : null;
        }

        return $leave;
    }

    public function index(Request $r)
    {
        $q = DB::table('leave_requests')->orderByDesc('id');
        if (! $r->is('api/leaves/hr')) {
            $q->where('userId', auth()->id());
        }
        if ($r->filled('status')) {
            $q->where('status', $r->status);
        }
        if ($r->filled('year')) {
            $q->whereYear('startDate', $r->integer('year'));
        }

        return $this->pageData($q, $this->present(...));
    }

    private function checkQuota($leave, bool $deduct)
    {
        $type = DB::table('leave_types')->where('code', $leave->leaveType)->where('isActive', 1)->sharedLock()->first();
        abort_unless($type, 422, 'Jenis cuti tidak aktif.');
        if (! $type->requiresQuota) {
            return;
        }
        $balance = $this->balance($leave->userId, Carbon::parse($leave->startDate)->year)->where('leaveType', $leave->leaveType);
        $b = $balance->lockForUpdate()->first();
        abort_if(! $b || $b->totalDays - $b->usedDays < $leave->totalDays, 422, 'Sisa kuota cuti tidak mencukupi.');
        if ($deduct) {
            $balance->increment('usedDays', $leave->totalDays);
        }
    }

    public function submit(Request $r)
    {
        $data = $r->validate(['leaveType' => 'required|string|max:50', 'startDate' => 'required|date_format:Y-m-d', 'endDate' => 'required|date_format:Y-m-d|after_or_equal:startDate', 'reason' => 'required|string|max:2000']);
        $start = Carbon::parse($r->startDate);
        $end = Carbon::parse($r->endDate);
        abort_if($start->year !== $end->year, 422, 'Pisahkan pengajuan per tahun.');
        $totalDays = (int) $start->diffInWeekdays($end->addDay());
        abort_if(! $totalDays, 422, 'Pilih minimal satu hari kerja.');
        $userId = auth()->id();
        $data += compact('userId', 'totalDays') + ['submittedAt' => now()];

        return DB::transaction(function () use ($data, $userId) {
            $user = DB::table('users')->where('id', $userId)->lockForUpdate()->firstOrFail();
            $this->checkQuota((object) $data, false);
            abort_if(DB::table('leave_requests')->where('userId', $userId)->whereIn('status', ['pending', 'approved'])->where('startDate', '<=', $data['endDate'])->where('endDate', '>=', $data['startDate'])->exists(), 409, 'Tanggal bertabrakan dengan cuti lain.');
            $id = DB::table('leave_requests')->insertGetId($data);
            $levels = DB::table('approval_configs')->where('divisionId', $user->divisionId)->orderBy('levelOrder')->get();
            if (! $levels->count()) {
                $levels->push((object) ['roleLabel' => 'hr']);
            }
            foreach ($levels as $i => $l) {
                DB::table('leave_approvals')->insert(['leaveRequestId' => $id, 'approvalLevel' => $i + 1, 'approvalRole' => $l->roleLabel, 'approverId' => $l->approverUserId ?? null, 'status' => $i ? 'waiting' : 'pending']);
            }

            return $this->ok($this->present(DB::table('leave_requests')->find($id)));
        });
    }

    public function decide(Request $r, int $id, string $action = 'cancel')
    {
        $r->validate(['notes' => 'nullable|string|max:2000']);

        return DB::transaction(function () use ($r, $id, $action) {
            $q = DB::table('leave_requests')->where('id', $id);
            $leave = $q->lockForUpdate()->firstOrFail();
            abort_unless($leave->status === 'pending', 409, 'Pengajuan sudah diproses.');
            $status = 'cancelled';
            if ($action === 'cancel') {
                abort_unless($leave->userId === auth()->id(), 403);
            } else {
                abort_if($leave->userId === auth()->id(), 403, 'Tidak dapat memutuskan pengajuan sendiri.');
                $steps = DB::table('leave_approvals')->where('leaveRequestId', $id);
                $current = (clone $steps)->where('status', 'pending')->firstOrFail();
                abort_if($current->approverId && $current->approverId !== auth()->id() && ! Access::allowed('admin'), 403, 'Menunggu pemeriksa yang ditunjuk.');
                $status = $action === 'approve' ? 'approved' : 'rejected';
                DB::table('leave_approvals')->where('id', $current->id)->update(compact('status') + ['actedAt' => now(), 'approverId' => auth()->id(), 'notes' => $r->notes]);
                if ($status === 'approved') {
                    $next = $current->approvalLevel + 1;
                    if ($steps->where('approvalLevel', $next)->update(['status' => 'pending'])) {
                        $q->update(['currentApprovalLevel' => $next]);
                        $status = 'pending';
                    } else {
                        $this->checkQuota($leave, true);
                    }
                }
            }
            if ($status !== 'pending') {
                $q->update(compact('status') + ['resolvedAt' => now()]);
            }
            $result = $this->present($q->first());
            $result->user = Access::person($leave->userId);

            return $this->ok($result);
        });
    }
}
