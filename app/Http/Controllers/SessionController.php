<?php

namespace App\Http\Controllers;

use App\Services\Access;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class SessionController
{
    public function login(Request $request)
    {
        $credentials = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        $key = 'login:'.strtolower($credentials['email']).'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages(['email' => 'Terlalu banyak percobaan. Coba kembali sebentar lagi.']);
        }
        if (! Auth::attempt($credentials + ['isActive' => 1])) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['email' => 'Email atau kata sandi salah, atau akun tidak aktif.']);
        }
        RateLimiter::clear($key);
        $request->session()->regenerate();

        return redirect()->intended('/dashboard');
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/login');
    }

    public function page(Request $request, string $menu)
    {
        $access = $request->attributes->get('access');
        $public = ['dashboard', 'workplace', 'profile', 'mine'];
        if (! $access['admin']) {
            $public = array_merge($public, ['attendance', 'history', 'leave']);
        }
        $valid = in_array($menu, $public, true) || ($access['admin'] && $menu === 'access') || in_array($menu, $access['permissions'], true);
        if (! $valid) {
            return redirect('/dashboard');
        }

        return Inertia::render('Workspace', ['user' => fn () => Access::person(auth()->id()), 'menu' => $menu, 'access' => $access]);
    }
}
