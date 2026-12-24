<?php

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

Artisan::command('erp:admin', function () {
    if (DB::table('user_access_roles')->where('role_id', 'admin')->exists()) {
        $this->error('Superadmin sudah ada. Gunakan menu Peran & Akses.');

        return 1;
    }
    $name = trim($this->ask('Nama Superadmin'));
    $email = trim($this->ask('Email'));
    $password = $this->secret('Kata sandi (minimal 12 karakter)');
    $check = Validator::make(compact('name', 'email', 'password'), ['name' => 'required|string|max:150', 'email' => 'required|email|max:150|unique:users,email', 'password' => 'required|string|min:12|max:72']);
    if ($check->fails()) {
        $this->error($check->errors()->first());

        return 1;
    }
    if ($password !== $this->secret('Ulangi kata sandi')) {
        $this->error('Kata sandi berbeda.');

        return 1;
    }
    DB::transaction(function () use ($name, $email, $password) {
        DB::table('access_roles')->where('id', 'admin')->lockForUpdate()->firstOrFail();
        if (DB::table('user_access_roles')->where('role_id', 'admin')->exists()) {
            throw new RuntimeException('Superadmin sudah ada.');
        }
        $id = DB::table('users')->insertGetId(compact('name', 'email') + ['password' => Hash::make($password), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('user_access_roles')->insert(['role_id' => 'admin', 'user_id' => $id]);
    });
    $this->info('Superadmin berhasil dibuat.');
})->purpose('Buat Superadmin pertama tanpa akun demo');
