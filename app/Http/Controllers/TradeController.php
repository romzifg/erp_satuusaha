<?php

namespace App\Http\Controllers;

use App\Services\Ledger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TradeController extends Controller
{
    private const MONEY = 'required|integer|between:1,1000000000000';

    public function list(Request $r, string $area)
    {
        $contacts = DB::table('contacts')->orderBy('name')->get();
        $deals = DB::table('deals')->orderByDesc('id')->when($area === 'billing', fn ($q) => $q->where('status', 'Berhasil')->whereNotIn('id', DB::table('trade_documents')->select('deal_id')->whereNotNull('deal_id')))->get();
        if ($area === 'crm') {
            return compact('contacts', 'deals');
        }
        $documents = DB::table('trade_documents')->orderByDesc('id')->get();
        $payments = DB::table('trade_payments')->orderByDesc('id')->get();

        return compact('contacts', 'documents', 'payments', 'deals');
    }

    public function contact(Request $r)
    {
        $data = $r->validate(['name' => 'required|string|max:120', 'phone' => 'required|string|max:40', 'kind' => 'required|in:Pelanggan,Pemasok', 'email' => 'nullable|email|max:200']);

        return $this->create('contacts', $data);
    }

    private function create($table, $data)
    {
        return ['id' => DB::table($table)->insertGetId($data + ['created_at' => now(), 'updated_at' => now()])];
    }

    public function deal(Request $r)
    {
        $d = $r->validate(['contact_id' => 'required|integer|exists:contacts,id,kind,Pelanggan', 'title' => 'required|string|max:150', 'amount' => self::MONEY, 'due' => 'required|date_format:Y-m-d']);

        return $this->create('deals', $d);
    }

    public function stage(Request $r, int $id)
    {
        $d = $r->validate(['status' => 'required|in:Prospek,Penawaran,Negosiasi,Berhasil,Gagal']);

        return DB::transaction(function () use ($id, $d) {
            $q = DB::table('deals')->where('id', $id);
            $q->lockForUpdate()->firstOrFail();
            abort_if(DB::table('trade_documents')->where('deal_id', $id)->exists(), 409, 'Peluang sudah ditagihkan.');
            $q->update($d + ['updated_at' => now()]);

            return ['ok' => true];
        });
    }

    public function document(Request $r)
    {
        $d = $r->validate(['deal_id' => 'nullable|integer', 'code' => 'required|string|max:50|unique:trade_documents,code', 'day' => 'required|date_format:Y-m-d|before_or_equal:today', 'due' => 'required|date_format:Y-m-d|after_or_equal:day']);
        if (empty($d['deal_id'])) {
            $d += $r->validate(['contact_id' => 'required|integer|exists:contacts,id', 'title' => 'required|string|max:150', 'amount' => self::MONEY]);
        }

        return DB::transaction(function () use ($d) {
            if (! empty($d['deal_id'])) {
                $deal = DB::table('deals')->where('id', $d['deal_id'])->lockForUpdate()->firstOrFail();
                abort_if($deal->status !== 'Berhasil' || DB::table('trade_documents')->where('deal_id', $deal->id)->exists(), 409, 'Peluang belum berhasil atau sudah ditagihkan.');
                $d += ['contact_id' => $deal->contact_id, 'title' => $deal->title, 'amount' => $deal->amount];
            }
            $d['kind'] = DB::table('contacts')->find($d['contact_id'])->kind === 'Pemasok' ? 'Utang' : 'Piutang';

            return $this->create('trade_documents', $d);
        });
    }

    public function pay(Request $r, int $id)
    {
        $d = $r->validate(['amount' => self::MONEY, 'day' => 'required|date_format:Y-m-d|before_or_equal:today', 'token' => 'required|uuid']);

        return DB::transaction(function () use ($d, $id) {
            $q = DB::table('trade_documents')->where('id', $id);
            $doc = $q->lockForUpdate()->firstOrFail();
            $prior = DB::table('trade_payments')->where('token', $d['token'])->first();
            if ($prior) {
                abort_unless($prior->document === $id && $prior->actor === auth()->id() && $prior->amount === (int) $d['amount'] && $prior->day === $d['day'], 409);

                return ['id' => $prior->id];
            }
            abort_if($d['day'] < $doc->day || $d['amount'] > $doc->amount - $doc->paid, 422, 'Tanggal atau nominal pembayaran melebihi batas tagihan.');
            $result = $this->create('trade_payments', $d + ['actor' => auth()->id(), 'document' => $id]);
            $q->increment('paid', (int) $d['amount'], ['updated_at' => now()]);
            DB::table('accounting_entries')->insert(['day' => $d['day'], 'kind' => $doc->kind === 'Piutang' ? 'Pendapatan' : 'Beban', 'category' => $doc->kind === 'Piutang' ? 'Invoice' : 'Tagihan pemasok', 'amount' => $d['amount'], 'note' => $doc->code.' · Pembayaran #'.$result['id'], 'actor' => auth()->id(), 'created' => now()]);

            return $result;
        });
    }

    public function budget(Request $r)
    {
        $d = $r->validate(['period' => 'required|date_format:Y-m', 'category' => 'required|string|max:150', 'amount' => self::MONEY]);
        DB::table('budgets')->upsert([$d + ['created_at' => now(), 'updated_at' => now()]], ['period', 'category'], ['amount', 'updated_at']);

        return ['ok' => true];
    }

    public function adjust(Request $r)
    {
        $rule = Rule::in(array_keys(Ledger::CAPITAL));
        $d = $r->validate(['day' => 'required|date_format:Y-m-d|before_or_equal:today', 'title' => 'required|string|max:150', 'debit' => ['required', $rule], 'credit' => ['required', 'different:debit', $rule], 'amount' => self::MONEY]);

        return $this->create('journal_adjustments', $d + ['actor' => auth()->id()]);
    }

    public function ledger(Request $r)
    {
        $period = $r->validate(['period' => 'required|date_format:Y-m'])['period'];

        return Ledger::report($period);
    }
}
