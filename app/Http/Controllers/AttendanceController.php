<?php

namespace App\Http\Controllers;

use App\Services\Access;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class AttendanceController extends Controller
{
    private function present($row)
    {
        if (! $row) {
            return null;
        }
        foreach (['clockInTime', 'clockOutTime'] as $key) {
            if ($row->$key) {
                $row->$key = Carbon::parse($row->$key)->toIso8601String();
            }
        }
        $row->officeLocation = $row->officeLocationId ? DB::table('office_locations')->find($row->officeLocationId) : null;

        return $this->flags($row);
    }

    private function todayQuery()
    {
        return DB::table('attendances')->where(['date' => today()->toDateString(), 'userId' => auth()->id()]);
    }

    public function today()
    {
        return $this->ok($this->present($this->todayQuery()->first()));
    }

    public function history(Request $r)
    {
        $q = DB::table('attendances')->orderByDesc('date')->orderByDesc('id');
        if (! $r->is('api/attendance/hr')) {
            $q->where('userId', auth()->id());
        } elseif ($r->filled('divisionId')) {
            $q->whereIn('userId', DB::table('users')->select('id')->where('divisionId', $r->integer('divisionId')));
        }
        foreach (['userId', 'date', 'status'] as $key) {
            if ($r->filled($key)) {
                $q->where($key, $r->$key);
            }
        }
        if ($r->is('api/attendance/hr') && $r->filled('search')) {
            $q->whereIn('userId', DB::table('users')->select('id')->whereLike('name', '%'.$r->string('search')->trim().'%'));
        }
        if ($r->filled('month')) {
            $q->where('date', 'like', $r->month.'-%');
        }

        $totals = (clone $q)->reorder()->selectRaw(
            "COUNT(CASE WHEN status IN ('present','late') THEN 1 END) AS present,
            COUNT(CASE WHEN status='late' THEN 1 END) AS late,
            COUNT(CASE WHEN status='absent' THEN 1 END) AS absent,
            COUNT(CASE WHEN workType='WFO' THEN 1 END) AS wfo,
            COUNT(CASE WHEN workType='WFA' THEN 1 END) AS wfa"
        )->first();
        return $this->pageData($q, $this->present(...)) + ['totals' => $totals];
    }

    public function update(Request $r, int $id)
    {
        $data = $r->validate(['status' => 'sometimes|in:present,absent,late,leave', 'notes' => 'nullable|string|max:2000', 'workType' => 'sometimes|in:WFO,WFA']);
        DB::table('attendances')->where('id', $id)->update($data);

        return $this->ok($this->present(DB::table('attendances')->where('id', $id)->firstOrFail()));
    }

    public function photo(string $file)
    {
        $path = '/api/attendance/photo/'.$file;
        $row = DB::table('attendances')->where('clockInPhoto', $path)->orWhere('clockOutPhoto', $path)->firstOrFail();
        abort_unless($row->userId === auth()->id() || Access::allowed('att-mgmt'), 403);

        return response()->file(Storage::disk('local')->path('attendance/'.$file), ['Cache-Control' => 'private, no-store']);
    }

    public function clock(Request $r)
    {
        $in = $r->is('api/attendance/clock-in');
        $r->validate(['workType' => [$in ? 'required' : 'sometimes', 'in:WFO,WFA'], 'photo' => 'required|image|mimes:jpeg,png,webp|max:4096', 'lat' => 'nullable|numeric|between:-90,90', 'lng' => 'nullable|numeric|between:-180,180']);
        $path = null;
        try {
            return DB::transaction(function () use ($r, $in, &$path) {
                $userId = auth()->id();
                DB::table('users')->where('id', $userId)->lockForUpdate()->firstOrFail();
                $row = $this->todayQuery()->lockForUpdate()->first();
                abort_if($in ? $row !== null : (! $row?->clockInTime || $row->clockOutTime), 409, $in ? 'Sudah absen masuk hari ini.' : 'Periksa kembali absensi masuk dan pulang.');
                $now = now();
                $field = $in ? 'clockIn' : 'clockOut';
                $data = [$field.'Time' => $now, $field.'Lat' => $r->lat, $field.'Lng' => $r->lng];
                if ($in) {
                    $start = DB::table('work_shifts')->where(['employee' => $userId, 'day' => $now->toDateString()])->value('start') ?? '08:00';
                    $late = $now->gt($now->copy()->setTimeFromTimeString($start)->addMinutes(10)->endOfMinute());
                    $data += ['userId' => $userId, 'date' => $now->toDateString(), 'workType' => $r->workType, 'status' => $late ? 'late' : 'present'];
                    if ($r->workType === 'WFO') {
                        abort_unless($r->filled(['lat', 'lng']), 422, 'Aktifkan lokasi untuk absen WFO.');
                        foreach (DB::table('office_locations')->where('isActive', 1)->get() as $office) {
                            $a = sin(deg2rad($office->latitude - $r->lat) / 2) ** 2 + cos(deg2rad($office->latitude)) * cos(deg2rad($r->lat)) * sin(deg2rad($office->longitude - $r->lng) / 2) ** 2;
                            if (12742000 * asin(sqrt(min(1, $a))) <= $office->radiusMeters) {
                                $data += ['officeLocationId' => $office->id, 'isWithinRadius' => true];
                                break;
                            }
                        }
                        abort_unless(isset($data['officeLocationId']), 422, 'Lokasi di luar radius kantor aktif.');
                    }
                } else {
                    $data['workDurationMinutes'] = (int) Carbon::parse($row->clockInTime)->diffInMinutes($now);
                }
                $path = $r->file('photo')->store('attendance', 'local');
                abort_unless($path, 500, 'Foto gagal disimpan.');
                $data[$field.'Photo'] = '/api/attendance/photo/'.basename($path);
                if ($in) {
                    DB::table('attendances')->insert($data);
                } else {
                    $this->todayQuery()->update($data);
                }

                return $this->today();
            });
        } catch (\Throwable $e) {
            if ($path) {
                Storage::disk('local')->delete($path);
            }throw $e;
        }
    }
}
