<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class OperationsTest extends TestCase
{
    use DatabaseTransactions;

    private function loginAs(string $name): int
    {
        $user = User::whereEmail($name.'@company.com')->firstOrFail();
        $this->actingAs($user);

        return $user->id;
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->assertStringEndsWith('_test', DB::getDatabaseName());
        if (! DB::table('users')->exists()) {
            $this->seed();
        }
        $this->withoutVite();
    }

    public function test_offline_cashier_grants_conflicts_and_retries(): void
    {
        $device = (string) Str::uuid();
        $this->loginAs('user');
        $url = '/api/business/terminal?device='.$device;
        $this->getJson($url)->assertForbidden();
        $this->loginAs('dewi');
        $catalog = $this->getJson($url)->assertOk()->json();
        $item = $catalog['products'][0];
        $item['qty'] = 1;
        $token = (string) Str::uuid();
        $order = compact('token', 'device') + ['grant' => $catalog['grant'], 'items' => [$item], 'paid' => $item['price'], 'method' => 'Tunai', 'sold' => $catalog['issued']];
        $route = '/api/business/sales';
        $this->postJson($route, ['device' => (string) Str::uuid()] + $order)->assertForbidden();
        $this->postJson($route, ['method' => 'QRIS'] + $order)->assertUnprocessable();
        $this->postJson($route, ['sold' => $catalog['issued'] + 86401] + $order)->assertUnprocessable();
        $this->loginAs('hr');
        $this->postJson($route, $order)->assertForbidden();
        $this->loginAs('dewi');
        $bad = $order;
        $bad['items'][0]['recipe'] = [12345 => 1];
        $this->postJson($route, $bad)->assertConflict();
        $this->assertDatabaseHas('pos_sync_issues', compact('token'));
        $this->travel(26)->hours();
        $sale = $this->postJson($route, $order)->assertOk()->json();
        $this->assertSame($catalog['issued'], strtotime($sale['created']));
        $this->postJson($route, $order)->assertOk()->assertJsonPath('id', $sale['id']);
        $this->assertDatabaseMissing('pos_sync_issues', compact('token'));
        $this->assertSame(1, DB::table('pos_sales')->where('token', $token)->count());
        $this->travelBack();
    }

    public function test_payroll_batch_is_atomic_and_private(): void
    {
        $a = $this->loginAs('user');
        $b = $this->loginAs('ahmad');
        $period = '2030-06';
        $this->postJson('/api/ops/payroll/profile', [])->assertForbidden();
        $this->postJson('/api/ops/payroll/batch', [])->assertForbidden();
        $this->getJson('/api/ops/mine?period='.$period)->assertJsonMissingPath('profiles');
        $claim = $this->postJson('/api/ops/claims', ['day' => today()->toDateString(), 'kind' => 'Reimbursement', 'note' => 'Ongkos', 'amount' => 50000])->assertOk()->json('id');
        $period = today()->format('Y-m');
        $this->loginAs('hr');
        foreach ([$a, $b] as $employee) {
            $this->postJson('/api/ops/payroll/profile', compact('employee') + ['base' => 4000000, 'allowance' => 100000, 'health' => 0, 'social' => 0, 'tax' => 50000, 'deduction' => 0])->assertOk();
        }
        DB::table('staff_claims')->whereIn('employee', [$a, $b])->where('status', 'Menunggu')->where('id', '!=', $claim)->update(['status' => 'Ditolak']);
        $batch = ['period' => $period, 'employees' => [$a, $b]];
        $this->postJson('/api/ops/payroll/batch', $batch)->assertConflict();
        $this->assertDatabaseMissing('payslips', ['employee' => $a, 'period' => $period]);
        $this->postJson('/api/ops/claims/'.$claim, ['status' => 'Disetujui'])->assertOk();
        $this->postJson('/api/ops/payroll/batch', $batch)->assertOk()->assertJsonPath('count', 2);
        $this->assertDatabaseHas('payslips', ['employee' => $b, 'period' => $period, 'net' => 4100000]);
        $this->postJson('/api/ops/payroll/batch', $batch)->assertConflict();
    }

    public function test_alerts_permissions_and_shift_override(): void
    {
        $employee = $this->loginAs('reza');
        $day = today()->toDateString();
        $this->postJson('/api/ops/claims', compact('day') + ['kind' => 'Reimbursement', 'note' => 'Taksi', 'amount' => 30000])->assertOk();
        $this->getJson('/api/ops/alerts')->assertOk()->assertJsonMissing(['path' => '/team?tab=Pengajuan&period='.now()->format('Y-m')]);
        $this->loginAs('hr');
        $this->getJson('/api/ops/alerts')->assertOk()->assertJsonFragment(['path' => '/team?tab=Pengajuan&period='.now()->format('Y-m')]);
        $this->postJson('/api/ops/shifts', compact('employee', 'day') + ['start' => '10:00', 'end' => '17:00'])->assertOk();
        $this->loginAs('reza');
        $this->travelTo(today()->setTime(10, 8));
        Storage::fake('local');
        $photo = UploadedFile::fake()->createWithContent('image.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgQIAZMr0WQAAAABJRU5ErkJggg=='));
        $this->postJson('/api/attendance/clock-in', compact('photo') + ['workType' => 'WFA'])->assertOk()->assertJsonPath('data.status', 'present');
        $this->loginAs('hr');
        $this->postJson('/api/ops/shifts', compact('employee', 'day') + ['start' => '08:00', 'end' => '16:00'])->assertConflict();
    }

    public function test_delegated_permissions_and_budgets(): void
    {
        $this->loginAs('hr');
        $role = $this->postJson('/api/access/roles', ['name' => 'Proyek dan CRM', 'permissions' => ['crm', 'projects']])->assertOk()->json('id');
        $id = User::whereEmail('ahmad@company.com')->value('id');
        $this->putJson('/api/access/members/'.$id, ['roles' => [$role], 'active' => true])->assertOk();
        $period = now()->format('Y-m');
        $this->postJson('/api/ops/budgets', compact('period') + ['category' => 'Tes', 'amount' => 40000])->assertOk();
        $this->getJson('/api/ops/ledger?period='.$period)->assertJsonFragment(['category' => 'Tes', 'amount' => 40000, 'actual' => 0]);
        $this->loginAs('ahmad');
        $this->getJson('/api/ops/projects?period='.$period)->assertOk();
        $this->getJson('/api/ops/crm')->assertOk();
        $this->getJson('/api/ops/ledger?period='.$period)->assertForbidden();
        $this->getJson('/api/ops/billing')->assertForbidden();
        $this->get('/payroll')->assertRedirect('/dashboard');
    }

    public function test_transfers_protect_pos_stock_and_ignore_retries(): void
    {
        $this->loginAs('hr');
        $destination = $this->postJson('/api/ops/warehouses', ['name' => 'Rak uji'])->assertOk()->json('id');
        $m = DB::table('pos_materials')->where('name', 'Kopi arabika')->first();
        $payload = ['material' => $m->id, 'qty' => 1.125, 'source' => 1, 'destination' => $destination, 'note' => 'Uji stok', 'token' => (string) Str::uuid()];
        $url = '/api/ops/transfers';
        $this->postJson($url, $payload)->assertOk();
        $this->postJson($url, $payload)->assertOk();
        $this->assertDatabaseHas('pos_materials', ['id' => $m->id, 'stock' => $m->stock - 1.125]);
        $this->assertDatabaseHas('warehouse_stock', ['material' => $m->id, 'warehouse' => $destination, 'qty' => 1.125]);
        $return = ['source' => $destination, 'destination' => 1, 'token' => (string) Str::uuid()] + $payload;
        $this->postJson($url, ['qty' => 2] + $return)->assertConflict();
        $this->postJson($url, $return)->assertOk();
        $this->assertDatabaseHas('pos_materials', ['id' => $m->id, 'stock' => $m->stock]);
        $this->loginAs('dewi');
        $this->postJson($url, $payload)->assertForbidden();
    }

    public function test_new_pages_and_private_access(): void
    {
        $period = now()->format('Y-m');
        foreach (['warehouses', 'mine', 'team', 'payroll', 'projects', 'assets', 'ledger', 'billing', 'crm'] as $area) {
            $this->loginAs('hr');
            $this->get('/'.$area)->assertOk();
            $this->getJson("/api/ops/$area?period=$period")->assertOk();
            $this->loginAs('ahmad');
            if ($area !== 'mine') {
                $this->getJson("/api/ops/$area?period=$period")->assertForbidden();
            }
        }
        $this->postJson('/api/ops/payroll', [])->assertForbidden();
        $this->postJson('/api/ops/claims/1', [])->assertForbidden();
        $this->postJson('/api/ops/documents', [])->assertForbidden();
    }

    public function test_payroll_snapshots_and_posts_once(): void
    {
        $employee = $this->loginAs('ahmad');
        $period = now()->format('Y-m');
        $day = today()->toDateString();
        $id = $this->postJson('/api/ops/claims', compact('day') + ['kind' => 'Lembur', 'note' => 'Tambahan', 'minutes' => 120, 'amount' => 75000])->assertOk()->json('id');
        $refund = $this->postJson('/api/ops/claims', compact('day') + ['kind' => 'Reimbursement', 'note' => 'Transport', 'amount' => 25000])->assertOk()->json('id');
        $this->loginAs('hr');
        $pay = compact('employee', 'period') + ['base' => 5000000, 'allowance' => 500000, 'thr' => 0, 'severance' => 0, 'tax' => 100000, 'social' => 25000, 'health' => 50000, 'deduction' => 0];
        $this->postJson('/api/ops/payroll', $pay)->assertConflict();
        foreach ([$id, $refund] as $claim) {
            $this->postJson('/api/ops/claims/'.$claim, ['status' => 'Disetujui'])->assertOk();
        }
        $draft = $this->postJson('/api/ops/payroll', $pay)->assertOk()->json('id');
        $this->deleteJson('/api/ops/payroll/'.$draft)->assertOk();
        $slip = $this->postJson('/api/ops/payroll', $pay)->assertOk()->json('id');
        $this->postJson('/api/ops/payroll', $pay)->assertConflict();
        $this->loginAs('ahmad');
        $this->getJson('/api/ops/mine?period='.$period)->assertJsonCount(0, 'slips');
        $this->loginAs('hr');
        $this->postJson('/api/ops/payroll/'.$slip)->assertOk();
        $this->postJson('/api/ops/payroll/'.$slip)->assertConflict();
        $this->deleteJson('/api/ops/payroll/'.$slip)->assertConflict();
        $this->assertDatabaseHas('accounting_entries', ['amount' => 5425000, 'category' => 'Payroll']);
        $this->assertEquals(1, DB::table('accounting_entries')->where('category', 'Payroll')->count());
        $this->loginAs('ahmad');
        $this->getJson('/api/ops/mine?period='.$period)->assertJsonPath('slips.0.net', 5425000);
        $this->loginAs('reza');
        $this->getJson('/api/ops/mine?period='.$period)->assertJsonCount(0, 'slips');
    }

    public function test_opportunity_invoice_partial_payment_and_journal(): void
    {
        $this->loginAs('hr');
        $day = today()->toDateString();
        $period = now()->format('Y-m');
        $contact_id = $this->postJson('/api/ops/contacts', ['name' => 'PT Test', 'kind' => 'Pelanggan', 'phone' => '0812'])->assertOk()->json('id');
        $deal_id = $this->postJson('/api/ops/deals', compact('contact_id') + ['amount' => 75000, 'title' => 'Paket', 'due' => $day])->assertOk()->json('id');
        $doc = compact('day', 'deal_id') + ['code' => 'INV-TEST', 'due' => $day];
        $this->postJson('/api/ops/documents', $doc)->assertConflict();
        $this->postJson('/api/ops/deals/'.$deal_id, ['status' => 'Berhasil'])->assertOk();
        $id = $this->postJson('/api/ops/documents', $doc)->assertOk()->json('id');
        $this->postJson('/api/ops/documents', ['code' => 'INV-2'] + $doc)->assertConflict();
        $url = '/api/ops/documents/'.$id.'/pay';
        $p = compact('day') + ['amount' => 45000, 'token' => (string) Str::uuid()];
        $this->postJson($url, $p)->assertOk();
        $this->postJson($url, $p)->assertOk();
        $this->postJson($url, ['token' => (string) Str::uuid()] + $p)->assertUnprocessable();
        $this->assertDatabaseHas('trade_documents', ['id' => $id, 'paid' => 45000]);
        $this->postJson($url, ['token' => (string) Str::uuid(), 'amount' => 30000] + $p)->assertOk();
        $this->postJson('/api/ops/journals', compact('day') + ['title' => 'Modal', 'amount' => 500000, 'debit' => '100', 'credit' => '300'])->assertOk();
        $l = $this->getJson('/api/ops/ledger?period='.$period)->assertOk()->json();
        $this->assertEquals(0, array_sum($l['closing']));
        $this->assertEquals($l['assets'], $l['liability'] + $l['earnings'] + $l['equity']);
        $this->assertEquals(75000, DB::table('accounting_entries')->where('category', 'Invoice')->sum('amount'));
    }

    public function test_assignments_and_staff_boundaries(): void
    {
        $employee = $this->loginAs('ahmad');
        $this->loginAs('hr');
        $day = today()->addDay()->toDateString();
        $period = now()->format('Y-m');
        $this->postJson('/api/ops/shifts', compact('employee', 'day') + ['start' => '09:00', 'end' => '16:00'])->assertOk();
        $goal = $this->postJson('/api/ops/goals', compact('employee', 'period') + ['title' => 'Pesanan', 'target' => 20])->assertOk()->json('id');
        $this->postJson('/api/ops/goals/'.$goal, ['actual' => 19, 'review' => 'Baik'])->assertOk();
        $asset = $this->postJson('/api/ops/assets', compact('day') + ['title' => 'HP', 'code' => 'HP-003', 'amount' => 4000000])->assertOk()->json('id');
        $this->postJson('/api/ops/assets/'.$asset, compact('employee'))->assertOk();
        $project_id = $this->postJson('/api/ops/projects', ['title' => 'Proyek baru', 'due' => $day])->assertOk()->json('id');
        $task = $this->postJson('/api/ops/tasks', compact('employee', 'project_id') + ['title' => 'Review', 'due' => $day])->assertOk()->json('id');
        $this->loginAs('reza');
        $this->postJson('/api/ops/tasks/'.$task, ['status' => 'Selesai'])->assertForbidden();
        $this->loginAs('ahmad');
        $this->postJson('/api/ops/tasks/'.$task, ['status' => 'Selesai'])->assertOk();
        $this->getJson('/api/ops/mine?period='.$period)->assertJsonPath('tasks.0.status', 'Selesai')->assertJsonPath('goals.0.actual', 19)->assertJsonPath('assets.0.id', $asset);
    }
}
