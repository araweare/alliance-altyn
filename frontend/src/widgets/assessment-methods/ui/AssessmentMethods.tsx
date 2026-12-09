import { CrossCell, CrossGrid, SectionTitle } from '@/shared/ui';

const METHODS = [
  {
    title: 'Правила',
    text: 'Словари и шаблоны: «сель», «перевал Өтмөк», «цена на дизель». Отсеивают новости, которые не касаются компании, и дают первую оценку. Работают всегда, даже без интернета.',
  },
  {
    title: 'Классификатор',
    text: 'Модель, обученная на размеченных новостях. Определяет тональность и категории риска, когда правил мало. Быстрая и дешёвая, запускается на каждой новости.',
  },
  {
    title: 'LLM',
    text: 'Читает текст целиком, ставит влияние −5…+5, пишет объяснение и предлагает действия. Если модель недоступна, система продолжает работать на правилах и классификаторе.',
  },
] as const;

/** Как система оценивает новости и считает индекс. Для руководителя и для проверки жюри. */
export function AssessmentMethods() {
  return (
    <section aria-labelledby="methods-title" className="flex flex-col gap-(--gutter)">
      <SectionTitle onDark>
        <span id="methods-title">Как мы оцениваем</span>
      </SectionTitle>
      <CrossGrid tone="dark" minHeight="14rem">
        {METHODS.map((method) => (
          <CrossCell key={method.title} span={2}>
            <h3 className="text-h4 text-white">{method.title}</h3>
            <p className="mt-4 text-body text-gray-400">{method.text}</p>
          </CrossCell>
        ))}
        <CrossCell span={6}>
          <h3 className="text-h4 text-white">Как считается индекс</h3>
          <div className="mt-4 grid gap-8 text-body text-gray-400 md:grid-cols-3">
            <p>
              Каждое событие даёт вклад: влияние −5…+5 умножаем на уверенность оценки и на вес
              масштаба. Местные события, у рудника и в Таласской области, весят больше мировых.
            </p>
            <p>
              Вклад затухает со временем: через полтора дня событие весит вдвое меньше. Поэтому
              индекс быстро реагирует на новое и сам возвращается к нулю, когда угроза проходит.
            </p>
            <p>
              К событиям добавляем внешние показатели: золото, курс, дизель, вода в Токтогуле,
              погода на перевале. Итог ограничен шкалой −5…+5, сумма вкладов на обзоре равна
              значению индекса.
            </p>
          </div>
        </CrossCell>
      </CrossGrid>
    </section>
  );
}
