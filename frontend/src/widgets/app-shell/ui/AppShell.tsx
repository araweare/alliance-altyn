import type { ReactNode } from 'react';

import { MobileMenu } from './MobileMenu';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

/** Каркас рабочего места: меню слева (на телефоне — выезжающее), шапка с фильтрами, раздел. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-ink text-white">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileMenu />
        <Topbar />
        <main className="flex-1 px-(--page-x) pt-(--page-top) pb-24">{children}</main>
      </div>
    </div>
  );
}
