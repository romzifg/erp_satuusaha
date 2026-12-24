<?php

use App\Http\Controllers\AccessController;
use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\BusinessController;
use App\Http\Controllers\LeaveController;
use App\Http\Controllers\PeopleController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\TradeController;
use App\Http\Controllers\WarehouseController;
use App\Http\Controllers\WorkController;
use App\Http\Middleware\AuthorizeWorkspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', fn () => redirect(auth()->check() ? '/dashboard' : '/login'));
Route::get('/kasir', [BusinessController::class, 'shell']);
Route::get('/sw.js', [BusinessController::class, 'worker']);
Route::middleware('guest')->group(function () {
    Route::get('/login', fn () => Inertia::render('Login', ['demo' => app()->environment('local')]))->name('login');
    Route::post('/login', [SessionController::class, 'login']);
});
Route::middleware(['auth', AuthorizeWorkspace::class])->group(function () {
    Route::post('/logout', [SessionController::class, 'logout']);
    Route::get('/{menu}', [SessionController::class, 'page'])->whereIn('menu', ['warehouses', 'mine', 'team', 'payroll', 'assets', 'projects', 'crm', 'billing', 'ledger', 'dashboard', 'profile', 'workplace', 'attendance', 'history', 'leave', 'access', 'pos', 'inventory', 'settings', 'accounting', 'att-mgmt', 'leave-mgmt', 'leave-settings', 'users-mgmt', 'division-mgmt', 'loc-setting', 'approval-setting', 'reports']);
    Route::prefix('api')->group(function () {
        $guard = fn (string $keys) => AuthorizeWorkspace::class.':'.$keys;
        Route::prefix('ops')->group(function () use ($guard) {
            foreach (['mine', 'team', 'assets', 'projects', 'payroll', 'crm', 'billing'] as $area) {
                $controller = in_array($area, ['crm', 'billing']) ? TradeController::class : WorkController::class;
                $route = Route::get($area, fn (Request $r) => app($controller)->list($r, $area));
                if ($area !== 'mine') {
                    $route->middleware($guard($area));
                }
            }
            Route::middleware($guard('warehouses'))->controller(WarehouseController::class)->group(function () {
                Route::get('warehouses', 'index');
                Route::post('warehouses', 'create');
                Route::post('transfers', 'move');
            });
            Route::controller(WorkController::class)->group(function () use ($guard) {
                Route::get('alerts', 'alerts');
                Route::post('claims', 'claim');
                Route::post('tasks/{id}', 'progress')->whereNumber('id');
                Route::post('shifts', 'shift')->middleware($guard('team'));
                Route::post('claims/{id}', 'review')->middleware($guard('team'));
                Route::post('goals', 'goal')->middleware($guard('team'));
                Route::post('goals/{id}', 'score')->middleware($guard('team'));
                Route::post('assets', 'asset')->middleware($guard('assets'));
                Route::post('assets/{id}', 'assign')->middleware($guard('assets'));
                Route::post('projects', 'project')->middleware($guard('projects'));
                Route::post('tasks', 'task')->middleware($guard('projects'));
                Route::post('payroll', 'payroll')->middleware($guard('payroll'));
                Route::post('payroll/profile', 'profile')->middleware($guard('payroll'));
                Route::post('payroll/batch', 'batch')->middleware($guard('payroll'));
                Route::match(['post', 'delete'], 'payroll/{id}', 'finalize')->middleware($guard('payroll'));
            });
            Route::controller(TradeController::class)->group(function () use ($guard) {
                Route::post('contacts', 'contact')->middleware($guard('crm,billing'));
                Route::post('deals', 'deal')->middleware($guard('crm'));
                Route::post('deals/{id}', 'stage')->middleware($guard('crm'));
                Route::post('documents', 'document')->middleware($guard('billing'));
                Route::post('documents/{id}/pay', 'pay')->middleware($guard('billing'));
                Route::get('ledger', 'ledger')->middleware($guard('ledger'));
                Route::post('budgets', 'budget')->middleware($guard('ledger'));
                Route::post('journals', 'adjust')->middleware($guard('ledger'));
            });
        });
        Route::get('access/me', fn (Request $r) => $r->attributes->get('access'));
        Route::middleware($guard('admin'))->controller(AccessController::class)->group(function () {
            Route::get('access', 'index');
            Route::post('access/roles', 'save');
            Route::delete('access/roles/{id}', 'remove');
            Route::post('access/batch', 'batch');
            Route::put('access/members/{id}', 'assign');
            Route::delete('users/{id}', 'deactivate');
            Route::post('business/cashiers', 'cashier');
        });
        Route::prefix('business')->controller(BusinessController::class)->group(function () use ($guard) {
            Route::get('catalog', 'catalog')->middleware($guard('pos'));
            Route::post('sales', 'sell')->middleware($guard('pos'));
            Route::get('terminal', 'terminal')->middleware($guard('pos'));
            Route::post('terminal', 'activate')->middleware([$guard('pos'), 'throttle:6,1']);
            Route::get('inventory', 'inventory')->middleware($guard('inventory'));
            Route::get('movements', 'movements')->middleware($guard('inventory'));
            Route::post('materials', 'material')->middleware($guard('inventory'));
            Route::post('products', 'product')->middleware($guard('inventory'));
            Route::post('stock', 'stock')->middleware($guard('inventory'));
            Route::get('settings', 'settings')->middleware($guard('settings'));
            Route::post('settings', 'format')->middleware($guard('settings'));
            Route::get('report', 'report')->middleware($guard('accounting'));
            Route::post('entries', 'entry')->middleware($guard('entries'));
        });
        Route::controller(PeopleController::class)->group(function () use ($guard) {
            Route::get('users', 'users')->middleware($guard('users-mgmt,leave-settings,approval-setting'));
            Route::post('users', 'user')->middleware($guard('users-mgmt'));
            Route::get('users/{id}', 'one');
            Route::put('users/{id}', 'user');
            Route::post('users/{id}/reset-password', 'password');
            Route::get('divisions', 'divisions');
            Route::get('divisions/{id}', 'detail');
            Route::get('positions', 'positions');
            Route::get('locations', 'locations');
            Route::get('locations/all', 'locations')->middleware($guard('loc-setting'));
            Route::get('approvals/{id?}', 'approvals')->middleware($guard('approval-setting'));
            Route::put('approvals/{id}', 'configure')->middleware($guard('approval-setting'));
            Route::get('workplace/announcements', 'announcements');
            Route::get('workplace/events', 'events');
        });
        foreach (['divisions' => 'division-mgmt', 'positions' => 'division-mgmt', 'locations' => 'loc-setting', 'announcements' => 'workplace-edit', 'events' => 'workplace-edit'] as $resource => $permission) {
            $path = ($permission === 'workplace-edit' ? 'workplace/' : '').$resource;
            Route::post($path, fn (Request $r) => app(PeopleController::class)->save($r, $resource))->middleware($guard($permission));
            Route::match(['put', 'delete'], $path.'/{id}', fn (Request $r, int $id) => app(PeopleController::class)->save($r, $resource, $id))->middleware($guard($permission));
        }
        Route::prefix('attendance')->controller(AttendanceController::class)->group(function () use ($guard) {
            Route::get('today', 'today');
            Route::get('history', 'history');
            Route::post('clock-in', 'clock');
            Route::post('clock-out', 'clock');
            Route::get('photo/{file}', 'photo')->where('file', '[a-zA-Z0-9]+[.](jpg|jpeg|png|webp)');
            Route::get('hr', 'history')->middleware($guard('att-mgmt'));
            Route::patch('hr/{id}', 'update')->middleware($guard('att-mgmt'));
        });
        Route::controller(LeaveController::class)->group(function () use ($guard) {
            Route::get('leave-types', 'types');
            Route::get('leave-types/eligible', 'types');
            Route::prefix('leave-types/hr')->middleware($guard('leave-settings'))->group(function () {
                Route::get('/', 'types');
                Route::post('/', 'save');
                Route::match(['put', 'delete'], '{code}', 'save');
                Route::get('users/{id}/quotas', 'types');
                Route::put('users/{id}/quotas/{code}', 'quota');
            });
            Route::get('leaves/balances', 'types');
            Route::get('leaves', 'index');
            Route::post('leaves', 'submit');
            Route::delete('leaves/{id}', 'decide');
            Route::get('leaves/hr', 'index')->middleware($guard('leave-mgmt'));
            Route::post('leaves/hr/{id}/{action}', 'decide')->whereIn('action', ['approve', 'reject'])->middleware($guard('leave-mgmt'));
        });
        Route::prefix('reports')->middleware($guard('reports'))->controller(ReportController::class)->group(function () {
            Route::get('summary', 'summary');
            Route::get('attendance', 'attendance');
            Route::get('leave', 'leave');
        });
    });
});
