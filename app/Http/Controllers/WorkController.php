<?php

namespace App\Http\Controllers;

use App\Services\Access;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class WorkController extends Controller
{
    private const EMPLOYEE = 'required|integer|exists:users,id,isActive,1';

    private const MONEY = 'required|integer|min:1|max:1000000000000';

    public function alerts()
    {
        $me = auth()->id();
        $items = [];
        $tasks = DB::table('project_tasks')->where('employee', $me)->where('status', '!=', 'Selesai')->count();
        if ($tasks) {
            $items[] = ['text' => $tasks.' tugas belum selesai', 'path' => '/mine?tab=Tugas'];
        }
        if (Access::allowed('team')) {
            $pending = DB::table('staff_claims')->where('employee', '!=', $me)->where('status', 'Menunggu')->selectRaw('LEFT(day,7) as period,count(*) as total')->groupByRaw('LEFT(day,7)')->orderByDesc('period')->get();
            foreach ($pending as $p) {
                $items[] = ['text' => $p->total.' pengajuan perlu ditinjau · '.$p->period, 'path' => '/team?tab=Pengajuan&period='.$p->period];
            }
        }
        if (Access::allowed('leave-mgmt')) {
            $leaves = DB::table('leave_requests')->where('userId', '!=', $me)->where('status', 'pending')->count();
            if ($leaves) {
                $items[] = ['text' => $leaves.' cuti menunggu keputusan', 'path' => '/leave-mgmt'];
            }
        }
        if (Access::allowed('billing')) {
            $bills = DB::table('trade_documents')->whereColumn('paid', '<', 'amount')->where('due', '<', today()->toDateString())->count();
            if ($bills) {
                $items[] = ['text' => $bills.' tagihan lewat tempo', 'path' => '/billing'];
            }
        }

        return $items;
    }

    public function list(Request $r, string $area)
    {
        $r->validate(['period' => 'required|date_format:Y-m']);
        $period = $r->period;
        $me = auth()->id();
        $staff = fn () => DB::table('users')->where('isActive', 1)->orderBy('name')->get(['id', 'name', 'email']);
        $personal = $area === 'mine';
        $rows = fn ($table) => DB::table($table)->when($personal, fn ($q) => $q->where('employee', $me))->orderByDesc('id');
        $data = ['staff' => $personal ? [] : $staff()];
        if (in_array($area, ['mine', 'team'])) {
            $data['shifts'] = $rows('work_shifts')->where('day', 'like', $period.'-%')->reorder('day')->get();
            $data['claims'] = $rows('staff_claims')->where('day', 'like', $period.'-%')->get();
            $data['goals'] = $rows('staff_goals')->where('period', $period)->get();
        }
        if (in_array($area, ['mine', 'assets'])) {
            $data['assets'] = $rows('office_assets')->get();
        }
        if ($area === 'payroll') {
            $data['profiles'] = DB::table('payroll_profiles')->get();
            $data['pending'] = DB::table('staff_claims')->where('day', 'like', $period.'-%')
                ->where('status', 'Menunggu')->distinct()->pluck('employee');
        }
        if (in_array($area, ['mine', 'payroll'])) {
            $data['slips'] = $rows('payslips')->where('period', $period)->when($personal, fn ($q) => $q->whereNotNull('paid_at'))->get();
        }
        if (in_array($area, ['mine', 'projects'])) {
            $data['tasks'] = $rows('project_tasks')->get();
            $data['projects'] = DB::table('projects')->when($personal, fn ($q) => $q->whereIn('id', $data['tasks']->pluck('project_id')))->orderByDesc('id')->get();
        }

        return $data;
    }

    public function shift(Request $r)
    {
        $d = $r->validate(['employee' => self::EMPLOYEE, 'day' => 'required|date_format:Y-m-d', 'start' => 'required|date_format:H:i', 'end' => 'required|date_format:H:i|after:start']);

        return DB::transaction(function () use ($d) {
            $this->lock($d['employee']);
            abort_if(DB::table('attendances')->where(['userId' => $d['employee'], 'date' => $d['day']])->exists(), 409, 'Sudah ada catatan hadir pada tanggal tersebut.');
            DB::table('work_shifts')->upsert([$d], ['employee', 'day'], ['start', 'end']);

            return ['ok' => true];
        });
    }

    private function lock(int $id)
    {
        DB::table('users')->where('id', $id)->lockForUpdate()->firstOrFail();
    }

    private function ensureOpen(int $employee, string $day)
    {
        abort_if(DB::table('payslips')->where(['employee' => $employee, 'period' => substr($day, 0, 7)])->exists(), 409, 'Slip periode ini sudah dibuat. Batalkan draf terlebih dahulu atau hubungi pengelola payroll.');
    }

    public function claim(Request $r)
    {
        $d = $r->validate(['kind' => 'required|in:Lembur,Reimbursement', 'day' => 'required|date_format:Y-m-d|before_or_equal:today', 'note' => 'required|string|max:250', 'minutes' => 'exclude_unless:kind,Lembur|required|integer|between:1,1440', 'amount' => self::MONEY]);

        return DB::transaction(function () use ($d) {
            $employee = auth()->id();
            $this->lock($employee);
            $this->ensureOpen($employee, $d['day']);

            return $this->create('staff_claims', $d + compact('employee'));
        });
    }

    public function review(Request $r, int $id)
    {
        $d = $r->validate(['status' => 'required|in:Disetujui,Ditolak']);

        return DB::transaction(function () use ($id, $d) {
            $q = DB::table('staff_claims')->where('id', $id);
            $employee = $q->firstOrFail()->employee;
            abort_if($employee === auth()->id(), 403, 'Tidak dapat meninjau pengajuan sendiri.');
            $this->lock($employee);
            $claim = $q->lockForUpdate()->firstOrFail();
            abort_unless($claim->status === 'Menunggu', 409, 'Sudah diproses.');
            $this->ensureOpen($employee, $claim->day);
            $q->update($d + ['reviewer' => auth()->id(), 'updated_at' => now()]);

            return ['ok' => true];
        });
    }

    public function profile(Request $r)
    {
        $rules = ['employee' => self::EMPLOYEE, 'base' => self::MONEY];
        foreach (['allowance', 'tax', 'health', 'social', 'deduction'] as $key) {
            $rules[$key] = 'required|integer|between:0,1000000000000';
        }
        $data = $r->validate($rules);
        abort_if($data['base'] + $data['allowance'] <= $data['tax'] + $data['health'] + $data['social'] + $data['deduction'], 422, 'Gaji bersih rutin harus positif.');
        DB::table('payroll_profiles')->upsert([$data + ['updated_by' => auth()->id(), 'created_at' => now(), 'updated_at' => now()]], ['employee'], ['base', 'allowance', 'tax', 'health', 'social', 'deduction', 'updated_at', 'updated_by']);

        return ['ok' => true];
    }

    public function batch(Request $r)
    {
        $data = $r->validate(['period' => 'required|date_format:Y-m', 'employees' => 'required|array|list|min:1|max:100', 'employees.*' => self::EMPLOYEE.'|distinct']);

        return DB::transaction(function () use ($data) {
            $profiles = DB::table('payroll_profiles')->whereIn('employee', $data['employees'])->orderBy('employee')->lockForUpdate()->get();
            abort_if($profiles->count() !== count($data['employees']), 422, 'Lengkapi master gaji setiap karyawan.');
            foreach ($profiles as $profile) {
                $this->draft(collect($profile)->only(['employee', 'base', 'allowance', 'tax', 'health', 'social', 'deduction'])->all() + ['period' => $data['period'], 'thr' => 0, 'severance' => 0]);
            }

            return ['count' => $profiles->count()];
        }, 3);
    }

    public function payroll(Request $r)
    {
        $rules = ['employee' => self::EMPLOYEE, 'period' => 'required|date_format:Y-m', 'base' => self::MONEY];
        foreach (['allowance', 'thr', 'severance', 'tax', 'health', 'social', 'deduction'] as $field) {
            $rules[$field] = 'required|integer|between:0,1000000000000';
        }

        return $this->draft($r->validate($rules));
    }

    private function draft(array $d)
    {
        return DB::transaction(function () use ($d) {
            $employee = $d['employee'];
            $this->lock($employee);
            $first = Carbon::parse($d['period'].'-01');
            $last = $first->copy()->endOfMonth();
            $this->ensureOpen($employee, $first->toDateString());
            $q = DB::table('staff_claims')->where('employee', $employee)->where('day', 'like', $d['period'].'-%');
            abort_if((clone $q)->where('status', 'Menunggu')->exists(), 409, 'Selesaikan seluruh pengajuan pada periode ini dahulu.');
            $claims = $q->where('status', 'Disetujui')->whereNull('payslip_id')->lockForUpdate()->get();
            $d['refund'] = $claims->where('kind', 'Reimbursement')->sum('amount');
            $d['overtime'] = $claims->where('kind', 'Lembur')->sum('amount');
            $d['net'] = $d['base'] + $d['allowance'] + $d['thr'] + $d['severance'] + $d['overtime'] + $d['refund'] - $d['tax'] - $d['health'] - $d['social'] - $d['deduction'];
            abort_if($d['net'] < 1, 422, 'Gaji bersih harus positif.');
            $d['present'] = DB::table('attendances')->where('userId', $employee)->whereIn('status', ['present', 'late'])->where('date', 'like', $d['period'].'-%')->count();
            $d['leave_days'] = 0;
            foreach (DB::table('leave_requests')->where(['userId' => $employee, 'status' => 'approved'])->where('startDate', '<=', $last)->where('endDate', '>=', $first)->get() as $leave) {
                $d['leave_days'] += (int) $first->max(Carbon::parse($leave->startDate))->diffInWeekdays($last->copy()->startOfDay()->min(Carbon::parse($leave->endDate))->addDay());
            }
            $result = $this->create('payslips', $d + ['creator' => auth()->id()]);
            $q->update(['payslip_id' => $result['id']]);

            return $result;
        });
    }

    public function finalize(Request $r, int $id)
    {
        return DB::transaction(function () use ($id, $r) {
            $q = DB::table('payslips')->where('id', $id);
            $this->lock($q->firstOrFail()->employee);
            $slip = $q->lockForUpdate()->firstOrFail();
            abort_if($slip->paid_at, 409, 'Slip sudah dibayar.');
            if ($r->isMethod('delete')) {
                DB::table('staff_claims')->where('payslip_id', $id)->update(['payslip_id' => null]);
                $q->delete();
            } else {
                abort_if($slip->employee === auth()->id(), 403, 'Pembayaran sendiri harus dicatat pengelola lain.');
                $q->update(['paid_at' => now(), 'paid_by' => auth()->id(), 'updated_at' => now()]);
                DB::table('accounting_entries')->insert(['day' => today(), 'kind' => 'Beban', 'category' => 'Payroll', 'amount' => $slip->net, 'note' => 'Pembayaran slip #'.$id, 'actor' => auth()->id(), 'created' => now()]);
            }

            return ['ok' => true];
        });
    }

    private function create($table, $data)
    {
        return ['id' => DB::table($table)->insertGetId($data + ['created_at' => now(), 'updated_at' => now()])];
    }

    public function goal(Request $r)
    {
        return $this->create('staff_goals', $r->validate(['employee' => self::EMPLOYEE, 'period' => 'required|date_format:Y-m', 'title' => 'required|string|max:150', 'target' => 'required|integer|between:1,1000000000']));
    }

    public function score(Request $r, int $id)
    {
        $d = $r->validate(['actual' => 'required|integer|between:0,1000000000', 'review' => 'required|string|max:250']);
        $q = DB::table('staff_goals')->where('id', $id);
        abort_if($q->firstOrFail()->employee === auth()->id(), 403, 'Penilaian sendiri tidak diizinkan.');
        $q->update($d + ['updated_at' => now()]);

        return ['ok' => true];
    }

    public function asset(Request $r)
    {
        return $this->create('office_assets', $r->validate(['title' => 'required|string|max:150', 'code' => 'required|string|max:50|unique:office_assets,code', 'day' => 'required|date_format:Y-m-d', 'amount' => self::MONEY]));
    }

    public function assign(Request $r, int $id)
    {
        $d = $r->validate(['employee' => 'present|nullable|integer|exists:users,id,isActive,1']);
        $q = DB::table('office_assets')->where('id', $id);
        $q->firstOrFail();
        $q->update($d + ['updated_at' => now()]);

        return ['ok' => true];
    }

    public function project(Request $r)
    {
        return $this->create('projects', $r->validate(['title' => 'required|string|max:150', 'due' => 'required|date_format:Y-m-d']));
    }

    public function task(Request $r)
    {
        $d = $r->validate(['employee' => self::EMPLOYEE, 'title' => 'required|string|max:150', 'due' => 'required|date_format:Y-m-d', 'project_id' => 'required|integer|exists:projects,id']);
        abort_if($d['due'] > DB::table('projects')->find($d['project_id'])->due, 422, 'Tenggat melebihi tanggal akhir proyek.');

        return $this->create('project_tasks', $d);
    }

    public function progress(Request $r, int $id)
    {
        $d = $r->validate(['status' => 'required|in:Baru,Dikerjakan,Selesai']);
        $q = DB::table('project_tasks')->where('id', $id);
        abort_unless(Access::allowed('projects') || $q->firstOrFail()->employee === auth()->id(), 403);
        $q->update($d + ['updated_at' => now()]);

        return ['ok' => true];
    }
}
