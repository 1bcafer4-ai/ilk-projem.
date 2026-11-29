"use client";

import { CalendarClock, Play, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { del, patch, post, usePoll } from "@/lib/api";
import { DAYS, fmtDate } from "@/lib/labels";
import type { Automation, AutomationRun, Department } from "@/lib/types";
import { Button, Card, Empty, ErrorBox, Loading, PageHeader, TaskBadge, cx } from "@/components/ui";

const TYPE_LABEL = { daily: "Günlük", weekly: "Haftalık", monthly: "Aylık" } as const;

function scheduleText(a: Automation) {
  const time = `${String(a.hour).padStart(2, "0")}:${String(a.minute).padStart(2, "0")}`;
  if (a.schedule_type === "daily") return `Her gün ${time}`;
  if (a.schedule_type === "weekly") return `Her ${DAYS[a.day_of_week ?? 0]} ${time}`;
  return `Her ayın ${a.day_of_month ?? 1}. günü ${time}`;
}

function NewAutomation({ departments, onDone }: { departments: Department[]; onDone: () => void }) {
  const [f, setF] = useState({ name: "", schedule_type: "daily" as Automation["schedule_type"], hour: 9, minute: 0, day_of_week: 0, day_of_month: 1, task_title: "", task_description: "", department_id: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post("/api/automations", {
        ...f,
        department_id: f.department_id || null,
        day_of_week: f.schedule_type === "weekly" ? f.day_of_week : null,
        day_of_month: f.schedule_type === "monthly" ? f.day_of_month : null,
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydedilemedi");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
      <div><label>Ad</label><input required minLength={2} value={f.name} onChange={(e) => set("name", e.target.value)} className="mt-1" /></div>
      <div><label>Departman</label>
        <select value={f.department_id} onChange={(e) => set("department_id", e.target.value)} className="mt-1">
          <option value="">Koordinatör seçsin</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <div><label>Görev başlığı</label><input required minLength={3} value={f.task_title} onChange={(e) => set("task_title", e.target.value)} className="mt-1" /></div>
      <div><label>Görev açıklaması</label><input value={f.task_description} onChange={(e) => set("task_description", e.target.value)} className="mt-1" /></div>
      <div className="grid grid-cols-3 gap-2">
        <div><label>Sıklık</label>
          <select value={f.schedule_type} onChange={(e) => set("schedule_type", e.target.value)} className="mt-1">
            <option value="daily">Günlük</option><option value="weekly">Haftalık</option><option value="monthly">Aylık</option>
          </select>
        </div>
        <div><label>Saat</label><input type="number" min={0} max={23} value={f.hour} onChange={(e) => set("hour", Number(e.target.value))} className="mt-1" /></div>
        <div><label>Dakika</label><input type="number" min={0} max={59} value={f.minute} onChange={(e) => set("minute", Number(e.target.value))} className="mt-1" /></div>
      </div>
      <div>
        {f.schedule_type === "weekly" && (<><label>Gün</label><select value={f.day_of_week} onChange={(e) => set("day_of_week", Number(e.target.value))} className="mt-1">{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></>)}
        {f.schedule_type === "monthly" && (<><label>Ayın günü (1-28)</label><input type="number" min={1} max={28} value={f.day_of_month} onChange={(e) => set("day_of_month", Number(e.target.value))} className="mt-1" /></>)}
      </div>
      {error && <div className="md:col-span-2"><ErrorBox message={error} /></div>}
      <div className="md:col-span-2"><Button type="submit" loading={busy}>Otomasyonu kaydet</Button></div>
    </form>
  );
}

export default function AutomationsPage() {
  const { data, error, refresh } = usePoll<Automation[]>("/api/automations", 5000);
  const { data: history, refresh: refreshHistory } = usePoll<AutomationRun[]>("/api/automations-history", 3000);
  const { data: departments } = usePoll<Department[]>("/api/departments", 0);
  const [showNew, setShowNew] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const act = async (id: number, fn: () => Promise<unknown>) => {
    setBusy(id);
    setActionError(null);
    try {
      await fn();
      await Promise.all([refresh(), refreshHistory()]);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "İşlem başarısız");
    } finally {
      setBusy(null);
    }
  };

  const groups = (["daily", "weekly", "monthly"] as const).map((type) => ({ type, items: (data ?? []).filter((a) => a.schedule_type === type) }));

  return (
    <div className="mx-auto max-w-6xl p-6">
      <PageHeader
        title="Otomasyon Merkezi"
        subtitle="Zamanlanmış görevler APScheduler ile çalışır (saat dilimi: Europe/Istanbul). Uygulama açık olduğu sürece tetiklenir."
        action={<Button onClick={() => setShowNew((s) => !s)}><Plus className="h-4 w-4" /> Yeni otomasyon</Button>}
      />
      {showNew && departments && (
        <Card title="Yeni otomasyon" className="mb-6"><NewAutomation departments={departments} onDone={() => { setShowNew(false); refresh(); }} /></Card>
      )}
      {actionError && <div className="mb-4"><ErrorBox message={actionError} /></div>}
      {error && !data && <ErrorBox message={error} onRetry={refresh} />}
      {!data ? !error && <Loading /> : (
        <div className="grid gap-6 lg:grid-cols-3">
          {groups.map((g) => (
            <Card key={g.type} title={`${TYPE_LABEL[g.type]} görevler`}>
              {g.items.length ? (
                <div className="space-y-3">
                  {g.items.map((a) => (
                    <div key={a.id} className={cx("rounded-xl p-3 ring-1", a.enabled ? "bg-white/[0.03] ring-white/10" : "bg-white/[0.01] opacity-60 ring-white/5")}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-medium text-white">{a.name}</div>
                          <div className="text-xs text-slate-400"><CalendarClock className="mr-1 inline h-3 w-3" />{scheduleText(a)}</div>
                        </div>
                        <label className="flex items-center gap-1.5 text-[11px]">
                          <input type="checkbox" checked={a.enabled} onChange={() => act(a.id, () => patch(`/api/automations/${a.id}`, { enabled: !a.enabled }))} />
                          {a.enabled ? "Açık" : "Kapalı"}
                        </label>
                      </div>
                      <p className="mt-2 text-xs text-slate-400">{a.description || a.task_title}</p>
                      <div className="mt-2 text-[11px] text-slate-500">Sonraki: {fmtDate(a.next_run_at)} · Son: {fmtDate(a.last_run_at)}</div>
                      <div className="mt-2 flex gap-2">
                        <Button variant="ghost" className="!px-2.5 !py-1 text-xs" loading={busy === a.id} onClick={() => act(a.id, () => post(`/api/automations/${a.id}/run`))}>
                          <Play className="h-3 w-3" /> Şimdi çalıştır
                        </Button>
                        <Button variant="ghost" className="!px-2.5 !py-1 text-xs" onClick={() => confirm(`"${a.name}" silinsin mi?`) && act(a.id, () => del(`/api/automations/${a.id}`))}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <Empty>Tanımlı otomasyon yok.</Empty>}
            </Card>
          ))}
        </div>
      )}

      <Card title="Otomasyon geçmişi" className="mt-6">
        {history?.length ? (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-slate-500"><tr><th className="py-2">Zaman</th><th>Otomasyon</th><th>Tetikleyen</th><th>Görev</th></tr></thead>
            <tbody>
              {history.map((r) => (
                <tr key={r.id} className="border-t border-white/5">
                  <td className="py-2 text-xs text-slate-400">{fmtDate(r.created_at)}</td>
                  <td className="text-slate-200">{r.automation_name}</td>
                  <td className="text-xs text-slate-400">{r.triggered_by === "manual" ? "Elle" : "Zamanlayıcı"}</td>
                  <td>{r.task_id ? <Link href={`/tasks/${r.task_id}`} className="inline-flex items-center gap-2 text-xs text-accent-soft">#{r.task_id} {r.task_status && <TaskBadge status={r.task_status} />}</Link> : <span className="text-xs text-rose-300">{r.message}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>Henüz çalıştırma yok.</Empty>}
      </Card>
    </div>
  );
}
