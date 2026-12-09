/** Сравнивает оценки правил с разметкой: касается ли новость компании, в какую сторону и куда бьёт. */
export function score(cases, assess) {
  const misses = [];
  let relevant = 0;
  let sign = 0;
  let category = 0;
  let signTotal = 0;
  let categoryTotal = 0;
  for (const item of cases) {
    const result = assess({ title: item.title, text: item.text ?? '' }, 0);
    const top = Math.max(...Object.values(result.risks));
    const topCategories = Object.keys(result.risks).filter((c) => top && result.risks[c] === top);
    const isRelevant = item.categories.length > 0;
    const errors = [];
    if (isRelevant === top > 0) relevant++;
    else errors.push(isRelevant ? 'пропустили' : 'ложная тревога');
    if (isRelevant) {
      categoryTotal++;
      if (item.categories.some((c) => topCategories.includes(c))) category++;
      else errors.push(`категория ${topCategories.join('+') || 'нет'}`);
      if (item.sign !== null) {
        signTotal++;
        if (Math.sign(result.impact) === item.sign) sign++;
        else errors.push(`влияние ${result.impact}`);
      }
    }
    if (errors.length) misses.push(`${errors.join(', ')}: ${item.title}`);
  }
  return {
    relevance: relevant / cases.length,
    sign: sign / signTotal,
    category: category / categoryTotal,
    misses,
  };
}
