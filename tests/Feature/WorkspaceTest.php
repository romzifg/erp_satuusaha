<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class WorkspaceTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        $this->assertSame('mysql', DB::getDriverName());
        $this->assertStringEndsWith('_test', DB::getDatabaseName());
        $this->travelTo(now()->setDate(2026, 6, 15));
        $this->withoutVite();
        if (! DB::table('users')->exists()) {
            $this->seed();
        } else {
            $this->travelTo(Carbon::parse(DB::table('pos_sales')->min('created')));
        }
    }

    private function account(string $name): User
    {
        return User::whereEmail($name.'@company.com')->firstOrFail();
    }

    public function test_attendance_totals_follow_search_across_pages(): void
    {
        $employee = $this->account('user');
        foreach (range(1, 31) as $day) {
            DB::table('attendances')->insert([
                'userId' => $employee->id, 'date' => sprintf('2031-01-%02d', $day),
                'workType' => 'WFO', 'status' => $day === 1 ? 'late' : 'present',
            ]);
        }
        $url = '/api/attendance/hr?month=2031-01&limit=15&search=';
        $this->actingAs($this->account('hr'))
            ->getJson($url.rawurlencode($employee->name).'&page=3')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('meta.total', 31)
            ->assertJsonPath('totals.present', 31)->assertJsonPath('totals.late', 1);
        $this->getJson($url.'nobody-found')->assertOk()->assertJsonPath('totals.present', 0);
        $this->actingAs($employee)->getJson($url)->assertForbidden();
    }

    public function test_inertia_login_for_each_demo_role(): void
    {
        $this->get('/')->assertRedirect('/login');
        $this->get('/login')
            ->assertSee('<script data-page="app" type="application/json">', false)
            ->assertInertia(fn (AssertableInertia $p) => $p->component('Login', false)->where('demo', false));
        $this->getJson('/api/access')->assertUnauthorized();
        foreach (['hr' => 'access', 'hris' => 'leave-mgmt', 'stock' => 'inventory', 'dewi' => 'pos', 'finance' => 'accounting', 'viewer' => 'reports', 'user' => 'attendance', 'ahmad' => 'history', 'reza' => 'leave'] as $name => $menu) {
            $email = $name.'@company.com';
            $this->post('/login', ['email' => $email, 'password' => $name === 'hr' ? 'hr123' : 'password123'])->assertRedirect('/dashboard');
            $this->get('/'.$menu)->assertInertia(fn (AssertableInertia $p) => $p->component('Workspace', false)->where('menu', $menu)->where('user.email', $email)->missing('user.password'));
            $this->post('/logout')->assertRedirect('/login');
        }
    }

    public function test_roles_and_revocation(): void
    {
        $u = $this->account('user');
        $this->actingAs($u)->getJson('/api/business/inventory')->assertForbidden();
        $this->get('/access')->assertRedirect('/dashboard');
        $this->actingAs($this->account('hr'))->postJson('/api/access/roles', ['name' => 'Tim gudang', 'permissions' => ['inventory']])->assertOk();
        $id = DB::table('access_roles')->where('name', 'Tim gudang')->value('id');
        $this->putJson('/api/access/members/'.$u->id, ['roles' => [$id, 'cashier'], 'active' => true])->assertOk();
        $this->actingAs($u)->getJson('/api/business/inventory')->assertOk();
        $this->getJson('/api/business/catalog')->assertOk();
        $this->actingAs($this->account('hr'))->putJson('/api/access/members/'.$u->id, ['roles' => [], 'active' => false])->assertOk();
        $this->actingAs($u->fresh())->getJson('/api/business/catalog')->assertUnauthorized();
        $this->assertDatabaseCount('access_history', 3);
    }

    public function test_superadmin_batch_changes_are_atomic_and_preserve_other_roles(): void
    {
        $admin = $this->account('hr');
        $employee = $this->account('user');
        $stock = $this->account('stock');
        $batch = ['users' => [$employee->id, $stock->id], 'action' => 'add', 'role' => 'cashier'];
        $url = '/api/access/batch';

        $this->actingAs($this->account('hris'))->getJson('/api/access')->assertForbidden();
        $this->postJson($url, $batch)->assertForbidden();
        $this->actingAs($admin)->getJson('/api/access/me')->assertJsonPath('roles.0', 'Superadmin');
        $this->putJson('/api/access/members/'.$admin->id, ['roles' => [], 'active' => false])->assertForbidden();
        $this->postJson($url, ['role' => 'admin'] + $batch)->assertUnprocessable();
        $this->postJson($url, ['users' => [$admin->id]] + $batch)->assertForbidden();
        $this->postJson($url, $batch)->assertOk()->assertJsonPath('changed', 2);
        $this->postJson($url, $batch)->assertOk()->assertJsonPath('changed', 0);
        $this->assertDatabaseCount('access_history', 2);
        $this->actingAs($stock)->getJson('/api/business/catalog')->assertOk();
        $this->getJson('/api/business/inventory')->assertOk();
        $this->actingAs($admin)->postJson($url, ['action' => 'remove'] + $batch)->assertOk()->assertJsonPath('changed', 2);
        $this->assertDatabaseCount('access_history', 4);
        $this->actingAs($stock)->getJson('/api/business/catalog')->assertForbidden();
        $this->getJson('/api/business/inventory')->assertOk();

        $this->actingAs($admin)->putJson('/api/access/members/'.$employee->id, ['roles' => ['admin'], 'active' => true])->assertOk();
        $this->postJson($url, $batch)->assertForbidden();
        $this->assertDatabaseMissing('user_access_roles', ['user_id' => $stock->id, 'role_id' => 'cashier']);
        $this->assertDatabaseCount('access_history', 5);
    }

    public function test_checkout_and_accounting(): void
    {
        $day = today()->toDateString();
        $this->actingAs($this->account('viewer'))->getJson("/api/business/report?from=$day&to=$day")->assertOk()->assertJson(['profit' => 187800, 'orders' => 6, 'revenue' => 278000, 'cost' => 85200]);
        $this->postJson('/api/business/entries', [])->assertForbidden();
        $this->actingAs($this->account('dewi'))->getJson('/api/business/inventory')->assertForbidden();
        $id = DB::table('pos_products')->where('name', 'Roti mentega')->value('id');
        $cart = ['token' => Str::uuid()->toString(), 'method' => 'Tunai', 'items' => [['id' => $id, 'price' => 10000, 'qty' => 1]], 'paid' => 10000];
        $this->postJson('/api/business/sales', $cart)->assertOk()->assertJsonPath('total', 10000);
        $this->postJson('/api/business/sales', $cart)->assertOk();
        $cart['token'] = Str::uuid()->toString();
        $cart['items'][0]['qty'] = 100;
        $cart['paid'] = 1000000;
        $this->postJson('/api/business/sales', $cart)->assertConflict();
        $this->assertDatabaseCount('pos_sales', 7);
        $this->assertDatabaseCount('pos_movements', 38);
        $this->assertDatabaseHas('pos_materials', ['name' => 'Roti mentega', 'stock' => 3]);
    }

    public function test_leave_uses_quota_only_once_on_final_approval(): void
    {
        $u = $this->account('ahmad');
        $date = today()->startOfYear()->addWeekdays(15)->toDateString();
        $payload = ['leaveType' => 'annual', 'startDate' => $date, 'endDate' => $date, 'reason' => 'Keluarga'];
        $id = $this->actingAs($u)->postJson('/api/leaves', $payload)->assertOk()->json('data.id');
        $this->postJson('/api/leaves', $payload)->assertConflict();
        $path = "/api/leaves/hr/$id/approve";
        $this->postJson($path)->assertForbidden();
        $this->actingAs($this->account('hris'))->postJson($path)->assertOk()->assertJsonPath('data.status', 'pending')->assertJsonPath('data.currentApprovalLevel', 2);
        $this->assertDatabaseHas('leave_balances', ['userId' => $u->id, 'usedDays' => 0]);
        $this->postJson($path)->assertOk()->assertJsonPath('data.status', 'approved');
        $this->postJson($path)->assertConflict();
        $this->assertDatabaseHas('leave_balances', ['userId' => $u->id, 'usedDays' => 1]);
    }

    public function test_office_radius_private_photo_and_clock_out(): void
    {
        Storage::fake('local');
        $image = fn () => UploadedFile::fake()->createWithContent('image.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgQIAZMr0WQAAAABJRU5ErkJggg=='));
        $this->actingAs($this->account('user'))->getJson('/api/locations')->assertJsonPath('data.0.name', 'Kantor Jakarta');
        $this->postJson('/api/attendance/clock-in', ['workType' => 'WFO', 'photo' => $image(), 'lat' => 0, 'lng' => 0])->assertUnprocessable();
        $path = $this->postJson('/api/attendance/clock-in', ['workType' => 'WFO', 'photo' => $image(), 'lat' => -6.175392, 'lng' => 106.827153])->assertOk()->json('data.clockInPhoto');
        $this->get($path)->assertOk();
        $this->postJson('/api/attendance/clock-out', ['photo' => $image()])->assertOk();
        $this->actingAs($this->account('reza'))->get($path)->assertForbidden();
    }

    public function test_master_data_stock_receipt_and_expenses(): void
    {
        $this->actingAs($this->account('hris'));
        $division = $this->postJson('/api/divisions', ['name' => 'Logistik'])->assertOk()->json('data.id');
        $position = $this->postJson('/api/positions', ['name' => 'Pengawas', 'divisionId' => $division])->assertOk()->json('data.id');
        $employee = $this->postJson('/api/users', ['name' => 'Pengawas', 'divisionId' => $division, 'positionId' => $position, 'email' => 'logistik@example.test', 'password' => Str::random(20)])->assertOk()->json('data.id');
        $this->putJson("/api/leave-types/hr/users/$employee/quotas/annual", ['year' => now()->year, 'totalDays' => 14])->assertOk();
        $this->assertDatabaseHas('leave_balances', ['userId' => $employee, 'totalDays' => 14]);
        $this->postJson('/api/workplace/announcements', ['title' => 'Info', 'body' => 'Rapat divisi'])->assertOk();
        $this->actingAs($this->account('stock'));
        $id = $this->postJson('/api/business/materials', ['name' => 'Madu', 'cost' => 50, 'unit' => 'ml', 'minimum' => 1])->assertOk()->json('id');
        $this->postJson('/api/business/stock', ['id' => $id, 'delta' => 5.5, 'note' => 'Pembelian'])->assertOk();
        $this->postJson('/api/business/products', ['name' => 'Madu sachet', 'active' => true, 'price' => 2000, 'recipe' => [['id' => $id, 'qty' => 2.75]]])->assertOk();
        $this->actingAs($this->account('hr'))->getJson('/api/business/catalog')->assertJsonFragment(['name' => 'Madu sachet', 'available' => 2]);
        $this->postJson('/api/business/settings', ['shop' => 'Cabang', 'width' => 80])->assertOk();
        $this->getJson('/api/business/catalog')->assertJsonPath('sales.0.receipt.shop', 'Kedai SatuUsaha');
        $this->actingAs($this->account('finance'))->postJson('/api/business/entries', ['kind' => 'Beban', 'category' => 'Sewa', 'amount' => 20000, 'day' => today()->toDateString()])->assertOk();
    }

    public function test_stock_counts_and_filtered_history(): void
    {
        $this->actingAs($this->account('dewi'))->getJson('/api/business/movements')->assertForbidden();
        $this->actingAs($this->account('stock'));
        $id = DB::table('pos_materials')->insertGetId(['name' => 'Uji Stok', 'unit' => 'kg', 'cost' => 100, 'minimum' => 0]);
        $base = ['id' => $id, 'note' => 'Pemeriksaan'];
        $url = '/api/business/stock';
        $this->postJson($url, $base + ['delta' => 3.125])->assertOk();
        $this->postJson($url, $base + ['delta' => -4])->assertStatus(422);
        $this->postJson($url, $base + ['delta' => -0.125])->assertOk();
        $this->postJson($url, $base + ['target' => 0, 'expected' => 3.125])->assertStatus(409);
        $this->postJson($url, $base + ['target' => 3, 'expected' => 3])->assertStatus(422);
        $this->postJson($url, $base + ['target' => 0, 'expected' => 3, 'delta' => 2])->assertStatus(422);
        $this->postJson($url, $base + ['target' => 0, 'expected' => 3])->assertOk();
        $this->assertDatabaseHas('pos_materials', ['id' => $id, 'stock' => 0]);
        $history = '/api/business/movements?material='.$id;
        $day = today()->toDateString();
        $this->getJson($history.'&kind=adjustment&from='.$day.'&to='.$day)->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.delta', '-3.000');
        $this->getJson($history.'&from='.today()->addDay()->toDateString())->assertJsonPath('total', 0);
        $this->getJson($history)->assertJsonPath('total', 3)->assertJsonPath('data.1.kind', 'out');
    }
}
