import type { Level } from '../types';

const STYLE: Record<Level, string> = {
  Başlangıç: 'bg-ok-500/10 text-ok-400',
  Orta: 'bg-sky-400/10 text-sky-400',
  İleri: 'bg-gold-400/10 text-gold-400',
};

export function LevelBadge({ level }: { level: Level }) {
  return <span className={`chip ${STYLE[level]}`}>{level}</span>;
}
