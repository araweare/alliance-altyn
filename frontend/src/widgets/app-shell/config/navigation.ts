import {
  Activity,
  FileSearch,
  LayoutDashboard,
  Lightbulb,
  Newspaper,
  Presentation,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

import { ROUTES } from '@/shared/config';

export type NavCounter = 'critical-events' | 'urgent-advice';

/** Какие общие фильтры влияют на раздел. Показываем только их, чтобы не было переключателей «вхолостую». */
export type NavFilter = 'department' | 'period';

export interface NavItem {
  href: string;
  label: string;
  /** Подзаголовок в шапке раздела */
  description: string;
  icon: LucideIcon;
  counter?: NavCounter;
  /** Вспомогательный раздел: стоит внизу меню, отдельно от главных */
  secondary?: boolean;
  filters: NavFilter[];
}

export const NAVIGATION: NavItem[] = [
  {
    href: ROUTES.overview,
    label: 'Обзор',
    description: 'Обстановка, что делать сегодня и что на неё повлияло',
    icon: LayoutDashboard,
    filters: ['department', 'period'],
  },
  {
    href: ROUTES.check,
    label: 'Проверить новость',
    description: 'Текст, ссылка или файл на входе, влияние на компанию на выходе',
    icon: FileSearch,
    filters: [],
  },
  {
    href: ROUTES.events,
    label: 'События',
    description: 'Журнал новостей по дням: что случилось и что это значит для рудника',
    icon: Newspaper,
    counter: 'critical-events',
    filters: ['department', 'period'],
  },
  {
    href: ROUTES.advice,
    label: 'Советы',
    description: 'Что система предлагает сделать и на каких событиях это основано',
    icon: Lightbulb,
    counter: 'urgent-advice',
    secondary: true,
    filters: ['department'],
  },
  {
    href: ROUTES.indicators,
    label: 'Показатели',
    description: 'Золото, курс, дизель и свежий снег на перевалах',
    icon: Activity,
    secondary: true,
    filters: ['department'],
  },
  {
    href: ROUTES.sources,
    label: 'Источники',
    description: 'Откуда берутся данные и как система их оценивает',
    icon: Workflow,
    secondary: true,
    filters: [],
  },
  {
    href: ROUTES.presentation,
    label: 'Презентация',
    description: 'Слайды защиты: показ на весь экран, листать стрелками или кликером',
    icon: Presentation,
    secondary: true,
    filters: [],
  },
];

export function findNavItem(pathname: string) {
  return (
    NAVIGATION.find((item) =>
      item.href === '/' ? pathname === '/' : pathname.startsWith(item.href),
    ) ?? NAVIGATION[0]!
  );
}
