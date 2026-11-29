import { NavLink } from 'react-router-dom';
import { BarChart2, BookOpen, ClipboardCheck, FlaskConical, Home, Map, Trophy, X } from 'lucide-react';
import { useProgress } from '../hooks/useProgress';
import { formatPct } from '../lib/format';
import { Logo } from './Logo';

export const NAV_ITEMS = [
  { to: '/', label: 'Ana Sayfa', icon: Home, end: true },
  { to: '/yolculuk', label: 'Öğrenme Yolculuğu', icon: Map },
  { to: '/dersler', label: 'Dersler', icon: BookOpen },
  { to: '/laboratuvar', label: 'Görsel Laboratuvar', icon: FlaskConical },
  { to: '/testler', label: 'Bilgi Testleri', icon: ClipboardCheck },
  { to: '/final', label: 'Final Projesi', icon: Trophy },
  { to: '/ilerleme', label: 'İlerlemem', icon: BarChart2 },
];

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { overallPct } = useProgress();
  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-black/50 backdrop-blur-sm transition-opacity lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-white/5 bg-navy-950 px-4 py-6 transition-transform duration-300 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Ana menü"
      >
        <div className="flex items-center justify-between px-2">
          <Logo />
          <button className="rounded-lg p-2 text-ink-400 hover:bg-white/5 lg:hidden" onClick={onClose} aria-label="Menüyü kapat">
            <X size={20} />
          </button>
        </div>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-gold-400/10 text-gold-400' : 'text-ink-300 hover:bg-white/5 hover:text-ink-100'
                }`
              }
            >
              <Icon size={18} strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs text-ink-400">
            <span>Genel ilerleme</span>
            <span className="font-semibold text-ink-100 tabular-nums">{formatPct(overallPct, 0)}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-navy-700">
            <div className="h-full rounded-full bg-gold-400 transition-all duration-700" style={{ width: `${overallPct * 100}%` }} />
          </div>
        </div>
      </aside>
    </>
  );
}
