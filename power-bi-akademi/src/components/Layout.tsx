import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Logo } from './Logo';

export function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="min-h-screen">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/5 bg-navy-900/90 px-4 py-3 backdrop-blur lg:hidden">
        <button className="rounded-lg p-2 text-ink-300 hover:bg-white/5" onClick={() => setOpen(true)} aria-label="Menüyü aç">
          <Menu size={22} />
        </button>
        <Logo />
      </header>
      <main className="px-4 pb-20 pt-6 sm:px-6 lg:ml-72 lg:px-10 lg:pt-10">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
