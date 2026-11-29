"use client";

import { Table2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * Tek serili sütun grafik (SVG).
 * - Sütun ≤ 24px, üst uç 4px yuvarlak, taban düz; 1px sade kılavuz çizgileri.
 * - Her sütun kendi üzerine gelme/odak hedefi; ipucunda önce değer, sonra etiket.
 * - "Tablo" düğmesi aynı veriyi tablo olarak gösterir (renk ve ipucuna bağımlı kalmaz).
 * Renk: lacivert yüzeyde doğrulanmış mavi (#338ced). Metinler seri renginde değil, metin tonlarında.
 */
export interface BarDatum {
  key: string;
  label: string; // eksen etiketi (kısa)
  value: number;
  detail?: string; // ipucunda ek satır
}

const SERIES = "#338ced";
const SERIES_HOVER = "#6aabf1";
const GRID = "rgba(255,255,255,0.07)";
const TEXT_2 = "#94a3b8";
const TEXT_1 = "#f1f5f9";

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

export function BarChart({
  data,
  format,
  height = 200,
  ariaLabel,
  labelEvery = 1,
  integer = false,
}: {
  data: BarDatum[];
  format: (v: number) => string;
  height?: number;
  ariaLabel: string;
  labelEvery?: number;
  /** Değerler sayım ise eksen tam sayı adımlarla çizilir */
  integer?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  // tablo ↔ grafik geçişinde kap yeniden oluşur; ölçümü yeniden bağla
  useLayoutEffect(() => {
    if (wrap.current) setWidth(wrap.current.clientWidth);
  }, [table]);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [table]);

  const pad = { top: 12, right: 8, bottom: 26, left: 44 };
  const innerW = Math.max(10, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const peak = Math.max(0, ...data.map((d) => d.value));
  // sayımlarda eksen adımları tam sayı olsun (0,1,2,3,4 / 0,2,4,6,8 ...)
  const max = integer ? Math.max(4, Math.ceil(peak / 4) * 4) : niceMax(peak);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const band = innerW / Math.max(1, data.length);
  const barW = Math.min(24, band * 0.6);
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;
  const allZero = data.every((d) => d.value === 0);

  const barPath = (x: number, top: number, w: number) => {
    const h = pad.top + innerH - top;
    if (h <= 0) return "";
    const r = Math.min(4, h, w / 2);
    const base = pad.top + innerH;
    return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${base} Z`;
  };

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button
          onClick={() => setTable((t) => !t)}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 ring-1 ring-white/10 hover:text-white"
          aria-pressed={table}
        >
          <Table2 className="h-3 w-3" /> {table ? "Grafik" : "Tablo"}
        </button>
      </div>
      {table ? (
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-left text-xs">
            <tbody>
              {data.map((d) => (
                <tr key={d.key} className="border-b border-white/5">
                  <td className="py-1.5 text-slate-400">{d.key}</td>
                  <td className="py-1.5 text-right tabular-nums text-slate-100">{format(d.value)}</td>
                  {d.detail !== undefined && <td className="py-1.5 pl-3 text-slate-500">{d.detail}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={wrap} className="relative" onPointerLeave={() => setHover(null)}>
          <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
                <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill={TEXT_2}>
                  {format(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = pad.left + band * i + band / 2;
              const x = cx - barW / 2;
              return (
                <g key={d.key}>
                  <path d={barPath(x, y(d.value), barW)} fill={hover === i ? SERIES_HOVER : SERIES} />
                  {/* isabet alanı sütundan geniş: bandın tamamı */}
                  <rect
                    x={pad.left + band * i}
                    y={pad.top}
                    width={band}
                    height={innerH}
                    fill="transparent"
                    tabIndex={0}
                    aria-label={`${d.key}: ${format(d.value)}${d.detail ? `, ${d.detail}` : ""}`}
                    onPointerMove={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    style={{ outline: "none", cursor: "default" }}
                  />
                  {/* etiketler sondan sayılır: en güncel gün her zaman etiketli */}
                  {(data.length - 1 - i) % labelEvery === 0 && (
                    <text x={cx} y={height - 8} textAnchor="middle" fontSize={10} fill={TEXT_2}>
                      {d.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {allZero && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-xs text-slate-500">Bu dönemde veri yok</div>
          )}
          {hover !== null && data[hover] && (
            <div
              className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-white/10 bg-navy-950/95 px-2.5 py-1.5 text-xs shadow-lg"
              style={{
                left: Math.min(Math.max(pad.left + band * hover + band / 2, 70), width - 70),
                top: Math.max(0, y(data[hover].value) - 52),
              }}
            >
              <div className="font-semibold tabular-nums" style={{ color: TEXT_1 }}>{format(data[hover].value)}</div>
              <div className="text-slate-400">{data[hover].key}</div>
              {data[hover].detail && <div className="text-slate-500">{data[hover].detail}</div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
