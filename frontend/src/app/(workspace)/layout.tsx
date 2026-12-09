import { AppShell } from '@/widgets/app-shell';
import { EventDrawer } from '@/widgets/event-drawer';

export default function WorkspaceLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <AppShell>{children}</AppShell>
      <EventDrawer />
    </>
  );
}
