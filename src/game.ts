import { start } from './main.ts';

const key = new URLSearchParams(location.search).get('forgeTest');
void start(key && window.parent !== window ? async () => {
  const { parseRegion } = await import('./forge/region.ts');
  const json=(window.frameElement as (Element & {forgeMap?:string}) | null)?.forgeMap;
  if (!json) throw Error('Teste expirado. Volte ao editor e abra o mapa novamente.');
  const {register}=await import('./forge/models.ts');
  for(const model of (window.frameElement as Element & {forgeModels?:import('./forge/models.ts').CustomModel[]}).forgeModels??[]) register(structuredClone(model));
  const map=parseRegion(json);
  const {verifyTextures}=await import('./forge/custom.ts');
  await verifyTextures(map.source.custom);
  return map;
} : undefined);
