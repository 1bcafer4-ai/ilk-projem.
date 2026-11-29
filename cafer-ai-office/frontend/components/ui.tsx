"use client";

import { motion } from "framer-motion";
import { AlertTriangle, Loader2 } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { AGENT_STATUS, TASK_STATUS } from "@/lib/labels";
import type { AgentStatus, TaskStatus } from "@/lib/types";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className, title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  return (
    <section className={cx("rounded-2xl border border-white/[0.07] bg-navy-850/80 p-5 shadow-glass backdrop-blur", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-sm font-semibold tracking-wide text-slate-200">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </motion.div>
  );
}

export function StatCard({ label, value, hint, icon, tone = "#5b8cff" }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode; tone?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-navy-850/80 p-4 shadow-glass"
    >
      <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-20 blur-2xl" style={{ background: tone }} />
      <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
        {label}
        <span style={{ color: tone }}>{icon}</span>
      </div>
      <div className="mt-2 text-3xl font-semibold tabular-nums text-white">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </motion.div>
  );
}

export function AgentBadge({ status }: { status: AgentStatus }) {
  const s = AGENT_STATUS[status] ?? AGENT_STATUS.OFFLINE;
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1", s.tw)}>
      <span className={cx("h-1.5 w-1.5 rounded-full", status === "WORKING" && "animate-pulse")} style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

export function TaskBadge({ status }: { status: TaskStatus }) {
  const s = TASK_STATUS[status] ?? TASK_STATUS.PENDING;
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1", s.tw)}>
      {["RUNNING", "ASSIGNED", "REVIEW", "PENDING"].includes(status) && <Loader2 className="h-3 w-3 animate-spin" />}
      {s.label}
    </span>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "success"; loading?: boolean };

export function Button({ variant = "primary", loading, className, children, disabled, ...rest }: BtnProps) {
  const styles = {
    primary: "bg-accent text-white hover:bg-accent/90 shadow-[0_4px_20px_rgba(91,140,255,0.35)]",
    ghost: "bg-white/5 text-slate-200 hover:bg-white/10 ring-1 ring-white/10",
    danger: "bg-rose-500/90 text-white hover:bg-rose-500",
    success: "bg-emerald-500/90 text-white hover:bg-emerald-500",
  }[variant];
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
        styles,
        className,
      )}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">{message}</div>
      {onRetry && (
        <button onClick={onRetry} className="text-xs font-semibold underline">
          Tekrar dene
        </button>
      )}
    </div>
  );
}

export function Loading({ label = "Yükleniyor…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 p-6 text-sm text-slate-400">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">{children}</div>;
}

export function TaskRow({ t, deptName }: { t: { id: number; title: string; status: TaskStatus; created_at: string; source: string; subtask_count?: number }; deptName?: string }) {
  return (
    <Link
      href={`/tasks/${t.id}`}
      className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition hover:bg-white/5"
    >
      <div className="min-w-0">
        <div className="truncate text-sm text-slate-100">
          <span className="mr-2 text-slate-500">#{t.id}</span>
          {t.title}
        </div>
        <div className="mt-0.5 text-xs text-slate-500">
          {new Date(t.created_at).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}
          {deptName && ` · ${deptName}`}
          {t.source === "automation" && " · otomasyon"}
          {!!t.subtask_count && ` · ${t.subtask_count} ajan`}
        </div>
      </div>
      <TaskBadge status={t.status} />
    </Link>
  );
}

/* ---------- Basit ve güvenli Markdown görüntüleyici (HTML enjekte etmez) ---------- */

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${key}-${i++}`;
    if (tok.startsWith("**")) out.push(<strong key={k} className="font-semibold text-white">{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith("`")) out.push(<code key={k} className="rounded bg-white/10 px-1 py-0.5 text-[0.85em] text-sky-200">{tok.slice(1, -1)}</code>);
    else out.push(<em key={k} className="text-slate-300">{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i];
    const key = `b${k++}`;
    if (line.startsWith("```")) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) buf.push(lines[i++]);
      i++;
      blocks.push(<pre key={key} className="my-3 overflow-x-auto rounded-xl bg-black/40 p-3 text-xs leading-relaxed text-slate-200 ring-1 ring-white/10">{buf.join("\n")}</pre>);
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const lvl = h[1].length;
      const cls = lvl === 1 ? "mt-2 mb-3 text-xl font-semibold text-white" : lvl === 2 ? "mt-5 mb-2 text-base font-semibold text-white" : "mt-4 mb-1.5 text-sm font-semibold text-slate-100";
      blocks.push(<div key={key} className={cls} role="heading" aria-level={lvl}>{inline(h[2], key)}</div>);
      i++;
      continue;
    }
    if (line.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        const cells = lines[i].split("|").slice(1, -1).map((c) => c.trim());
        if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells);
        i++;
      }
      blocks.push(
        <div key={key} className="my-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri} className={ri === 0 ? "border-b border-white/10 text-slate-300" : "border-b border-white/5 text-slate-300/90"}>
                  {r.map((c, ci) => (ri === 0 ? <th key={ci} className="px-2 py-1.5 font-semibold">{inline(c, `${key}${ri}${ci}`)}</th> : <td key={ci} className="px-2 py-1.5">{inline(c, `${key}${ri}${ci}`)}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (line.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) buf.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push(<blockquote key={key} className="my-3 rounded-xl border-l-4 border-amber-400/60 bg-amber-400/5 px-4 py-2 text-sm text-amber-100/90">{inline(buf.join(" "), key)}</blockquote>);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const items: string[] = [];
      const ordered = /^\s*\d+\./.test(line);
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ""));
      const Tag = ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={key} className={cx("my-2 space-y-1 pl-5 text-sm text-slate-300", ordered ? "list-decimal" : "list-disc")}>
          {items.map((it, ii) => {
            const cb = /^\[( |x)\]\s+(.*)$/.exec(it);
            return (
              <li key={ii}>
                {cb ? (
                  <Fragment>
                    <span className="mr-1.5">{cb[1] === "x" ? "☑" : "☐"}</span>
                    {inline(cb[2], `${key}${ii}`)}
                  </Fragment>
                ) : (
                  inline(it, `${key}${ii}`)
                )}
              </li>
            );
          })}
        </Tag>,
      );
      continue;
    }
    if (line.trim()) blocks.push(<p key={key} className="my-2 text-sm leading-relaxed text-slate-300">{inline(line, key)}</p>);
    i++;
  }
  return <div className="max-w-none">{blocks}</div>;
}
