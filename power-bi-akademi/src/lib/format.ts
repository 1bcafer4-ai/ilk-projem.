const tr = 'tr-TR';

export function formatTl(n: number, compact = false): string {
  if (compact) {
    if (Math.abs(n) >= 1e9) return `₺${(n / 1e9).toLocaleString(tr, { maximumFractionDigits: 2 })} Mr`;
    if (Math.abs(n) >= 1e6) return `₺${(n / 1e6).toLocaleString(tr, { maximumFractionDigits: 1 })} Mn`;
    if (Math.abs(n) >= 1e3) return `₺${(n / 1e3).toLocaleString(tr, { maximumFractionDigits: 0 })} B`;
  }
  return `₺${n.toLocaleString(tr, { maximumFractionDigits: 0 })}`;
}

export const formatCount = (n: number) => n.toLocaleString(tr, { maximumFractionDigits: 0 });
export const formatPct = (n: number, digits = 1) => `%${(n * 100).toLocaleString(tr, { maximumFractionDigits: digits, minimumFractionDigits: digits })}`;

export function formatByKind(n: number, kind: 'tl' | 'count' | 'pct', compact = false) {
  return kind === 'tl' ? formatTl(n, compact) : kind === 'pct' ? formatPct(n) : formatCount(n);
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  if (m < 1) return `${Math.round(seconds)} sn`;
  const h = Math.floor(m / 60);
  return h ? `${h} sa ${m % 60} dk` : `${m} dk`;
}

export function timeAgo(ts: number): string {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'az önce';
  if (s < 3600) return `${Math.floor(s / 60)} dk önce`;
  if (s < 86400) return `${Math.floor(s / 3600)} sa önce`;
  return `${Math.floor(s / 86400)} gün önce`;
}
