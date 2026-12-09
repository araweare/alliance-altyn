/** Имитация сетевой задержки, чтобы моки вели себя как настоящий API (скелетоны, загрузка). */
export function mockResponse<T>(data: T, delayMs = 300): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(data)), delayMs));
}
