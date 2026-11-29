"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Boxes, Crosshair, Footprints, LayoutList, Plus, RotateCcw, ShieldAlert, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePoll } from "@/lib/api";
import { AGENT_STATUS } from "@/lib/labels";
import type { Agent, AgentStatus, Department, OfficeState } from "@/lib/types";
import { AgentBadge, Button, ErrorBox, Loading, cx } from "../ui";

const OfficeScene = dynamic(() => import("./OfficeScene"), {
  ssr: false,
  loading: () => <Loading label="3D ofis yükleniyor…" />,
});

function detectWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function OfficeView() {
  const { data, error, refresh } = usePoll<OfficeState>("/api/office", 2000);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [mode, setMode] = useState<"3d" | "list">("3d");
  const [selectedDept, setSelectedDept] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [focusDept, setFocusDept] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState(0);
  // Boştaki ajanların ofiste yürümesi (tercih tarayıcıda hatırlanır)
  const [ambient, setAmbient] = useState(true);

  useEffect(() => {
    const ok = detectWebGL();
    setWebgl(ok);
    if (!ok) setMode("list");
    try {
      const saved = localStorage.getItem("cafer-ambient");
      if (saved !== null) setAmbient(saved === "1");
      else if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAmbient(false);
    } catch {
      /* depolama kullanılamıyor */
    }
  }, []);

  const toggleAmbient = () => {
    setAmbient((v) => {
      try {
        localStorage.setItem("cafer-ambient", v ? "0" : "1");
      } catch {
        /* depolama kullanılamıyor */
      }
      return !v;
    });
  };

  const departments = data?.departments ?? [];
  const agents = useMemo(() => departments.flatMap((d) => d.agents), [departments]);
  const counts = useMemo(() => {
    const c: Record<AgentStatus, number> = { IDLE: 0, WORKING: 0, AWAITING_APPROVAL: 0, OFFLINE: 0, ERROR: 0 };
    agents.forEach((a) => (c[a.status] += 1));
    return c;
  }, [agents]);

  const selectDept = (id: string) => {
    setSelectedDept(id);
    setSelectedAgent(null);
    setFocusDept(id);
  };
  const selectAgent = (id: string) => {
    const a = agents.find((x) => x.id === id);
    setSelectedAgent(id);
    if (a) {
      setSelectedDept(a.department_id);
      setFocusDept(a.department_id);
    }
  };
  const reset = () => {
    setFocusDept(null);
    setSelectedDept(null);
    setSelectedAgent(null);
    setResetToken((t) => t + 1);
  };

  const dept = departments.find((d) => d.id === selectedDept) ?? null;
  const agent = agents.find((a) => a.id === selectedAgent) ?? null;
  const listFallback = <ListView departments={departments} onSelectDept={selectDept} onSelectAgent={selectAgent} />;

  return (
    <div className="relative h-[calc(100vh-3rem)] w-full overflow-hidden md:h-screen">
      {/* üst bilgi çubuğu */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-3 p-4">
        <div className="pointer-events-auto rounded-2xl border border-white/10 bg-navy-900/80 px-4 py-3 shadow-glass backdrop-blur">
          <div className="text-xs font-semibold uppercase tracking-[0.25em] text-accent-soft">Sanal Ofis</div>
          <div className="mt-0.5 text-lg font-semibold text-white">CAFER AI OFFICE</div>
          <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
            {(Object.keys(AGENT_STATUS) as AgentStatus[]).map((s) => (
              <span key={s} className="flex items-center gap-1 text-slate-300" data-testid={`legend-${s}`}>
                <span className="h-2 w-2 rounded-full" style={{ background: AGENT_STATUS[s].color }} />
                {AGENT_STATUS[s].label} <b className="tabular-nums text-white">{counts[s]}</b>
              </span>
            ))}
          </div>
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {!!data?.pending_approvals && (
            <Link href="/approvals" className="flex items-center gap-1.5 rounded-xl bg-amber-400/90 px-3 py-2 text-sm font-semibold text-navy-950 shadow-lg">
              <ShieldAlert className="h-4 w-4" /> {data.pending_approvals} onay bekliyor
            </Link>
          )}
          <Link href="/tasks?new=1">
            <Button>
              <Plus className="h-4 w-4" /> Yeni görev
            </Button>
          </Link>
          {mode === "3d" && (
            <Button
              variant="ghost"
              onClick={toggleAmbient}
              title="Boştaki ajanlar ara ara masalarından kalkıp ofiste yürür"
              data-testid="toggle-ambient"
              className={ambient ? "" : "opacity-60"}
            >
              <Footprints className="h-4 w-4" /> Yürüyüş: {ambient ? "Açık" : "Kapalı"}
            </Button>
          )}
          {mode === "3d" && (
            <Button variant="ghost" onClick={reset} title="Kamerayı başlangıç konumuna döndür" data-testid="reset-camera">
              <RotateCcw className="h-4 w-4" /> Sıfırla
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={() => setMode(mode === "3d" ? "list" : "3d")}
            disabled={webgl === false}
            title={webgl === false ? "Tarayıcınız WebGL desteklemiyor" : undefined}
            data-testid="toggle-view"
          >
            {mode === "3d" ? <LayoutList className="h-4 w-4" /> : <Boxes className="h-4 w-4" />}
            {mode === "3d" ? "Liste" : "3D"}
          </Button>
        </div>
      </div>

      {error && !data && (
        <div className="absolute inset-x-4 top-36 z-30">
          <ErrorBox message={error} onRetry={refresh} />
        </div>
      )}
      {webgl === false && (
        <div className="absolute inset-x-4 bottom-4 z-30 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
          WebGL kullanılamıyor; ofis liste görünümünde gösteriliyor.
        </div>
      )}

      {/* sahne */}
      <div className="absolute inset-0">
        {!data ? (
          !error && <div className="grid h-full place-items-center"><Loading label="Ofis durumu alınıyor…" /></div>
        ) : mode === "3d" && webgl ? (
          <SceneBoundary fallback={listFallback}>
            <OfficeScene
              departments={departments}
              selectedDept={selectedDept}
              selectedAgent={selectedAgent}
              focusDept={focusDept}
              resetToken={resetToken}
              ambient={ambient}
              onSelectDept={selectDept}
              onSelectAgent={selectAgent}
            />
          </SceneBoundary>
        ) : (
          <div className="h-full overflow-y-auto px-4 pb-8 pt-44 md:pt-36">{listFallback}</div>
        )}
      </div>

      {/* departman odak çipleri */}
      {mode === "3d" && data && (
        <div className="absolute inset-x-0 bottom-4 z-20 flex justify-center px-4">
          <div className="flex max-w-full gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-navy-900/80 p-1.5 shadow-glass backdrop-blur">
            {departments.map((d) => (
              <button
                key={d.id}
                onClick={() => selectDept(d.id)}
                data-testid={`focus-${d.id}`}
                className={cx(
                  "flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium transition",
                  selectedDept === d.id ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
                )}
              >
                <Crosshair className="h-3.5 w-3.5" style={{ color: d.color }} />
                {d.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* yan panel */}
      <AnimatePresence>
        {dept && (
          <motion.aside
            key="panel"
            initial={{ x: 380, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 380, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="absolute bottom-20 right-4 top-32 z-30 w-[340px] max-w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-white/10 bg-navy-900/90 p-5 shadow-glass backdrop-blur-md"
            data-testid="side-panel"
          >
            <button onClick={reset} className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 hover:bg-white/10" aria-label="Kapat">
              <X className="h-4 w-4" />
            </button>
            {agent ? <AgentPanel agent={agent} dept={dept} onBack={() => setSelectedAgent(null)} /> : <DeptPanel dept={dept} onSelectAgent={selectAgent} />}
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}

function DeptPanel({ dept, onSelectAgent }: { dept: Department; onSelectAgent: (id: string) => void }) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-full" style={{ background: dept.color }} />
        <h2 className="text-lg font-semibold text-white" data-testid="panel-dept-name">{dept.name}</h2>
      </div>
      <p className="mt-2 text-sm text-slate-400">{dept.description}</p>
      <div className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">Çalışanlar</div>
      <div className="mt-2 space-y-1.5">
        {dept.agents.map((a) => (
          <button
            key={a.id}
            onClick={() => onSelectAgent(a.id)}
            className="flex w-full items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3 py-2 text-left ring-1 ring-white/5 transition hover:bg-white/[0.07]"
          >
            <div>
              <div className="text-sm font-medium text-white">{a.name}</div>
              <div className="text-xs text-slate-400">{a.role}</div>
            </div>
            <AgentBadge status={a.status} />
          </button>
        ))}
      </div>
      <div className="mt-5 flex flex-col gap-2">
        <Link href={`/departments/${dept.id}`}>
          <Button className="w-full">Departman detayını aç</Button>
        </Link>
        <Link href={`/tasks?new=1&department=${dept.id}`}>
          <Button variant="ghost" className="w-full">Bu departmana görev ver</Button>
        </Link>
      </div>
    </div>
  );
}

function AgentPanel({ agent, dept, onBack }: { agent: Agent; dept: Department; onBack: () => void }) {
  return (
    <div>
      <button onClick={onBack} className="mb-3 text-xs text-slate-400 hover:text-white">← {dept.name}</button>
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-2xl text-lg font-bold text-navy-950" style={{ background: agent.avatar_color }}>
          {agent.name[0]}
        </div>
        <div>
          <h2 className="text-lg font-semibold text-white" data-testid="panel-agent-name">{agent.name}</h2>
          <div className="text-sm text-slate-400">{agent.role}</div>
        </div>
      </div>
      <div className="mt-3"><AgentBadge status={agent.status} /></div>
      <p className="mt-3 text-sm text-slate-300">{agent.description}</p>
      <div className="mt-2 text-xs text-slate-500">Uzmanlık: {agent.specialty}</div>
      {agent.current_task_id && (
        <Link href={`/tasks/${agent.current_task_id}`} className="mt-3 block rounded-xl bg-blue-500/10 px-3 py-2 text-sm text-blue-200 ring-1 ring-blue-400/20">
          Şu anki görev: #{agent.current_task_id} →
        </Link>
      )}
      {!agent.is_active && <div className="mt-3 rounded-xl bg-white/5 px-3 py-2 text-xs text-slate-400">Bu ajan ilk sürümde pasif. Profil ekranından etkinleştirebilirsiniz.</div>}
      <Link href={`/agents/${agent.id}`} className="mt-5 block">
        <Button className="w-full">Profili aç</Button>
      </Link>
    </div>
  );
}

export function ListView({ departments, onSelectDept, onSelectAgent }: { departments: Department[]; onSelectDept?: (id: string) => void; onSelectAgent?: (id: string) => void }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="office-list">
      {departments.map((d) => (
        <div key={d.id} className="rounded-2xl border border-white/10 bg-navy-850/90 p-4 shadow-glass">
          <button onClick={() => onSelectDept?.(d.id)} className="flex items-center gap-2 text-left">
            <span className="h-3 w-3 rounded-full" style={{ background: d.color }} />
            <span className="font-semibold text-white">{d.name}</span>
          </button>
          <div className="mt-3 space-y-1.5">
            {d.agents.map((a) => (
              <Link
                key={a.id}
                href={`/agents/${a.id}`}
                onClick={(e) => {
                  if (onSelectAgent) {
                    e.preventDefault();
                    onSelectAgent(a.id);
                  }
                }}
                className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-white/5"
              >
                <span className="text-sm text-slate-200">
                  {a.name} <span className="text-xs text-slate-500">· {a.role}</span>
                </span>
                <AgentBadge status={a.status} />
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
