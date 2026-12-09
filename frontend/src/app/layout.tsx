import type { Metadata, Viewport } from 'next';

import { BRAND_COLORS } from '@/shared/config';

import { AppProviders } from './_providers';
import { fontVariables } from './_styles/fonts';
import './_styles/globals.css';

export const metadata: Metadata = {
  title: { default: 'Индекс влияния · Альянс Алтын', template: '%s · Индекс влияния' },
  description:
    'Единый индекс влияния внешней среды на «Альянс Алтын»: события Кыргызстана и мира, оценка рисков, советы и дайджест для руководства.',
};

export const viewport: Viewport = {
  themeColor: BRAND_COLORS.ink,
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ru" className={`${fontVariables} h-full`}>
      <body className="min-h-full">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
