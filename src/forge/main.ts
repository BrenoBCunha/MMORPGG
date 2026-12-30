import { start } from '../main.ts';
import { parseRegion } from './region.ts';

void start(async () => {
  const response = await fetch(import.meta.env.BASE_URL + 'regions/experimental.json');
  if (!response.ok) throw Error('Região experimental indisponível.');
  return parseRegion(await response.text());
});
