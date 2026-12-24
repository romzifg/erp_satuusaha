<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class FirstAdminTest extends TestCase
{
    use DatabaseTransactions;

    public function test_only_first_administrator_can_be_created_from_console(): void
    {
        $this->assertStringEndsWith('_test', DB::getDatabaseName());
        if (DB::table('users')->exists()) {
            $this->artisan('erp:admin')->assertFailed();

            return;
        }
        $password = Str::random(24);
        $this->artisan('erp:admin')
            ->expectsQuestion('Nama Superadmin', 'Pengelola')
            ->expectsQuestion('Email', 'admin@example.test')
            ->expectsQuestion('Kata sandi (minimal 12 karakter)', $password)
            ->expectsQuestion('Ulangi kata sandi', $password)
            ->assertSuccessful();
        $this->post('/login', ['email' => 'admin@example.test', 'password' => $password])->assertRedirect('/dashboard');
        $this->getJson('/api/access')->assertOk()->assertJsonCount(1, 'members');
        $this->artisan('erp:admin')->assertFailed();
        $this->seed();
        $this->assertDatabaseCount('users', 1);
    }
}
