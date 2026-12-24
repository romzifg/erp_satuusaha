<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class Access
{
    public const MAP = [
        'team' => ['HRIS', 'Kelola Shift, klaim & KPI'],
        'payroll' => ['HRIS', 'Kelola Payroll & slip gaji'],
        'assets' => ['HRIS', 'Kelola Aset perusahaan'],
        'projects' => ['Kolaborasi', 'Kelola Proyek & tugas'],
        'crm' => ['Penjualan', 'Kelola CRM & peluang'],
        'billing' => ['Accounting', 'Kelola Invoice & tagihan'],
        'ledger' => ['Accounting', 'Kelola Pembukuan & anggaran'],
        'att-mgmt' => ['HRIS', 'Kelola kehadiran tim'],
        'leave-mgmt' => ['HRIS', 'Tinjau dan putuskan cuti'],
        'leave-settings' => ['HRIS', 'Kelola jenis dan kuota cuti'],
        'users-mgmt' => ['HRIS', 'Tambah dan edit data karyawan'],
        'division-mgmt' => ['HRIS', 'Kelola divisi dan jabatan'],
        'loc-setting' => ['HRIS', 'Kelola lokasi kantor'],
        'approval-setting' => ['HRIS', 'Kelola alur persetujuan'],
        'workplace-edit' => ['HRIS', 'Kelola pengumuman dan agenda'],
        'reports' => ['HRIS', 'Baca laporan SDM'],
        'pos' => ['POS', 'Kasir dan struk sendiri'],
        'all-sales' => ['POS', 'Lihat struk seluruh kasir'],
        'warehouses' => ['POS', 'Kelola gudang dan transfer stok'],
        'inventory' => ['POS', 'Kelola bahan, stok, HPP dan produk'],
        'settings' => ['POS', 'Ubah format struk'],
        'accounting' => ['Accounting', 'Baca laba rugi dan catatan'],
        'entries' => ['Accounting', 'Tambah pendapatan dan beban'],
    ];

    public static function roles()
    {
        return DB::table('access_roles')->orderByDesc('builtin')->orderBy('name')->get()->keyBy('id')->each(function ($r) {
            $r->builtin = (bool) $r->builtin;
            // Preserve existing memberships and historical role IDs.
            if ($r->id === 'admin') {
                $r->name = 'Superadmin';
            } elseif (strtolower($r->name) === 'superadmin') {
                $r->name .= ' (kustom)';
            }
            $r->permissions = $r->id === 'admin' ? array_keys(self::MAP) : json_decode($r->permissions, true);
        });
    }

    public static function current(int $id): array
    {
        $ids = DB::table('user_access_roles')->where('user_id', $id)->pluck('role_id');
        $roles = self::roles()->only($ids->all());

        return ['admin' => $roles->has('admin'), 'permissions' => $roles->pluck('permissions')->flatten()->unique()->values()->all(), 'roles' => $roles->pluck('name')->values()->all()];
    }

    public static function allowed(string ...$permissions): bool
    {
        $access = request()->attributes->get('access');

        return $access['admin'] || count(array_intersect($permissions, $access['permissions'])) > 0;
    }

    public static function people()
    {
        return DB::table('users as u')->leftJoin('positions as p', 'u.positionId', '=', 'p.id')->leftJoin('divisions as d', 'u.divisionId', '=', 'd.id')
            ->leftJoin('user_access_roles as a', function ($join) {
                $join->on('a.user_id', '=', 'u.id')->where('a.role_id', 'admin');
            })
            ->select('u.id', 'u.name', 'u.email', 'u.avatarUrl', 'u.phone', 'u.joinDate', 'u.isActive', 'u.divisionId', 'u.positionId', 'p.name as position', 'd.name as division')
            ->selectRaw("IF(a.role_id IS NULL, 'USER','HR') as role");
    }

    public static function present($u)
    {
        $u->isActive = (bool) $u->isActive;
        foreach (['division', 'position'] as $key) {
            if ($u->$key) {
                $u->$key = ['name' => $u->$key, 'id' => $u->{$key.'Id'}];
            }
        }

        return $u;
    }

    public static function person($id)
    {
        return self::present(self::people()->where('u.id', $id)->firstOrFail());
    }

    public static function audit(string $action, string $subject, $before, $after)
    {
        DB::table('access_history')->insert(['actor' => auth()->id(), 'created' => now(), 'action' => $action, 'subject' => $subject, 'before_state' => json_encode($before), 'after_state' => json_encode($after)]);
    }

    public static function lockAdmin()
    {
        DB::table('access_roles')->where('id', 'admin')->lockForUpdate()->firstOrFail();
        abort_unless(DB::table('user_access_roles')->join('users', 'users.id', '=', 'user_id')->where('user_id', auth()->id())->where('role_id', 'admin')->where('isActive', 1)->lockForUpdate()->first(), 403);
    }
}
