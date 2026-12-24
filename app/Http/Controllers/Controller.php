<?php

namespace App\Http\Controllers;

use App\Services\Access;

abstract class Controller
{
    protected function ok($data = null): array
    {
        return ['success' => true, 'data' => $data];
    }

    protected function pageData($query, callable $map): array
    {
        $limit = max(1, min(request()->integer('limit', 30), 200));
        $page = max(1, request()->integer('page', 1));
        $total = $query->count();
        $totalPages = (int) ceil($total / $limit);
        $rows = $query->forPage($page, $limit)->get();
        $people = Access::people()->whereIn('u.id', $rows->pluck('userId')->filter()->unique())->get()->map(fn ($p) => Access::present($p))->keyBy('id');
        foreach ($rows as $row) {
            if (isset($row->userId)) {
                $row->user = $people[$row->userId] ?? null;
            }
        }

        return $this->ok($rows->map($map)) + ['meta' => compact('page', 'limit', 'total', 'totalPages')];
    }

    protected function flags($item)
    {
        foreach (['isActive', 'isSystem', 'alwaysAvailable', 'requiresQuota', 'isPaid', 'isWithinRadius'] as $key) {
            if (isset($item->$key)) {
                $item->$key = (bool) $item->$key;
            }
        }

        return $item;
    }
}
