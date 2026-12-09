'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { DepartmentSelect } from '@/features/select-department';
import { PeriodTabs } from '@/features/select-period';
import { cn } from '@/shared/lib';
import { Logo } from '@/shared/ui';

import { findNavItem, NAVIGATION } from '../config/navigation';

/** Шапка раздела: название и фильтры, общие для всего сайта. */
export function Topbar() {
  const pathname = usePathname();
  const active = findNavItem(pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-ink/90 backdrop-blur-md">
      <div className="flex min-h-20 flex-wrap items-center gap-x-8 gap-y-4 px-(--page-x) py-4">
        <Link href="/" className="lg:hidden">
          <Logo variant="color-white" height={32} />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-h3 text-white">{active.label}</h1>
          <p className="truncate text-body-sm text-gray-500">{active.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <DepartmentSelect className="w-72" />
          <PeriodTabs />
        </div>
      </div>

      <nav aria-label="Разделы" className="flex gap-1 overflow-x-auto px-(--page-x) pb-3 lg:hidden">
        {NAVIGATION.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item === active ? 'page' : undefined}
            className={cn(
              'rounded-md px-3 py-2 text-body-sm whitespace-nowrap',
              item === active ? 'bg-white text-ink' : 'text-gray-400 hover:text-white',
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
