import Link from 'next/link';

import { Logo } from '@/shared/ui';

import { DataStatus } from './DataStatus';
import { NavList } from './NavList';

/** Левое меню на компьютере: разделы и состояние данных. */
export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 flex-none flex-col border-r border-white/10 bg-ink lg:flex">
      <Link
        href="/"
        className="flex h-20 flex-none items-center px-6 focus-visible:outline-2 focus-visible:outline-orange"
      >
        <Logo variant="color-white" height={36} />
      </Link>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <NavList />
      </div>
      <DataStatus className="border-t border-white/10 px-6 py-5" />
    </aside>
  );
}
