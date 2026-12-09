import { create } from 'zustand';

interface OpenEventState {
  eventId: string | null;
  openEvent: (eventId: string) => void;
  closeEvent: () => void;
}

/** Какое событие открыто в боковой панели. Открыть можно из любого раздела. */
export const useOpenEventStore = create<OpenEventState>()((set) => ({
  eventId: null,
  openEvent: (eventId) => set({ eventId }),
  closeEvent: () => set({ eventId: null }),
}));

export const useOpenEvent = () => useOpenEventStore((state) => state.openEvent);
