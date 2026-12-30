import { start } from './main.ts';

const key = new URLSearchParams(location.search).get('forgeTest');
void start(key && window.parent !== window ? async () => {
  const { parseRegion } = await import('./forge/region.ts');
  const json = sessionStorage.getItem('forge:' + key);
  if (!json) throw Error('Teste expirado. Volte ao editor e abra o mapa novamente.');
  return parseRegion(json);
} : undefined);
