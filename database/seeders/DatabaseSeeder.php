<?php

namespace Database\Seeders;

use App\Services\Checkout;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new \RuntimeException('Data demo hanya untuk local atau testing.');
        }
        if (DB::table('users')->exists()) {
            $this->command?->warn('Data demo dilewati karena sudah ada pengguna.');

            return;
        }
        DB::transaction(function () {
            foreach (['Human Resources', 'Engineering', 'Operasional', 'Finance', 'Marketing'] as $i => $name) {
                $division[$i] = DB::table('divisions')->insertGetId(compact('name'));
                foreach (['Staf', 'Manajer'] as $j => $title) {
                    $positions[$i][$j] = DB::table('positions')->insertGetId(['divisionId' => $division[$i], 'name' => $title.' '.$name]);
                }
                foreach (['manager', 'hr'] as $k => $roleLabel) {
                    DB::table('approval_configs')->insert(['divisionId' => $division[$i], 'levelOrder' => $k + 1, 'roleLabel' => $roleLabel]);
                }
            }
            $password = Hash::make('password123');
            foreach ([
                'hr' => ['Siti Rahayu', 0, 'admin'], 'hris' => ['Nadia Pratiwi', 0, 'hr'], 'dewi' => ['Dewi Putri', 2, 'cashier'], 'stock' => ['Rizky Wijaya', 2, 'stock'], 'finance' => ['Maya Lestari', 3, 'finance'], 'viewer' => ['Andi Saputra', 4, 'viewer'], 'user' => ['Budi Santoso', 1, null], 'ahmad' => ['Ahmad Fauzi', 1, null], 'reza' => ['Reza Firmansyah', 3, null],
            ] as $key => [$name,$i,$role]) {
                $userId = $ids[$key] = DB::table('users')->insertGetId(['name' => $name, 'email' => $key.'@company.com', 'password' => $key === 'hr' ? Hash::make('hr123') : $password, 'divisionId' => $division[$i], 'positionId' => $positions[$i][(int) ($key === 'hr')], 'joinDate' => today()->subYear(), 'created_at' => now(), 'updated_at' => now()]);
                if ($role) {
                    DB::table('user_access_roles')->insert(['user_id' => $userId, 'role_id' => $role]);
                }
                DB::table('leave_balances')->insert(compact('userId') + ['year' => now()->year, 'leaveType' => 'annual', 'totalDays' => 12, 'usedDays' => $key === 'user' ? 1 : 0]);
                if ($key !== 'hr') {
                    for ($n = 1; $n <= 5; $n++) {
                        $date = today()->subWeekdays($n);
                        DB::table('attendances')->insert(compact('userId', 'date') + ['workType' => $n === 2 ? 'WFA' : 'WFO', 'status' => $n === 3 ? 'late' : 'present', 'clockInTime' => $date->copy()->setTime(8, $n === 3 ? 25 : 0), 'clockOutTime' => $date->copy()->setTime(17, 0), 'workDurationMinutes' => $n === 3 ? 515 : 540]);
                    }
                }
            }
            DB::table('office_locations')->insert(['name' => 'Kantor Jakarta', 'latitude' => -6.175392, 'longitude' => 106.827153, 'radiusMeters' => 200]);
            foreach (['approved', 'pending'] as $status) {
                $approved = $status === 'approved';
                $date = $approved ? today()->subWeekdays(8) : today()->addWeekdays(3);
                $leaveRequestId = DB::table('leave_requests')->insertGetId(compact('status') + ['leaveType' => 'annual', 'userId' => $ids['user'], 'startDate' => $date, 'endDate' => $date, 'totalDays' => 1, 'reason' => $approved ? 'Keperluan keluarga' : 'Acara keluarga', 'submittedAt' => $date->copy()->subWeekdays(4), 'resolvedAt' => $approved ? $date->copy()->subDay() : null, 'currentApprovalLevel' => $approved ? 2 : 1]);
                foreach (['manager', 'hr'] as $i => $approvalRole) {
                    DB::table('leave_approvals')->insert(compact('leaveRequestId', 'approvalRole') + ['approvalLevel' => $i + 1, 'status' => $approved ? 'approved' : ($i ? 'waiting' : 'pending'), 'approverId' => $approved ? $ids['hr'] : null, 'actedAt' => $approved ? $date->copy()->subDay() : null]);
                }
            }
            foreach (['Absensi harian' => 'Periksa lokasi sebelum absen masuk.', 'Pengajuan cuti' => 'Ajukan cuti melalui menu Cuti & Izin.', 'Rapat tim' => 'Silakan periksa agenda kantor minggu ini.'] as $title => $body) {
                DB::table('announcements')->insert(compact('title', 'body') + ['publishedAt' => now(), 'createdBy' => $ids['hr']]);
            }
            DB::table('calendar_events')->insert(['title' => 'Evaluasi operasional', 'eventDate' => today()->addWeekday(), 'startTime' => '09:00', 'endTime' => '10:00', 'location' => 'Ruang rapat', 'createdBy' => $ids['hr']]);
            $this->business($ids);
            $this->operations($ids);
        });
    }

    private function operations(array $ids): void
    {
        $employee = $ids['user'];
        $period = now()->format('Y-m');
        $day = today()->toDateString();
        $due = today()->addWeek()->toDateString();
        $stamp = ['created_at' => now(), 'updated_at' => now()];
        DB::table('warehouses')->insert(['name' => 'Gudang pusat']);
        $stock = DB::table('pos_movements as v')->join('pos_materials as m', 'm.id', '=', 'v.material')->where('v.note', 'Stok awal demo')->sum(DB::raw('v.delta*m.cost'));
        foreach (['120' => [$stock, 'Persediaan awal'], '130' => [3500000, 'Tablet operasional']] as $debit => [$amount,$title]) {
            DB::table('journal_adjustments')->insert(compact('day', 'debit', 'amount', 'title') + ['credit' => '300', 'actor' => $ids['hr']] + $stamp);
        }
        DB::table('work_shifts')->insert(compact('day', 'employee') + ['start' => '09:00', 'end' => '17:30']);
        DB::table('staff_claims')->insert(compact('day', 'employee') + ['kind' => 'Lembur', 'note' => 'Persiapan pembukaan outlet', 'amount' => 50000, 'minutes' => 90] + $stamp);
        DB::table('staff_goals')->insert(compact('employee', 'period') + ['title' => 'Pesanan tepat waktu', 'target' => 120, 'actual' => 80] + $stamp);
        DB::table('office_assets')->insert(compact('employee', 'day') + ['title' => 'Tablet operasional', 'code' => 'TAB-001', 'amount' => 3500000] + $stamp);
        $project_id = DB::table('projects')->insertGetId(compact('due') + ['title' => 'Peluncuran menu baru'] + $stamp);
        DB::table('project_tasks')->insert(compact('project_id', 'employee', 'due') + ['title' => 'Uji resep kopi susu'] + $stamp);
        $contact_id = DB::table('contacts')->insertGetId(['name' => 'Studio Pagi', 'phone' => '08000000001', 'kind' => 'Pelanggan'] + $stamp);
        DB::table('deals')->insert(compact('contact_id', 'due') + ['title' => 'Konsumsi rapat', 'amount' => 450000, 'status' => 'Berhasil'] + $stamp);
        $supplier = DB::table('contacts')->insertGetId(['name' => 'Teknik Jaya', 'phone' => '08000000002', 'kind' => 'Pemasok'] + $stamp);
        DB::table('trade_documents')->insert(compact('day', 'due') + ['code' => 'BILL-DEMO-1', 'kind' => 'Utang', 'contact_id' => $supplier, 'title' => 'Servis mesin', 'amount' => 150000] + $stamp);
        DB::table('budgets')->insert(compact('period') + ['category' => 'Listrik', 'amount' => 250000] + $stamp);
    }

    private function business(array $ids): void
    {
        $demo = json_decode(file_get_contents(__DIR__.'/kedai.json'), true, flags: JSON_THROW_ON_ERROR);
        DB::table('pos_settings')->where('id', 1)->update(['shop' => 'Kedai SatuUsaha']);
        foreach ($demo['materials'] as $key => [$name,$unit,$cost,$stock,$minimum]) {
            $material = $materials[$key] = DB::table('pos_materials')->insertGetId(compact('name', 'unit', 'cost', 'stock', 'minimum'));
            DB::table('pos_movements')->insert(compact('material') + ['delta' => $stock, 'actor' => $ids['stock'], 'note' => 'Stok awal demo', 'created' => now()]);
        }
        foreach ($demo['menu'] as $key => [$name,$price,$recipe]) {
            $product = $products[$key] = DB::table('pos_products')->insertGetId(compact('name', 'price'));
            foreach ($recipe as $item => $qty) {
                DB::table('pos_recipe')->insert(compact('product', 'qty') + ['material' => $materials[$item]]);
            }
        }
        foreach ($demo['orders'] as $i => $order) {
            [$method,$cart] = $order;
            $items = [];
            $total = 0;
            foreach ($cart as $key => $qty) {
                $price = $demo['menu'][$key][1];
                $total += $price * $qty;
                $items[] = compact('price', 'qty') + ['id' => $products[$key]];
            }
            Checkout::record(compact('items', 'method') + ['paid' => $order[2] ?? $total, 'token' => $demo['tokens'][$i]], $ids['dewi']);
        }
        foreach ($demo['entries'] as [$kind,$category,$note,$amount]) {
            DB::table('accounting_entries')->insert(compact('kind', 'category', 'note', 'amount') + ['actor' => $ids['finance'], 'day' => today(), 'created' => now()]);
        }
    }
}
