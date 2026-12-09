import { useEffect } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { DepartmentId } from '@/shared/api';

interface DepartmentState {
  /** null — вся компания */
  department: DepartmentId | null;
  setDepartment: (department: DepartmentId | null) => void;
}

/**
 * Подразделение, глазами которого смотрим на экран. Запоминается в браузере:
 * руководитель службы открывает сайт и сразу видит своё.
 */
export const useDepartmentStore = create<DepartmentState>()(
  persist(
    (set) => ({
      department: null,
      setDepartment: (department) => set({ department }),
    }),
    {
      name: 'aa-department',
      storage: createJSONStorage(() => localStorage),
      // Читаем из localStorage после гидрации, иначе сервер и клиент нарисуют разное
      skipHydration: true,
    },
  ),
);

export const useSelectedDepartment = () =>
  useDepartmentStore((state) => state.department ?? undefined);

/** Подтягивает сохранённый выбор после гидрации. Вызывать один раз в каркасе страницы. */
export function useRestoreDepartment() {
  useEffect(() => {
    void useDepartmentStore.persist.rehydrate();
  }, []);
}
