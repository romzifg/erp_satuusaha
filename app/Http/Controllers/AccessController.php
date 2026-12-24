<?php

namespace App\Http\Controllers;

use App\Services\Access;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AccessController
{
    public function index()
    {
        $roles = Access::roles()->values();
        $memberships = DB::table('user_access_roles')->get()->groupBy('user_id');
        $members = Access::people()->orderBy('u.name')->get()->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'email' => $u->email, 'division' => $u->division, 'active' => (bool) $u->isActive, 'roles' => ($memberships[$u->id] ?? collect())->pluck('role_id')]);
        $history = DB::table('access_history as h')->join('users as u', 'h.actor', '=', 'u.id')->select('h.*', 'u.name as operator')->orderByDesc('h.id')->limit(50)->get()->each(function ($h) {
            foreach (['before_state', 'after_state'] as $k) {
                $h->$k = json_decode($h->$k, true);
            }
            $h->created = Carbon::parse($h->created)->toIso8601String();
        });

        return ['permissions' => Access::MAP] + compact('roles', 'members', 'history');
    }

    public function save(Request $request)
    {
        $input = $request->validate(['id' => 'sometimes|uuid', 'name' => 'required|string|max:64', 'permissions' => 'required|array|list|min:1', 'permissions.*' => ['string', 'distinct', Rule::in(array_keys(Access::MAP))]]);
        $keys = $input['permissions'];
        abort_if(in_array(strtolower($input['name']), ['karyawan', 'administrator', 'superadmin'], true), 422, 'Nama peran tidak valid');
        foreach (['entries' => 'accounting', 'all-sales' => 'pos'] as $extra => $base) {
            abort_if(in_array($extra, $keys) && ! in_array($base, $keys), 422, 'Izin dasar belum dipilih.');
        }

        return DB::transaction(function () use ($input, $keys) {
            Access::lockAdmin();
            $id = $input['id'] ?? (string) Str::uuid();
            $roles = Access::roles();
            $before = $roles->get($id);
            abort_if(isset($input['id']) && (! $before || $before->builtin), 403);
            abort_if(DB::table('access_roles')->where('name', $input['name'])->where('id', '!=', $id)->exists(), 409, 'Nama peran sudah digunakan.');
            DB::table('access_roles')->updateOrInsert(['id' => $id], ['name' => $input['name'], 'permissions' => json_encode($keys)]);
            $after = Access::roles()->get($id);
            Access::audit($before ? 'Ubah peran' : 'Tambah peran', $input['name'], $before, $after);

            return (array) $after;
        });
    }

    public function remove(string $id)
    {
        return DB::transaction(function () use ($id) {
            Access::lockAdmin();
            $role = Access::roles()->get($id);
            abort_if(! $role || $role->builtin, 403);
            abort_if(DB::table('user_access_roles')->where('role_id', $id)->exists(), 409, 'Lepaskan peran dari semua akun terlebih dahulu.');
            DB::table('access_roles')->where('id', $id)->delete();
            Access::audit('Hapus peran', $role->name, $role, null);

            return ['ok' => true];
        });
    }

    public function assign(Request $request, int $id)
    {
        $data = $request->validate(['roles' => 'present|array|list', 'roles.*' => 'required|string|distinct|exists:access_roles,id', 'active' => 'required|boolean']);

        return $this->change($id, $data);
    }

    public function batch(Request $request)
    {
        $data = $request->validate([
            'users' => 'required|array|list|min:1|max:100',
            'users.*' => 'required|integer|min:1|distinct|exists:users,id',
            'role' => 'required|string',
            'action' => 'required|in:add,remove',
        ]);

        return DB::transaction(function () use ($data) {
            Access::lockAdmin();
            $roles = Access::roles();
            $role = $data['role'];
            abort_if($role === 'admin' || ! $roles->has($role), 422, 'Pilih peran selain Superadmin.');
            $changed = 0;
            foreach (collect($data['users'])->map(fn ($id) => (int) $id)->sort() as $id) {
                abort_if($id === auth()->id(), 403, 'Akses sendiri tidak dapat diubah.');
                $user = DB::table('users')->where('id', $id)->lockForUpdate()->firstOrFail();
                $old = DB::table('user_access_roles')->where('user_id', $id)->pluck('role_id')->all();
                abort_if(in_array('admin', $old, true), 403, 'Ubah akses Superadmin satu per satu.');
                $add = $data['action'] === 'add';
                if (in_array($role, $old, true) === $add) {
                    continue;
                }
                $new = $add ? [...$old, $role] : array_values(array_diff($old, [$role]));
                $this->persist($user, $roles, $old, $new, (bool) $user->isActive);
                $changed++;
            }

            return ['changed' => $changed];
        }, 3);
    }

    private function change(int $id, array $data)
    {
        abort_if($id === auth()->id(), 403, 'Akses sendiri tidak dapat diubah.');

        return DB::transaction(function () use ($id, $data) {
            Access::lockAdmin();
            $u = DB::table('users')->lockForUpdate()->find($id);
            abort_unless($u, 404);
            $roles = Access::roles();
            $old = DB::table('user_access_roles')->where('user_id', $id)->pluck('role_id')->all();
            $new = $data['roles'] ?? $old;
            $active = (bool) ($data['active'] ?? $u->isActive);
            if (isset($data['cashier'])) {
                abort_if(! $active || in_array('admin', $old), 422);
                $new = array_values(array_diff($old, ['cashier']));
                if ($data['cashier']) {
                    $new[] = 'cashier';
                }
            }
            abort_if(count($new) !== $roles->only($new)->count() || (in_array('admin', $new) && count($new) > 1), 422, 'Pilihan peran tidak valid.');

            return $this->persist($u, $roles, $old, $new, $active);
        });
    }

    private function persist($u, $roles, array $old, array $new, bool $active): array
    {
        $id = $u->id;
        $snapshot = fn ($keys, $enabled) => ['active' => (bool) $enabled, 'roles' => $keys, 'titles' => $roles->only($keys)->pluck('name')->values()];
        DB::table('users')->where('id', $id)->update(['isActive' => $active, 'updated_at' => now()]);
        DB::table('user_access_roles')->where('user_id', $id)->delete();
        foreach ($new as $role) {
            DB::table('user_access_roles')->insert(['user_id' => $id, 'role_id' => $role]);
        }
        $after = $snapshot($new, $active);
        Access::audit('Akses karyawan', $u->name.' · '.$u->email, $snapshot($old, $u->isActive), $after);

        return $after;
    }

    public function cashier(Request $request)
    {
        $data = $request->validate(['id' => 'required|integer', 'enabled' => 'required|boolean']);

        return $this->change($data['id'], ['cashier' => $data['enabled']]);
    }

    public function deactivate(int $id)
    {
        return $this->change($id, ['active' => false]);
    }
}
