"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { usePoll } from "@/lib/api";
import type { DepartmentDetail } from "@/lib/types";
import { shortDay } from "@/lib/labels";
import { BarChart } from "@/components/BarChart";
import { AgentBadge, Button, Card, Empty, ErrorBox, Loading, PageHeader, StatCard, TaskRow } from "@/components/ui";

export default function DepartmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, refresh } = usePoll<DepartmentDetail>(`/api/departments/${id}`, 3000);

  if (error && !data) return <div className="p-6"><ErrorBox message={error} onRetry={refresh} /></div>;
  if (!data) return <Loading />;
  const s = data.stats;
  return (
    <div className="mx-auto max-w-7xl p-6">
      <Link href="/departments" className="text-xs text-slate-400 hover:text-white">← Departmanlar</Link>
      <PageHeader
        title={data.name}
        subtitle={data.description}
        action={<Link href={`/tasks?new=1&department=${data.id}`}><Button>Bu departmana görev ver</Button></Link>}
      />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <StatCard label="Toplam görev" value={s.total_tasks} tone={data.color} />
        <StatCard label="Tamamlanan" value={s.completed} tone="#34d399" />
        <StatCard label="Başarısız" value={s.failed} tone="#f43f5e" />
        <StatCard label="Başarı oranı" value={s.success_rate != null ? `%${s.success_rate}` : "—"} tone={data.color} />
        <StatCard label="Ort. süre" value={s.avg_duration_sec != null ? `${s.avg_duration_sec} sn` : "—"} tone="#5b8cff" />
      </div>
      <Card title="Son 14 günde tamamlanan görevler" className="mt-6">
        <BarChart
          ariaLabel={`${data.name} departmanının son 14 günde tamamladığı görevler`}
          data={data.daily.map((d) => ({
            key: d.date,
            label: shortDay(d.date),
            value: d.completed,
            detail: d.failed ? `${d.failed} başarısız` : undefined,
          }))}
          format={(v) => String(Math.round(v))}
          integer
          height={180}
          labelEvery={2}
        />
      </Card>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card title="Departman çalışanları" className="lg:col-span-2">
          <div className="space-y-2">
            {data.agents.map((a) => (
              <Link key={a.id} href={`/agents/${a.id}`} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5 transition hover:bg-white/[0.06]">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl font-bold text-navy-950" style={{ background: a.avatar_color, opacity: a.is_active ? 1 : 0.5 }}>{a.name[0]}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-white">{a.name}</div>
                  <div className="truncate text-xs text-slate-400">{a.role} — {a.specialty}</div>
                </div>
                <AgentBadge status={a.status} />
              </Link>
            ))}
          </div>
          <div className="mt-4 text-xs text-slate-500">Yönlendirme anahtar kelimeleri: {data.keywords.join(", ")}</div>
        </Card>
        <Card title="Görev geçmişi" className="lg:col-span-3">
          {data.tasks.length ? <div className="-mx-2">{data.tasks.map((t) => <TaskRow key={t.id} t={t} />)}</div> : <Empty>Bu departmanda henüz görev yok.</Empty>}
        </Card>
      </div>
    </div>
  );
}
