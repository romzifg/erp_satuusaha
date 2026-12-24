<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class Ledger
{
    public const CAPITAL = ['100' => 'Kas', '110' => 'Bank', '120' => 'Persediaan', '130' => 'Aset tetap', '200' => 'Pinjaman', '300' => 'Modal'];

    private const ACCOUNTS = self::CAPITAL + ['400' => 'Penjualan POS', '410' => 'Pendapatan lain', '500' => 'HPP', '510' => 'Beban operasi'];

    public static function report(string $period): array
    {
        $from = $period.'-01';
        $until = Carbon::parse($from)->addMonth()->toDateString();
        $journal = [];
        $opening = $closing = array_fill_keys(array_keys(self::ACCOUNTS), 0);
        $flow = ['in' => 0, 'out' => 0];
        $spent = [];
        $record = function ($day, $title, $debit, $credit, $amount) use (&$journal, &$opening, &$closing, &$flow, $from) {
            $amount = (int) $amount;
            if (! $amount) {
                return;
            }
            $closing[$debit] += $amount;
            $closing[$credit] -= $amount;
            if ($day < $from) {
                $opening[$debit] += $amount;
                $opening[$credit] -= $amount;

                return;
            }
            $journal[] = compact('day', 'title', 'debit', 'credit', 'amount');
            $a = in_array($debit, [100, 110]);
            $b = in_array($credit, [100, 110]);
            if ($a !== $b) {
                $flow[$a ? 'in' : 'out'] += $amount;
            }
        };
        // Aggregate POS by business day and settlement method, preserving the original HPP.
        foreach (DB::table('pos_sales')->where('created', '<', $until)->selectRaw('date(created) as day, method, sum(total) as revenue, sum(cost) as cost')->groupByRaw('date(created), method')->get() as $row) {
            $record($row->day, 'POS · '.$row->method, $row->method === 'Tunai' ? 100 : 110, 400, $row->revenue);
            $record($row->day, 'HPP · '.$row->method, 500, 120, $row->cost);
        }
        foreach (DB::table('accounting_entries')->where('day', '<', $until)->selectRaw('day,kind,category,sum(amount) as total')->groupBy('day', 'kind', 'category')->get() as $row) {
            $expense = $row->kind === 'Beban';
            $record($row->day, $row->category, $expense ? 510 : 100, $expense ? 100 : 410, $row->total);
            if ($expense && $row->day >= $from) {
                $spent[$row->category] = ($spent[$row->category] ?? 0) + (int) $row->total;
            }
        }
        foreach (DB::table('journal_adjustments')->where('day', '<', $until)->get() as $row) {
            $record($row->day, $row->title, $row->debit, $row->credit, $row->amount);
        }
        $budgets = DB::table('budgets')->where('period', $period)->get()->keyBy('category');
        $budget = collect(array_unique([...array_keys($spent), ...$budgets->keys()->all()]))->map(fn ($category) => ['category' => (string) $category, 'amount' => $budgets[$category]->amount ?? 0, 'actual' => $spent[$category] ?? 0])->values();
        $accounts = self::ACCOUNTS;
        $capital = self::CAPITAL;
        $assets = $closing[100] + $closing[110] + $closing[120] + $closing[130];
        $liability = -$closing[200];
        $equity = -$closing[300];
        $earnings = -($closing[400] + $closing[410] + $closing[500] + $closing[510]);
        $journal = collect($journal)->sortBy('day')->values();

        $categories = DB::table('accounting_entries')->where('kind', 'Beban')->select('category')
            ->union(DB::table('budgets')->select('category'))->orderBy('category')->pluck('category');

        return compact('accounts', 'capital', 'opening', 'closing', 'journal', 'flow', 'budget', 'categories', 'assets', 'liability', 'equity', 'earnings');
    }
}
