'use client';

import { usePathname } from 'next/navigation';

import { useRestoreCompletedAdvice } from '@/features/complete-advice';
import { DepartmentSelect, useRestoreDepartment } from '@/features/select-department';
import { PeriodTabs } from '@/features/select-period';

import { findNavItem } from '../config/navigation';

/**
 * Шапка раздела: название и фильтры, общие для всего сайта.
 * На компьютере прилипает к верху; на телефоне прокручивается вместе со страницей,
 * чтобы не отнимать экран.
 */
export function Topbar() {
  const pathname = usePathname();
  const active = findNavItem(pathname);
  useRestoreDepartment();
  useRestoreCompletedAdvice();

  return (
    <header className="z-30 border-b border-white/10 bg-ink/90 backdrop-blur-md lg:sticky lg:top-0">
      <div className="flex flex-col gap-4 px-(--page-x) py-5 lg:min-h-20 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-8 lg:py-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-h2 text-white lg:text-h3">{active.label}</h1>
          <p className="text-body-sm text-gray-500 lg:truncate">{active.description}</p>
        </div>
        {active.filters.length ? (
          <div className="flex flex-wrap items-center gap-3">
            {active.filters.includes('department') ? (
              <DepartmentSelect className="w-full sm:w-72" />
            ) : null}
            {active.filters.includes('period') ? <PeriodTabs /> : null}
          </div>
        ) : null}
      </div>
    </header>
  );
}
