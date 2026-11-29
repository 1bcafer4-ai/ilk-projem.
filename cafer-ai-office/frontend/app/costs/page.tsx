"use client";

import { CalendarDays, Coins, Info, PhoneCall, Wallet } from "lucide-react";
import Link from "next/link";
import { usePoll } from "@/lib/api";
import { PURPOSE_LABEL, shortDay, usd } from "@/lib/labels";
import type { CostGroup, CostSummary, Department } from "@/lib/types";
import { BarChart } from "@/components/BarChart";
import { Card, Empty, ErrorBox, Loading, PageHeader, StatCard, cx } from "@/components/ui";

function BudgetBar({ label, spent, limit, exceeded }: { label: string; spent: number; limit: number; exceeded: boolean }) {
  if (!limit) {
    return (
      <div className="text-sm">
        <div className="flex justify-between text-slate-300"><span>{label}</span><span className="tabular-nums">{usd(spent)}</span></div>
        <div className="mt-1 text-xs text-slate-500">Limit tanımlı değil · <Link href="/settings" className="text-accent-soft hover:underline">Ayarlar'dan ekleyin</Link></div>
      </div>
    );
  }
  const pct = Math.min(100, (spent / limit) * 100);
  return (
    <div className="text-sm">
      <div className="flex justify-between text-slate-300">
        <span>{label}</span>
        <span className="tabular-nums">{usd(spent)} / {usd(limit)}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/5" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={cx("h-full rounded-full", exceeded ? "bg-rose-500" : pct > 80 ? "bg-amber-400" : "bg-[#338ced]")} style={{ width: `${pct}%` }} />
      </div>
      {exceeded && <div className="mt-1 text-xs font-medium text-rose-300">⚠ Limit doldu — yeni Claude çağrıları durduruldu.</div>}
    </div>
  );
}

function Breakdown({ title, rows, name }: { title: string; rows: CostGroup[]; name: (k: string | null) => string }) {
  const total = rows.reduce((a, r) => a + r.cost_usd, 0);
  return (
    <Card title={title}>
      {rows.length ? (
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-slate-500">
            <tr><th className="pb-2 font-medium">Ad</th><th className="pb-2 text-right font-medium">Çağrı</th><th className="pb-2 text-right font-medium">Token (girdi/çıktı)</th><th className="pb-2 text-right font-medium">Tutar</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key ?? "-"} className="border-t border-white/5">
                <td className="py-2 text-slate-200">{name(r.key)}</td>
                <td className="py-2 text-right tabular-nums text-slate-400">{r.calls}</td>
                <td className="py-2 text-right tabular-nums text-slate-400">{r.input_tokens.toLocaleString("tr-TR")} / {r.output_tokens.toLocaleString("tr-TR")}</td>
                <td className="py-2 text-right tabular-nums text-slate-100">
                  {usd(r.cost_usd)} <span className="text-xs text-slate-500">{total ? `%${Math.round((r.cost_usd / total) * 100)}` : ""}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty>Henüz kayıt yok.</Empty>
      )}
    </Card>
  );
}

export default function CostsPage() {
  const { data, error, refresh } = usePoll<CostSummary>("/api/costs", 5000);
  const { data: depts } = usePoll<Department[]>("/api/departments", 0);
  const agentName = (id: string | null) => {
    if (!id) return "Koordinatör";
    const a = depts?.flatMap((d) => d.agents).find((x) => x.id === id);
    return a ? `${a.name} · ${a.role}` : id;
  };
  const deptName = (id: string | null) => (id ? depts?.find((d) => d.id === id)?.name ?? id : "Koordinatör");

  return (
    <div className="mx-auto max-w-6xl p-6">
      <PageHeader title="Maliyet" subtitle="Claude API kullanımının token ve tahmini dolar karşılığı. Demo modunda ücret oluşmaz." />
      {error && !data && <ErrorBox message={error} onRetry={refresh} />}
      {!data ? !error && <Loading /> : (
        <>
          {data.provider === "mock" && (
            <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              Şu an demo modundasınız; model çağrıları ücretsizdir ve burada kayıt oluşmaz. Claude API'ye geçtiğinizde her çağrı otomatik kaydedilir.
            </div>
          )}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard label="Bugün" value={usd(data.today_usd)} icon={<Coins className="h-4 w-4" />} />
            <StatCard label="Bu ay" value={usd(data.month_usd)} icon={<CalendarDays className="h-4 w-4" />} />
            <StatCard label="Toplam" value={usd(data.total_usd)} icon={<Wallet className="h-4 w-4" />} />
            <StatCard label="Model çağrısı" value={data.calls.toLocaleString("tr-TR")} icon={<PhoneCall className="h-4 w-4" />} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card title="Günlük harcama (son 30 gün)" className="lg:col-span-2">
              <BarChart
                ariaLabel="Son 30 günün günlük harcaması"
                data={data.daily.map((d) => ({ key: d.date, label: shortDay(d.date), value: d.cost_usd }))}
                format={usd}
                labelEvery={5}
              />
            </Card>
            <Card title="Bütçe">
              <div className="space-y-5">
                <BudgetBar label="Bugün" spent={data.budget.today_usd} limit={data.budget.daily_limit_usd} exceeded={data.budget.daily_exceeded} />
                <BudgetBar label="Bu ay" spent={data.budget.month_usd} limit={data.budget.monthly_limit_usd} exceeded={data.budget.monthly_exceeded} />
              </div>
              <p className="mt-5 text-xs text-slate-500">
                Uygulama içi limit, Anthropic Console'daki harcama limitine <b>ek</b> bir güvenlik katmanıdır. Limit dolunca istek hiç gönderilmez.
              </p>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Breakdown title="Ajanlara göre" rows={data.by_agent} name={agentName} />
            <Breakdown title="Departmanlara göre" rows={data.by_department} name={deptName} />
            <Breakdown title="Modellere göre" rows={data.by_model} name={(k) => k ?? "—"} />
            <Breakdown title="İşlem türüne göre" rows={data.by_purpose} name={(k) => (k ? PURPOSE_LABEL[k] ?? k : "—")} />
          </div>
          <p className="mt-4 text-xs text-slate-500">{data.note}</p>
        </>
      )}
    </div>
  );
}
