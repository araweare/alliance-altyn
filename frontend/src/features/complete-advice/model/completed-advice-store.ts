import { useEffect } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface CompletedAdviceState {
  /** id сделанных советов, в том порядке, в каком их отмечали */
  completed: string[];
  toggle: (id: string) => void;
}

/** Какие советы руководитель отметил сделанными. Хранится только в его браузере. */
const useCompletedAdviceStore = create<CompletedAdviceState>()(
  persist(
    (set) => ({
      completed: [],
      toggle: (id) =>
        set(({ completed }) => ({
          completed: completed.includes(id)
            ? completed.filter((other) => other !== id)
            : [...completed, id],
        })),
    }),
    {
      name: 'aa-completed-advice',
      storage: createJSONStorage(() => localStorage),
      // Читаем из localStorage после гидрации, иначе сервер и клиент нарисуют разное
      skipHydration: true,
    },
  ),
);

export const useCompletedAdvice = () => useCompletedAdviceStore((state) => state.completed);
export const useToggleAdvice = () => useCompletedAdviceStore((state) => state.toggle);

/** Подтягивает сохранённые отметки после гидрации. Вызывать один раз в каркасе страницы. */
export function useRestoreCompletedAdvice() {
  useEffect(() => {
    void useCompletedAdviceStore.persist.rehydrate();
  }, []);
}
