import type { AgentStatus, TaskStatus } from "./types";

export const AGENT_STATUS: Record<AgentStatus, { label: string; color: string; tw: string }> = {
  IDLE: { label: "BOŞTA", color: "#34d399", tw: "bg-emerald-400/15 text-emerald-300 ring-emerald-400/30" },
  WORKING: { label: "ÇALIŞIYOR", color: "#5b8cff", tw: "bg-blue-400/15 text-blue-300 ring-blue-400/30" },
  AWAITING_APPROVAL: { label: "ONAY BEKLİYOR", color: "#fbbf24", tw: "bg-amber-400/15 text-amber-300 ring-amber-400/30" },
  OFFLINE: { label: "ÇEVRİMDIŞI", color: "#64748b", tw: "bg-slate-500/15 text-slate-400 ring-slate-500/30" },
  ERROR: { label: "HATA OLUŞTU", color: "#f43f5e", tw: "bg-rose-500/15 text-rose-300 ring-rose-500/30" },
};

export const TASK_STATUS: Record<TaskStatus, { label: string; tw: string }> = {
  PENDING: { label: "Bekliyor", tw: "bg-slate-400/15 text-slate-300 ring-slate-400/30" },
  ASSIGNED: { label: "Atandı", tw: "bg-violet-400/15 text-violet-300 ring-violet-400/30" },
  RUNNING: { label: "Çalışıyor", tw: "bg-blue-400/15 text-blue-300 ring-blue-400/30" },
  REVIEW: { label: "İnceleniyor", tw: "bg-cyan-400/15 text-cyan-300 ring-cyan-400/30" },
  COMPLETED: { label: "Tamamlandı", tw: "bg-emerald-400/15 text-emerald-300 ring-emerald-400/30" },
  FAILED: { label: "Başarısız", tw: "bg-rose-500/15 text-rose-300 ring-rose-500/30" },
  AWAITING_APPROVAL: { label: "Onay bekliyor", tw: "bg-amber-400/15 text-amber-300 ring-amber-400/30" },
};

export const ACTIVE_TASK: TaskStatus[] = ["PENDING", "ASSIGNED", "RUNNING", "REVIEW"];

export const TOOL_STATUS: Record<string, string> = {
  executed: "Çalıştırıldı",
  blocked: "Engellendi",
  pending_approval: "Onay bekliyor",
  rejected: "Reddedildi",
  error: "Hata",
};

export const RISK_LABEL: Record<string, string> = {
  read: "Salt okunur",
  internal: "Dahili",
  write: "Yazma (onaylı)",
  destructive: "Silme (onaylı)",
  external: "Harici (onaylı)",
};

export const ACTOR_LABEL: Record<string, string> = {
  coordinator: "Koordinatör",
  user: "Kullanıcı",
  system: "Sistem",
};

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
}

export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function duration(a: string | null, b: string | null): string {
  if (!a || !b) return "—";
  const s = Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 1000);
  return s < 60 ? `${s.toFixed(1)} sn` : `${Math.floor(s / 60)} dk ${Math.round(s % 60)} sn`;
}

export const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

/** Dolar tutarı: küçük tutarlarda 4 ondalık, diğerlerinde 2 ondalık. */
export function usd(v: number): string {
  if (v === 0) return "$0";
  const digits = v < 0.01 ? 4 : 2;
  return "$" + v.toFixed(digits);
}

export const PURPOSE_LABEL: Record<string, string> = {
  route: "Yönlendirme",
  agent: "Ajan çalışması",
  synthesis: "Rapor birleştirme",
  test: "Bağlantı testi",
};

/** "2026-11-30" → "30.11" */
export function shortDay(iso: string): string {
  const parts = iso.split("-");
  return parts[2] + "." + parts[1];
}
