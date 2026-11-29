"use client";

import {
  Bot,
  Boxes,
  Building2,
  CalendarClock,
  LayoutDashboard,
  ListTodo,
  Settings as SettingsIcon,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { usePoll } from "@/lib/api";
import { cx } from "./ui";

const NAV = [
  { href: "/", label: "Sanal Ofis", icon: Boxes },
  { href: "/dashboard", label: "Yönetim Paneli", icon: LayoutDashboard },
  { href: "/departments", label: "Departmanlar", icon: Building2 },
  { href: "/agents", label: "Ajanlar", icon: Bot },
  { href: "/tasks", label: "Görev Merkezi", icon: ListTodo },
  { href: "/approvals", label: "Onaylar", icon: ShieldCheck, badge: true },
  { href: "/automations", label: "Otomasyon", icon: CalendarClock },
  { href: "/costs", label: "Maliyet", icon: Wallet },
  { href: "/settings", label: "Ayarlar", icon: SettingsIcon },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data: health, error } = usePoll<{ provider: string; demo: boolean }>("/api/health", 10000);
  const { data: office } = usePoll<{ pending_approvals: number; active_tasks: number }>("/api/office", 4000);

  return (
    <div className="flex min-h-screen">
      <aside className="print:hidden sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-white/[0.06] bg-navy-950/80 px-3 py-5 backdrop-blur md:flex">
        <Link href="/" className="mb-8 flex items-center gap-2.5 px-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-accent to-violet-500 text-sm font-bold text-white shadow-[0_4px_18px_rgba(91,140,255,0.45)]">
            C
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-wide text-white">CAFER AI</div>
            <div className="text-[10px] font-semibold tracking-[0.3em] text-accent-soft">OFFICE</div>
          </div>
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            const Icon = n.icon;
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cx(
                  "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
                  active ? "bg-accent/15 text-white ring-1 ring-accent/30" : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
                )}
              >
                <Icon className={cx("h-4 w-4", active ? "text-accent-soft" : "text-slate-500 group-hover:text-slate-300")} />
                <span className="flex-1">{n.label}</span>
                {n.badge && !!office?.pending_approvals && (
                  <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-navy-950">{office.pending_approvals}</span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.03] p-3 text-xs">
          <div className="mb-1 text-slate-500">Yapay zekâ sağlayıcısı</div>
          {error ? (
            <div className="font-semibold text-rose-300">Backend bağlantısı yok</div>
          ) : health ? (
            <div className={cx("font-semibold", health.demo ? "text-amber-300" : "text-emerald-300")}>
              {health.demo ? "DEMO MODU (sahte ajanlar)" : "Claude API"}
            </div>
          ) : (
            <div className="text-slate-400">…</div>
          )}
          {!!office?.active_tasks && <div className="mt-1 text-slate-400">{office.active_tasks} görev yürütülüyor</div>}
        </div>
      </aside>

      {/* mobil üst menü */}
      <div className="print:hidden fixed inset-x-0 top-0 z-30 flex gap-1 overflow-x-auto border-b border-white/10 bg-navy-950/95 px-2 py-2 md:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={cx("whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs", path === n.href ? "bg-accent/20 text-white" : "text-slate-400")}>
            {n.label}
          </Link>
        ))}
      </div>

      <main className="min-w-0 flex-1 pt-12 md:pt-0">{children}</main>
    </div>
  );
}
