"use client";

import { Lock, ShieldCheck, Wrench } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { patch, post, usePoll } from "@/lib/api";
import { RISK_LABEL, TOOL_STATUS, fmtDate } from "@/lib/labels";
import type { AgentDetail } from "@/lib/types";
import { AgentBadge, Button, Card, Empty, ErrorBox, Loading, PageHeader, StatCard, TaskRow, cx } from "@/components/ui";

const PERM_LABEL: Record<string, string> = {
  read_only: "Salt okunur",
  can_request_approval: "Onaylı işlem isteyebilir",
  can_delegate: "Görev devredebilir",
  workspace_access: "Çalışma klasörü erişimi",
  web_access: "Web araması (yalnızca Claude modunda)",
};

export default function AgentProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, refresh } = usePoll<AgentDetail>(`/api/agents/${id}`, 3000);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (error && !data) return <div className="p-6"><ErrorBox message={error} onRetry={refresh} /></div>;
  if (!data) return <Loading />;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "İşlem başarısız");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-6">
      <Link href={`/departments/${data.department_id}`} className="text-xs text-slate-400 hover:text-white">← {data.department_name}</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center gap-4">
        <div className="grid h-16 w-16 place-items-center rounded-2xl text-2xl font-bold text-navy-950 shadow-lg" style={{ background: data.avatar_color }}>{data.name[0]}</div>
        <div className="flex-1">
          <PageHeader title={`${data.name} — ${data.role}`} subtitle={data.specialty} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AgentBadge status={data.status} />
          {data.status === "ERROR" && <Button variant="ghost" loading={busy} onClick={() => run(() => post(`/api/agents/${id}/reset`))}>Durumu sıfırla</Button>}
          <Button
            variant={data.is_active ? "ghost" : "success"}
            loading={busy}
            onClick={() => run(() => patch(`/api/agents/${id}`, { is_active: !data.is_active }))}
            data-testid="toggle-active"
          >
            {data.is_active ? "Pasifleştir" : "Etkinleştir"}
          </Button>
        </div>
      </div>
      {actionError && <div className="mb-4"><ErrorBox message={actionError} /></div>}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Görev" value={data.stats.total_tasks} tone={data.department_color} />
        <StatCard label="Tamamlanan" value={data.stats.completed} tone="#34d399" />
        <StatCard label="Başarı" value={data.stats.success_rate != null ? `%${data.stats.success_rate}` : "—"} tone={data.department_color} />
        <StatCard label="Ort. süre" value={data.stats.avg_duration_sec != null ? `${data.stats.avg_duration_sec} sn` : "—"} tone="#5b8cff" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Görev tanımı">
          <p className="text-sm text-slate-300">{data.description}</p>
          <div className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">Yetkiler</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {Object.entries(data.permissions).map(([k, v]) => (
              <span key={k} className={cx("rounded-full px-2.5 py-1 text-xs ring-1", v ? "bg-emerald-400/10 text-emerald-200 ring-emerald-400/20" : "bg-white/5 text-slate-500 ring-white/10 line-through")}>
                {PERM_LABEL[k] ?? k}
              </span>
            ))}
          </div>
        </Card>
        <Card title={<span className="flex items-center gap-2"><Wrench className="h-4 w-4" /> Kullanabileceği araçlar (izin listesi)</span>}>
          <div className="space-y-2">
            {data.tools.map((t) => (
              <div key={t.name} className="flex items-start justify-between gap-3 rounded-xl bg-white/[0.03] px-3 py-2 ring-1 ring-white/5">
                <div>
                  <code className="text-xs text-sky-200">{t.name}</code>
                  <div className="text-xs text-slate-400">{t.description}</div>
                </div>
                <span className={cx("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold", t.requires_approval ? "bg-amber-400/15 text-amber-200" : "bg-white/5 text-slate-400")}>
                  {t.requires_approval ? <span className="flex items-center gap-1"><ShieldCheck className="h-3 w-3" />{RISK_LABEL[t.risk]}</span> : RISK_LABEL[t.risk]}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title={<span className="flex items-center gap-2"><Lock className="h-4 w-4" /> Sistem talimatları</span>} className="mt-6">
        <pre className="whitespace-pre-wrap rounded-xl bg-black/30 p-4 text-xs leading-relaxed text-slate-300 ring-1 ring-white/5">{data.system_prompt}</pre>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Çalışma geçmişi">
          {data.recent_tasks.length ? <div className="-mx-2">{data.recent_tasks.map((t) => <TaskRow key={t.id} t={t} />)}</div> : <Empty>Bu ajan henüz görev yürütmedi.</Empty>}
        </Card>
        <Card title="Araç çağrısı kayıtları">
          {data.recent_tool_calls.length ? (
            <div className="space-y-1.5">
              {data.recent_tool_calls.map((c) => (
                <Link key={c.id} href={`/tasks/${c.task_id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-white/5">
                  <span><code className="text-sky-200">{c.tool_name}</code> <span className="text-slate-500">· #{c.task_id} · {fmtDate(c.created_at)}</span></span>
                  <span className={cx(c.status === "executed" ? "text-emerald-300" : c.status === "blocked" || c.status === "error" ? "text-rose-300" : "text-amber-300")}>{TOOL_STATUS[c.status] ?? c.status}</span>
                </Link>
              ))}
            </div>
          ) : (
            <Empty>Kayıtlı araç çağrısı yok.</Empty>
          )}
        </Card>
      </div>
    </div>
  );
}
