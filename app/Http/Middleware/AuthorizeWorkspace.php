<?php

namespace App\Http\Middleware;

use App\Services\Access;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthorizeWorkspace
{
    public function handle(Request $request, Closure $next, string ...$keys)
    {
        if (! $request->user()->isActive) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return $request->expectsJson() ? response()->json(['message' => 'Akun nonaktif'], 401) : redirect('/login');
        }
        if (! $request->attributes->has('access')) {
            $request->attributes->set('access', Access::current(auth()->id()));
        }
        if ($keys) {
            abort_unless(Access::allowed(...$keys), 403, 'Akses ditolak');
        }

        return $next($request);
    }
}
