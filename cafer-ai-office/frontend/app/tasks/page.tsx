"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Plus, Search, Sparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { post, usePoll } from "@/lib/api";
import { TASK_STATUS } from "@/lib/labels";
import type { Department, Task, TaskStatus } from "@/lib/types";
import { Button, Card, Empty, ErrorBox, Loading, PageHeader, TaskRow, cx } from "@/components/ui";

const EXAMPLES = [
  "Aylık 45000 TL gelirle bütçe planı hazırla; kira 15000. 45000-15000 kalan ne kadar?",
  "Power BI öğrenmek için 4 haftalık çalışma planı hazırla",
  "Yeni girişimim için 3 stratejik seçenek ve risk analizi çıkar",
  "Python ile basit bir not uygulaması taslağı yaz ve dosyaya kaydet",
  "Hafta sonu için İzmir gezi planı hazırla",
];

function NewTaskForm({ departments, onCreated }: { departments: Department[]; onCreated: (t: Task) => void }) {
  const params = useSearchParams();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [departmentId, setDepartmentId] = useState(params.get("department") ?? "");
  const [agentId, setAgentId] = useState(params.get("agent") ?? "");
  const [priority, setPriority] = useState("normal");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeAgents = departments.flatMap((d) => d.agents.filter((a) => a.is_active && (!departmentId || a.department_id === departmentId)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const t = await post<Task>("/api/tasks", {
        title,
        description,
        department_id: departmentId || null,
        agent_id: agentId || null,
        priority,
      });
      onCreated(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Görev oluşturulamadı");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" data-testid="new-task-form">
      <div>
        <label htmlFor="title">Görev</label>
        <input id="title" required minLength={3} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ne yapılmasını istiyorsunuz?" className="mt-1" />
      </div>
      <div>
        <label htmlFor="desc">Ayrıntılar (isteğe bağlı)</label>
        <textarea id="desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Bağlam, kısıtlar, beklenen çıktı…" className="mt-1" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="dept">Departman</label>
          <select id="dept" value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setAgentId(""); }} className="mt-1">
            <option value="">Koordinatör seçsin (otomatik)</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="agent">Ajan</label>
          <select id="agent" value={agentId} onChange={(e) => setAgentId(e.target.value)} className="mt-1">
            <option value="">Otomatik</option>
            {activeAgents.map((a) => <option key={a.id} value={a.id}>{a.name} — {a.role}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="prio">Öncelik</label>
          <select id="prio" value={priority} onChange={(e) => setPriority(e.target.value)} className="mt-1">
            <option value="low">Düşük</option>
            <option value="normal">Normal</option>
            <option value="high">Yüksek</option>
          </select>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {EXAMPLES.map((ex) => (
          <button type="button" key={ex} onClick={() => setTitle(ex)} className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-slate-400 ring-1 ring-white/10 hover:text-white">
            <Sparkles className="mr-1 inline h-3 w-3" />{ex.slice(0, 48)}{ex.length > 48 && "…"}
          </button>
        ))}
      </div>
      {error && <ErrorBox message={error} />}
      <Button type="submit" loading={busy} data-testid="submit-task">Görevi koordinatöre gönder</Button>
    </form>
  );
}

function TasksInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [status, setStatus] = useState<TaskStatus | "">("");
  const [q, setQ] = useState("");
  const [showForm, setShowForm] = useState(params.get("new") === "1");
  const qs = new URLSearchParams();
  if (status) qs.set("status", status);
  if (q) qs.set("q", q);
  const { data: tasks, error, refresh } = usePoll<Task[]>(`/api/tasks?${qs}`, 2500);
  const { data: departments } = usePoll<Department[]>("/api/departments", 0);

  useEffect(() => {
    if (params.get("new") === "1") setShowForm(true);
  }, [params]);

  return (
    <div className="mx-auto max-w-6xl p-6">
      <PageHeader
        title="Görev Merkezi"
        subtitle="Görev oluşturun; koordinatör uygun departman ve ajanı seçer, ilerlemeyi buradan izleyin."
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus className="h-4 w-4" /> Yeni görev</Button>}
      />
      <AnimatePresence>
        {showForm && departments && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mb-6 overflow-hidden">
            <Card title="Yeni görev">
              <NewTaskForm departments={departments} onCreated={(t) => router.push(`/tasks/${t.id}`)} />
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <Card
        title="Görev geçmişi"
        action={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ara…" className="!w-44 !py-1.5 pl-8 text-xs" />
            </div>
            <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus | "")} className="!w-40 !py-1.5 text-xs">
              <option value="">Tüm durumlar</option>
              {(Object.keys(TASK_STATUS) as TaskStatus[]).map((s) => <option key={s} value={s}>{TASK_STATUS[s].label}</option>)}
            </select>
          </div>
        }
      >
        {error && !tasks && <ErrorBox message={error} onRetry={refresh} />}
        {!tasks ? !error && <Loading /> : tasks.length ? (
          <div className={cx("-mx-2")} data-testid="task-list">
            {tasks.map((t) => <TaskRow key={t.id} t={t} deptName={departments?.find((d) => d.id === t.department_id)?.name} />)}
          </div>
        ) : (
          <Empty>Görev bulunamadı.</Empty>
        )}
      </Card>
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<Loading />}>
      <TasksInner />
    </Suspense>
  );
}
