import {
  Activity,
  FileSearch,
  LayoutDashboard,
  Lightbulb,
  Newspaper,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

import { ROUTES } from '@/shared/config';

export type NavCounter = 'critical-events' | 'urgent-advice';

export interface NavItem {
  href: string;
  label: string;
  /** Подзаголовок в шапке раздела */
  description: string;
  icon: LucideIcon;
  counter?: NavCounter;
}

export const NAVIGATION: NavItem[] = [
  {
    href: ROUTES.overview,
    label: 'Обзор',
    description: 'Обстановка, что делать сегодня и что на неё повлияло',
    icon: LayoutDashboard,
  },
  {
    href: ROUTES.events,
    label: 'События',
    description: 'Все оценённые новости: сначала самые сильные по влиянию',
    icon: Newspaper,
    counter: 'critical-events',
  },
  {
    href: ROUTES.advice,
    label: 'Советы',
    description: 'Что система предлагает сделать и на каких событиях это основано',
    icon: Lightbulb,
    counter: 'urgent-advice',
  },
  {
    href: ROUTES.indicators,
    label: 'Показатели',
    description: 'Золото, курс, топливо, вода и погода на перевалах',
    icon: Activity,
  },
  {
    href: ROUTES.sources,
    label: 'Источники',
    description: 'Откуда берутся данные и как система их оценивает',
    icon: Workflow,
  },
  {
    href: ROUTES.check,
    label: 'Проверить новость',
    description: 'Вставьте текст новости и посмотрите, как система её оценит',
    icon: FileSearch,
  },
];

export function findNavItem(pathname: string) {
  return (
    NAVIGATION.find((item) =>
      item.href === '/' ? pathname === '/' : pathname.startsWith(item.href),
    ) ?? NAVIGATION[0]!
  );
}
