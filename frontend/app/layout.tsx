import type { Metadata, Viewport } from 'next';

import { AppProviders, fontVariables } from '@/app';
import '@/app/styles/globals.css';

export const metadata: Metadata = {
  title: 'Индекс влияния · Альянс Алтын',
  description:
    'Единый индекс влияния внешней среды на «Альянс Алтын»: события Кыргызстана и мира, оценка рисков, дайджест для руководства.',
};

export const viewport: Viewport = {
  themeColor: '#121212',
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
