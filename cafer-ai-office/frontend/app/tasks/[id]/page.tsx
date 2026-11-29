"use client";

import { Check, CircleDot, Download, GitBranch, Printer } from "lucide-react";
import { ApprovalCard } from "@/components/ApprovalCard";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { post, usePoll } from "@/lib/api";
import { ACTIVE_TASK, ACTOR_LABEL, PURPOSE_LABEL, TOOL_STATUS, duration, fmtDate, fmtTime, usd } from "@/lib/labels";
import type { Department, TaskDetail, TaskStatus } from "@/lib/types";
import { Button, Card, ErrorBox, Loading, Markdown, TaskBadge, cx } from "@/components/ui";

const FLOW: TaskStatus[] = ["PENDING", "ASSIGNED", "RUNNING", "REVIEW", "COMPLETED"];
const FLOW_LABEL: Record<string, string> = { PENDING: "Alındı", ASSIGNED: "Atandı", RUNNING: "Çalışıyor", REVIEW: "İnceleniyor", COMPLETED: "Tamamlandı" };

function Stepper({ status }: { status: TaskStatus }) {
  const idx = status === "AWAITING_APPROVAL" ? 2 : status === "FAILED" ? -1 : FLOW.indexOf(status);
  return (
    <div className="flex items-center gap-1" data-testid="task-stepper">
      {FLOW.map((s, i) => {
        const done = idx > i || status === "COMPLETED";
        const current = idx === i && status !== "COMPLETED";
        return (
          <div key={s} className="flex flex-1 items-center gap-1">
            <div className={cx("flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1",
              done ? "bg-emerald-400/15 text-emerald-200 ring-emerald-400/30" : current ? "bg-accent/20 text-white ring-accent/40" : "bg-white/[0.03] text-slate-500 ring-white/10")}>
              {done ? <Check className="h-3 w-3" /> : <CircleDot className={cx("h-3 w-3", current && "animate-pulse")} />}
              {s === "RUNNING" && status === "AWAITING_APPROVAL" ? "Onay bekliyor" : FLOW_LABEL[s]}
            </div>
            {i < FLOW.length - 1 && <div className={cx("h-px flex-1", done ? "bg-emerald-400/40" : "bg-white/10")} />}
          </div>
        );
      })}
    </div>
  );
}

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: t, error, refresh } = usePoll<TaskDetail>(`/api/tasks/${id}`, 1500);
  const { data: depts } = usePoll<Department[]>("/api/departments", 0);
  const [cancelling, setCancelling] = useState(false);

  if (error && !t) return <div className="p-6"><ErrorBox message={error} onRetry={refresh} /></div>;
  if (!t) return <Loading />;
  const agentName = (aid: string | null) => depts?.flatMap((d) => d.agents).find((a) => a.id === aid)?.name ?? aid ?? "—";
  const deptOf = (did: string | null) => depts?.find((d) => d.id === did);
  const pending = t.approvals.filter((a) => a.status === "PENDING");
  const live = ACTIVE_TASK.includes(t.status);

  return (
    <div className="mx-auto max-w-6xl p-6">
      <Link href="/tasks" className="text-xs text-slate-400 hover:text-white">← Görev Merkezi</Link>
      <div className="mb-5 mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">Görev #{t.id} · {t.source === "automation" ? "otomasyon" : "kullanıcı"} · sağlayıcı: {t.provider === "mock" ? "demo" : t.provider}</div>
          <h1 className="mt-1 text-2xl font-semibold text-white" data-testid="task-title">{t.title}</h1>
          {t.description && <p className="mt-1 max-w-3xl text-sm text-slate-400">{t.description}</p>}
        </div>
        <div className="flex items-center gap-2" data-testid="task-status">
          <TaskBadge status={t.status} />
          {(t.status === "AWAITING_APPROVAL" || t.status === "PENDING") && (
            <Button variant="ghost" loading={cancelling} onClick={async () => { setCancelling(true); try { await post(`/api/tasks/${t.id}/cancel`); } finally { setCancelling(false); refresh(); } }}>
              İptal et
            </Button>
          )}
        </div>
        <div className="flex w-full justify-end gap-2 print:hidden">
          <a href={`/api/tasks/${t.id}/export.md`} download data-testid="export-md">
            <Button variant="ghost" className="!px-2.5 !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Markdown indir</Button>
          </a>
          <Button variant="ghost" className="!px-2.5 !py-1.5 text-xs" onClick={() => window.print()} title="Tarayıcının yazdırma penceresinde 'PDF olarak kaydet' seçebilirsiniz">
            <Printer className="h-3.5 w-3.5" /> Yazdır / PDF
          </Button>
        </div>
      </div>

      <Card className="mb-6"><Stepper status={t.status} /></Card>

      {pending.length > 0 && (
        <div className="mb-6 space-y-3">
          {pending.map((ap) => <ApprovalCard key={ap.id} ap={ap} onDone={refresh} />)}
        </div>
      )}
      {t.error && <div className="mb-6"><ErrorBox message={t.error} /></div>}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card title={<span className="flex items-center gap-2"><GitBranch className="h-4 w-4" /> Koordinatör ataması</span>}>
            {t.routing.reasoning ? <p className="text-sm text-slate-300" data-testid="routing-reason">{t.routing.reasoning}</p> : <p className="text-sm text-slate-500">Koordinatör görevi değerlendiriyor…</p>}
            <div className="mt-4 space-y-3">
              {t.subtasks.map((s) => {
                const d = deptOf(s.department_id);
                return (
                  <div key={s.id} className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5" data-testid="subtask">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/agents/${s.agent_id}`} className="text-sm font-medium text-white hover:underline">
                        <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: d?.color }} />
                        {agentName(s.agent_id)} <span className="text-xs text-slate-500">· {d?.name}</span>
                      </Link>
                      <TaskBadge status={s.status} />
                    </div>
                    <div className="mt-1 text-xs text-slate-500">Alt görev #{s.id} · {s.llm_calls} model çağrısı · süre {duration(s.started_at, s.completed_at)}</div>
                    {s.error && <div className="mt-2 text-xs text-rose-300">{s.error}</div>}
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title="Sonuç">
            {t.output ? (
              <div data-testid="task-output"><Markdown text={t.output} /></div>
            ) : live || t.status === "AWAITING_APPROVAL" ? (
              <div className="text-sm text-slate-400">Ajanlar çalışıyor; sonuç hazır olduğunda burada görünecek.</div>
            ) : (
              <div className="text-sm text-slate-500">Sonuç üretilmedi.</div>
            )}
            {t.subtasks.some((s) => s.output) && (
              <details className="mt-4">
                <summary className="cursor-pointer text-xs text-slate-400">Ajanların ham çıktıları</summary>
                {t.subtasks.map((s) => s.output && (
                  <div key={s.id} className="mt-3 rounded-xl bg-black/20 p-3 ring-1 ring-white/5"><Markdown text={s.output} /></div>
                ))}
              </details>
            )}
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card title="Zaman bilgileri">
            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-slate-500">Oluşturuldu</dt><dd className="text-slate-200">{fmtDate(t.created_at)}</dd>
              <dt className="text-slate-500">Başladı</dt><dd className="text-slate-200">{fmtDate(t.started_at)}</dd>
              <dt className="text-slate-500">Bitti</dt><dd className="text-slate-200">{fmtDate(t.completed_at)}</dd>
              <dt className="text-slate-500">Süre</dt><dd className="text-slate-200">{duration(t.started_at, t.completed_at)}</dd>
              <dt className="text-slate-500">Model çağrısı</dt><dd className="text-slate-200">{t.llm_calls}</dd>
              <dt className="text-slate-500">Maliyet</dt>
              <dd className="text-slate-200" data-testid="task-cost">
                {t.cost.calls ? (
                  <>
                    {usd(t.cost.cost_usd)}{t.cost.estimated && " (tahmini)"}
                    <span className="block text-xs text-slate-500">{t.cost.input_tokens.toLocaleString("tr-TR")} girdi / {t.cost.output_tokens.toLocaleString("tr-TR")} çıktı token</span>
                    <details className="mt-1 text-xs">
                      <summary className="cursor-pointer text-slate-400">Çağrı ayrıntısı ({t.cost.calls})</summary>
                      <ul className="mt-1 space-y-0.5 text-slate-400">
                        {t.cost.rows.map((r, i) => (
                          <li key={i} className="flex justify-between gap-2">
                            <span>{PURPOSE_LABEL[r.purpose] ?? r.purpose}{r.agent_id ? ` · ${agentName(r.agent_id)}` : ""}</span>
                            <span className="tabular-nums text-slate-300">{usd(r.cost_usd)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </>
                ) : t.provider === "mock" ? "Ücretsiz (demo)" : "—"}
              </dd>
            </dl>
          </Card>
          <Card title={`Araç çağrıları (${t.tool_calls.length})`}>
            {t.tool_calls.length ? (
              <div className="space-y-2">
                {t.tool_calls.map((c) => (
                  <details key={c.id} className="rounded-xl bg-white/[0.03] px-3 py-2 ring-1 ring-white/5">
                    <summary className="flex cursor-pointer items-center justify-between text-xs">
                      <span><code className="text-sky-200">{c.tool_name}</code> <span className="text-slate-500">· {agentName(c.agent_id)}</span></span>
                      <span className={cx(c.status === "executed" ? "text-emerald-300" : ["blocked", "error", "rejected"].includes(c.status) ? "text-rose-300" : "text-amber-300")}>{TOOL_STATUS[c.status] ?? c.status}</span>
                    </summary>
                    <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-[11px] text-slate-400">{JSON.stringify(c.arguments, null, 2)}</pre>
                    {c.result && <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-black/30 p-2 text-[11px] text-slate-300">{c.result}</pre>}
                  </details>
                ))}
              </div>
            ) : <div className="text-sm text-slate-500">Araç kullanılmadı.</div>}
          </Card>
          <Card title="İşlem kayıtları">
            <ol className="space-y-2" data-testid="task-logs">
              {t.logs.map((l) => (
                <li key={l.id} className="flex gap-2 text-xs">
                  <span className="w-14 shrink-0 tabular-nums text-slate-500">{fmtTime(l.created_at)}</span>
                  <span className={cx("w-20 shrink-0 truncate font-semibold", l.level === "error" ? "text-rose-300" : l.level === "warn" ? "text-amber-300" : "text-accent-soft")}>
                    {ACTOR_LABEL[l.actor] ?? agentName(l.actor)}
                  </span>
                  <span className="text-slate-300">{l.message}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
