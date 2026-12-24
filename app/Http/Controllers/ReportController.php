<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    public function summary()
    {
        $totalUsers = DB::table('users')->where('isActive', 1)->count();
        $rows = DB::table('attendances')->where('date', today()->toDateString())->whereIn('status', ['present', 'late'])->get();
        $presentToday = $rows->count();
        $absentToday = max(0, $totalUsers - $presentToday);
        $wfaToday = $rows->where('workType', 'WFA')->count();
        $divisions = DB::table('divisions')->where('isActive', 1)->count();
        $pendingLeaves = DB::table('leave_requests')->where('status', 'pending')->count();

        return $this->ok(compact('totalUsers', 'presentToday', 'absentToday', 'wfaToday', 'divisions', 'pendingLeaves'));
    }

    private function rows(Request $r, string $table, string $field)
    {
        $r->validate(['month' => 'sometimes|date_format:Y-m', 'divisionId' => 'sometimes|integer']);
        $month = $r->input('month', now()->format('Y-m'));

        return DB::table($table.' as a')->join('users as u', 'a.userId', '=', 'u.id')->leftJoin('divisions as d', 'u.divisionId', '=', 'd.id')->where('a.'.$field, 'like', $month.'-%')->when($r->filled('divisionId'), fn ($q) => $q->where('u.divisionId', $r->integer('divisionId')))->get(['a.*', 'u.divisionId', 'd.name as divisionName']);
    }

    private function stats($rows)
    {
        $total = $rows->count();
        $present = $rows->whereIn('status', ['present', 'late'])->count();
        $attendanceRate = $total ? round(100 * $present / $total, 1) : 0;

        return compact('total', 'present', 'attendanceRate');
    }

    public function attendance(Request $r)
    {
        $rows = $this->rows($r, 'attendances', 'date');
        $summary = $this->stats($rows) + ['late' => $rows->where('status', 'late')->count(), 'absent' => $rows->where('status', 'absent')->count(), 'wfo' => $rows->where('workType', 'WFO')->count(), 'wfa' => $rows->where('workType', 'WFA')->count()];
        $byDivision = $rows->groupBy('divisionId')->map(fn ($group) => $this->stats($group) + ['divisionId' => $group->first()->divisionId, 'divisionName' => $group->first()->divisionName ?? 'Tanpa divisi'])->values();

        return $this->ok(compact('summary', 'byDivision'));
    }

    public function leave(Request $r)
    {
        $rows = $this->rows($r, 'leave_requests', 'startDate');
        $summary = ['total' => $rows->count()];
        foreach (['approved', 'pending', 'rejected'] as $s) {
            $summary[$s] = $rows->where('status', $s)->count();
        }
        $byType = $rows->groupBy('leaveType')->map(fn ($group, $type) => ['type' => $type, 'count' => $group->count(), 'totalDays' => $group->sum('totalDays')])->values();

        return $this->ok(compact('summary','byType'));
    }
}
