export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';
  return (
    <div className="flex items-center gap-3">
      <div className={`${box} grid place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 shadow-glow`}>
        <svg viewBox="0 0 24 24" className="h-1/2 w-1/2" aria-hidden>
          <rect x="3" y="12" width="4" height="9" rx="1" fill="#101D31" />
          <rect x="10" y="7" width="4" height="14" rx="1" fill="#101D31" />
          <rect x="17" y="3" width="4" height="18" rx="1" fill="#101D31" />
        </svg>
      </div>
      <div className="leading-tight">
        <div className="font-display text-[15px] font-bold tracking-wide text-ink-100">CAFeR ACADEMY</div>
        <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-gold-400">Power BI Akademi</div>
      </div>
    </div>
  );
}
