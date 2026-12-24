<?php

namespace App\Http\Controllers;

use App\Services\Access;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class PeopleController extends Controller
{
    public function users(Request $r)
    {
        $q = Access::people()->orderBy('u.name');
        if ($r->filled('divisionId')) {
            $q->where('u.divisionId', $r->integer('divisionId'));
        }
        if ($r->filled('search')) {
            $q->where(fn ($q) => $q->whereLike('u.name', '%'.$r->search.'%')->orWhereLike('u.email', '%'.$r->search.'%'));
        }

        return $this->pageData($q, fn ($u) => Access::present($u));
    }

    public function one(int $id)
    {
        abort_unless(auth()->id() === $id || Access::allowed('users-mgmt'), 403);

        return $this->ok(Access::person($id));
    }

    public function user(Request $r, ?int $id = null)
    {
        $can = Access::allowed('users-mgmt');
        abort_unless($can || $id === auth()->id(), 403);
        abort_if($r->hasAny(['role', 'roles', 'isActive']), 403);
        if ($id && ! Access::allowed('admin')) {
            abort_if(Access::current($id)['admin'], 403);
        }
        $rules = ['name' => ($id ? 'sometimes|' : '').'required|string|max:150', 'phone' => 'nullable|string|max:30'];
        if ($can) {
            $rules += ['email' => [$id ? 'sometimes' : 'required', 'email', 'max:150', Rule::unique('users')->ignore($id)], 'joinDate' => 'nullable|date_format:Y-m-d', 'divisionId' => 'nullable|integer|exists:divisions,id', 'positionId' => 'nullable|integer|exists:positions,id'];
        }
        if (! $id) {
            $rules['password'] = 'required|string|min:8|max:72';
        }
        $data = $r->validate($rules);

        return DB::transaction(function () use ($id, $data) {
            if (isset($data['positionId'])) {
                abort_unless(DB::table('positions')->where('id', $data['positionId'])->where('divisionId', $data['divisionId'] ?? null)->exists(), 422, 'Jabatan tidak sesuai divisi.');
            }
            if (! $id) {
                $data['password'] = Hash::make($data['password']);
                $data['joinDate'] ??= today()->toDateString();
                $id = DB::table('users')->insertGetId($data + ['created_at' => now(), 'updated_at' => now()]);
                DB::table('leave_balances')->insert(['userId' => $id, 'year' => now()->year, 'leaveType' => 'annual', 'totalDays' => 12]);
            } else {
                if (isset($data['divisionId']) && ! isset($data['positionId'])) {
                    $data['positionId'] = null;
                }
                DB::table('users')->where('id', $id)->update($data + ['updated_at' => now()]);
            }

            return $this->ok(Access::person($id));
        });
    }

    public function password(Request $r, int $id)
    {
        $self = $id === auth()->id();
        abort_unless($self || Access::allowed('admin'), 403);
        $data = $r->validate(['currentPassword' => $self ? 'required|current_password' : 'nullable', 'newPassword' => 'required|string|min:8|max:72']);
        DB::table('users')->where('id', $id)->update(['password' => Hash::make($data['newPassword']), 'updated_at' => now()]);

        return $this->ok();
    }

    public function divisions()
    {
        $positions = DB::table('positions')->where('isActive', 1)->get()->groupBy('divisionId');

        return $this->ok(DB::table('divisions')->where('isActive', 1)->get()->map(function ($d) use ($positions) {
            $d->positions = $positions[$d->id] ?? [];

            return $this->flags($d);
        }));
    }

    public function detail(int $id)
    {
        return $this->ok($this->flags(DB::table('divisions')->find($id) ?? abort(404)));
    }

    public function positions(Request $r)
    {
        return $this->ok(DB::table('positions')->where('isActive', 1)->when($r->filled('divisionId'), fn ($q) => $q->where('divisionId', $r->integer('divisionId')))->get()->map(fn ($p) => $this->flags($p)));
    }

    public function locations(Request $r)
    {
        $q = DB::table('office_locations')->orderBy('id');

        return $this->ok($r->is('api/locations/all') ? $q->get()->map(fn ($x) => $this->flags($x)) : $q->where('isActive', 1)->get()->map(fn ($x) => $this->flags($x)));
    }

    public function save(Request $r, string $resource, ?int $id = null)
    {
        $table = match ($resource) {
            'locations' => 'office_locations','events' => 'calendar_events','announcements','positions','divisions' => $resource,default => abort(404)
        };
        if ($id) {
            DB::table($table)->where('id', $id)->firstOrFail();
        }
        if ($r->isMethod('delete')) {
            DB::table($table)->where('id', $id)->update(['isActive' => false]);

            return $this->ok();
        }
        $required = $id ? 'sometimes|required' : 'required';
        $rules = match ($table) {
            'office_locations' => ['latitude' => $required.'|numeric|between:-90,90', 'longitude' => $required.'|numeric|between:-180,180', 'radiusMeters' => $required.'|integer|between:1,100000'],
            'positions' => ['divisionId' => $required.'|integer|exists:divisions,id', 'description' => 'nullable|string'],
            'divisions' => ['description' => 'nullable|string'],
            'announcements' => ['body' => $required.'|string', 'category' => 'sometimes|string|max:200', 'title' => $required.'|string|max:250'],
            'calendar_events' => ['title' => $required.'|string|max:250', 'eventType' => 'sometimes|in:company,wellness,holiday,training', 'eventDate' => $required.'|date_format:Y-m-d', 'startTime' => 'nullable|date_format:H:i,H:i:s', 'endTime' => 'nullable|date_format:H:i,H:i:s', 'location' => 'nullable|string|max:250']
        };
        if (! isset($rules['title'])) {
            $rules['name'] = [...($id ? ['sometimes'] : []), 'required', 'string', 'max:200'];
        }
        if ($table === 'divisions') {
            $rules['name'][] = Rule::unique('divisions')->ignore($id);
        }
        if ($table === 'positions') {
            $division = $r->input('divisionId') ?? DB::table('positions')->where('id', $id)->value('divisionId');
            $rules['name'][] = Rule::unique('positions')->where('divisionId', $division)->ignore($id);
        }
        $data = $r->validate($rules + ['isActive' => 'sometimes|boolean']);
        if ($id) {
            DB::table($table)->where('id', $id)->update($data);
        } else {
            if (isset($rules['title'])) {
                $data['createdBy'] = auth()->id();
            }
            if ($table === 'announcements') {
                $data['publishedAt'] = now();
            }
            $id = DB::table($table)->insertGetId($data);
        }

        return $this->ok($this->flags(DB::table($table)->find($id)));
    }

    public function approvals(?int $id = null)
    {
        $configs = DB::table('approval_configs')->orderBy('levelOrder')->get()->groupBy('divisionId');
        $rows = DB::table('divisions')->where('isActive', 1)->when($id, fn ($q) => $q->where('id', $id))->get()->map(function ($d) use ($configs) {
            $d->approvalConfigs = $configs[$d->id] ?? [];

            return $d;
        });

        return $this->ok($id ? $rows->first() : $rows);
    }

    public function configure(Request $r, int $id)
    {
        $levels = $r->validate(['levels' => 'required|array|list|min:1|max:10', 'levels.*.roleLabel' => 'required|distinct|in:responsible,manager,vp,director,hr', 'levels.*.approverUserId' => 'nullable|integer|exists:users,id'])['levels'];
        DB::transaction(function () use ($levels, $id) {
            DB::table('divisions')->where('id', $id)->lockForUpdate()->firstOrFail();
            DB::table('approval_configs')->where('divisionId', $id)->delete();
            foreach ($levels as $i => $l) {
                DB::table('approval_configs')->insert(['divisionId' => $id, 'levelOrder' => $i + 1, 'roleLabel' => $l['roleLabel'], 'approverUserId' => $l['approverUserId'] ?? null]);
            }
        });

        return $this->approvals($id);
    }

    public function events(Request $r)
    {
        return $this->ok(DB::table('calendar_events')->where('isActive', 1)->where('eventDate', '>=', $r->input('from', today()->toDateString()))->orderBy('eventDate')->limit(30)->get());
    }

    public function announcements()
    {
        return $this->ok(DB::table('announcements')->where('isActive', 1)->orderByDesc('publishedAt')->limit(20)->get());
    }
}
