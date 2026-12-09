'use client';

import { Building2 } from 'lucide-react';
import { useEffect } from 'react';

import { DEPARTMENTS } from '@/entities/department';
import type { DepartmentId } from '@/shared/api';
import { Select, type SelectOption } from '@/shared/ui';

import { useDepartmentStore } from '../model/department-store';

const ALL = 'all';

const OPTIONS: SelectOption<DepartmentId | typeof ALL>[] = [
  { value: ALL, label: 'Вся компания' },
  ...DEPARTMENTS.map((d) => ({ value: d.id, label: d.name })),
];

export function DepartmentSelect({ className }: { className?: string }) {
  const department = useDepartmentStore((state) => state.department);
  const setDepartment = useDepartmentStore((state) => state.setDepartment);

  useEffect(() => {
    void useDepartmentStore.persist.rehydrate();
  }, []);

  return (
    <Select
      label="Подразделение"
      icon={<Building2 className="size-4" />}
      options={OPTIONS}
      value={department ?? ALL}
      onChange={(value) => setDepartment(value === ALL ? null : value)}
      className={className}
      align="right"
    />
  );
}
