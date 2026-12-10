import { RESPONSE_SCHEMA, SYSTEM_PROMPT } from './prompt';

/**
 * Ошибка вызова Gemini: quota — закончился лимит ключа, key — ключ не принят, missing — нет такой
 * модели, failed — не ответила или ответила не по схеме
 */
type GeminiErrorKind = 'quota' | 'key' | 'missing' | 'failed';

export class GeminiError extends Error {
  readonly kind: GeminiErrorKind;

  constructor(kind: GeminiErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
}

const DEFAULT_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const TIMEOUT_MS = 12_000;

/** Один запрос к Gemini: новость на вход, JSON по схеме на выход (ещё не проверенный). */
export async function callGemini(model: string, apiKey: string, userText: string) {
  const base = process.env.GEMINI_API_BASE ?? DEFAULT_BASE;
  let response: Response;
  try {
    response = await fetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      // Ключ в заголовке, а не в адресе: адреса попадают в логи
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userText }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch (error) {
    // У «fetch failed» настоящая причина лежит в cause: нет сети, неверный адрес, прокси
    const cause = error instanceof Error && error.cause ? ` (${String(error.cause)})` : '';
    throw new GeminiError('failed', `Gemini не ответил: ${String(error)}${cause}`);
  }

  if (response.status === 429) throw new GeminiError('quota', 'Лимит Gemini исчерпан');
  if (response.status === 404) throw new GeminiError('missing', `Модели ${model} нет`);
  if (response.status === 401 || response.status === 403) {
    throw new GeminiError('key', `Ключ не принят (${response.status})`);
  }
  if (!response.ok) {
    // Неверный ключ приходит и как обычная ошибка запроса 400, отличаем по коду причины
    const isKey = (await response.text().catch(() => '')).includes('API_KEY_INVALID');
    throw new GeminiError(isKey ? 'key' : 'failed', `Gemini ответил ${response.status}`);
  }

  const data = (await response.json()) as GeminiResponse;
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? '')
    .join('');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new GeminiError('failed', 'Gemini вернул не JSON');
  }
}
