// Frozen K and λ. Change them only with `npm run calibrate`.
import { readFileSync } from 'node:fs';
import type { Params } from './core.ts';

export const PARAMS_FILE = new URL('../params.json', import.meta.url);
export const loadParams = (): Params => JSON.parse(readFileSync(PARAMS_FILE, 'utf8'));
