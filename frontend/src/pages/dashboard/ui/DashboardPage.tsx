import { Logo } from '@/shared/ui';
import { GoldIngot } from '@/widgets/gold-ingot';

/**
 * Главный экран руководителя. Пока это проверочный экран каркаса:
 * шрифты, фирменные токены и 3D-сцена. Индекс, график и ленту собираем дальше.
 */
export function DashboardPage() {
  return (
    <main className="min-h-screen bg-ink text-white">
      <header className="flex items-center justify-between border-b border-white/10 px-10 py-6">
        <Logo variant="color-white" height={36} />
        <span className="text-label text-orange">Дайджест для руководства</span>
      </header>

      <section className="grid grid-cols-1 gap-10 px-10 py-16 lg:grid-cols-2">
        <div className="flex flex-col justify-center gap-6">
          <span className="text-label text-orange">Индекс влияния внешней среды</span>
          <h1 className="text-hero">Каркас фронта готов</h1>
          <p className="max-w-md text-subtitle text-gray-500">
            Next.js, FSD, фирменные токены и 3D-сцена подключены. Дальше: моки событий, индекс,
            график и лента.
          </p>
          <div className="flex items-baseline gap-3">
            <span className="font-number text-number-1 text-avariya">−1,8</span>
            <span className="text-caption text-gray-500">демо-значение</span>
          </div>
        </div>

        <div className="h-[420px]">
          <GoldIngot />
        </div>
      </section>
    </main>
  );
}
