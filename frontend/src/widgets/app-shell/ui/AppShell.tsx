import type { ReactNode } from 'react';

import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

/** Каркас рабочего места: меню слева, шапка с фильтрами, содержимое раздела. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-ink text-white">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 px-(--page-x) pt-(--page-top) pb-24">{children}</main>
      </div>
    </div>
  );
}
