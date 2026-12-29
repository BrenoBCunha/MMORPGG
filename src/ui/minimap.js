import { randomSequence } from '../world/forest.ts';
import plan from '../data/regions/village-plan.json' with { type: 'json' };
import { element } from './hud.ts';
export function attachMap(region, moveTo, lab) {
  document.body.classList.add(`bosque`);
  let game = element(`game`),
    title = game.querySelector(`.scene-title`);
  title.append(element(`coordinates`));
  let crest = document.createElement(`canvas`);
  ((crest.width = crest.height = 112), (crest.className = `crest`), title.prepend(crest));
  let emblem = crest.getContext(`2d`);
  (emblem.translate(56, 54),
    (emblem.strokeStyle = `#c7aa69`),
    (emblem.lineWidth = 2.5),
    emblem.beginPath(),
    emblem.arc(0, 0, 50, 0, 2 * Math.PI),
    emblem.stroke(),
    (emblem.fillStyle = `#e0c785`),
    emblem.fillRect(-2, -22, 4, 57));
  for (let height = -36; height <= -3; height += 11) {
    let radius = (height + 36) * 0.38 + 11;
    (emblem.beginPath(),
      emblem.moveTo(0, height),
      emblem.lineTo(radius, height + 22),
      emblem.lineTo(0, height + 16),
      emblem.lineTo(-radius, height + 22),
      emblem.fill());
  }
  let compass = document.createElement(`div`);
  ((compass.className = `cartography`),
    (compass.innerHTML = `<button class="compass" aria-label="Abrir mapa (M)" title="Mapa (M)"><canvas width="360" height="360"></canvas></button><kbd>M</kbd>`),
    game.append(compass));
  let openMap = compass.querySelector(`button`),
    mini = compass.querySelector(`canvas`).getContext(`2d`),
    dialog = document.createElement(`dialog`);
  ((dialog.className = `chart`),
    (dialog.innerHTML = `<header><strong>Pinávia</strong><button aria-label="Fechar mapa" title="Fechar (Esc)">×</button></header><canvas width="900" height="900"></canvas><p>Marque um destino para caminhar até lá.</p>`),
    game.append(dialog));
  let chart = dialog.querySelector(`canvas`).getContext(`2d`),
    background = document.createElement(`canvas`);
  background.width = background.height = 1280;
  let terrain = background.getContext(`2d`),
    random = randomSequence(98);
  (terrain.scale(10, 10), terrain.translate(64, 64));
  function paint() {
    random = randomSequence(98);
    ((terrain.fillStyle = `#a8a366`), terrain.fillRect(-64, -64, 128, 128));
    for (let t = 0; t < 128; t++)
      for (let n = 0; n < 128; n++)
        region.data.terrain[t][n] === `f` &&
          ((terrain.fillStyle = `#59643c`), terrain.fillRect(n - 64, t - 64, 1.05, 1.05));
    for (let e = 0; e < 35e3; e++)
      ((terrain.fillStyle = random() > 0.5 ? `#61522c15` : `#e9d6a11a`),
        terrain.fillRect(random() * 128 - 64, random() * 128 - 64, random() * 1.4, random() * 1.3));
    for (let t of lab.mapTrees())
      ((terrain.fillStyle = [`#334d30`, `#495831`, `#405635`][t.variant ?? 0]),
        terrain.beginPath(),
        terrain.arc(t.x, t.z, 1.25 + random() * 0.65, 0, 7),
        terrain.fill());
    terrain.lineJoin = terrain.lineCap = `round`;
    for (let e of plan.trails) {
      terrain.beginPath();
      for (let t of e) terrain.lineTo(t[0], t[1]);
      ((terrain.strokeStyle = `#80663e`),
        (terrain.lineWidth = 2.35),
        terrain.stroke(),
        (terrain.strokeStyle = `#d7b779`),
        (terrain.lineWidth = 1.86),
        terrain.stroke());
    }
    ((terrain.fillStyle = `#487b7c`),
      terrain.fillRect(28, -64, 3, 128),
      (terrain.fillStyle = `#d4a468`),
      terrain.fillRect(27, 7, 5, 6));
    for (let t of region.data.objects) {
      if (![`house`, `tower`, `well`, `prop`].includes(t.kind)) continue;
      let { x: e, z: n, width: r, depth: i } = t;
      ((terrain.fillStyle = `#492c1a`),
        terrain.fillRect(e - r / 2 - 0.4, n - i / 2 - 0.4, r + 0.8, i + 0.8),
        (terrain.fillStyle = `#bb6236`),
        terrain.fillRect(e - r / 2, n - i / 2, r, i),
        (terrain.fillStyle = `#e29d57`),
        terrain.fillRect(e - r / 2, n - i / 2, r, i / 2));
    }
  }
  paint();
  lab.refreshMap = paint;
  let position = region.spawn,
    target = null;
  function drawMap(ctx, expanded) {
    let center = expanded ? { x: 0, z: 0 } : position;
    (ctx.setTransform(1, 0, 0, 1, 0, 0),
      (ctx.fillStyle = `#25291d`),
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height),
      ctx.save());
    let half = ctx.canvas.width / 2;
    (ctx.translate(half, half), ctx.rotate(Math.PI / 4));
    let scale = expanded ? 4.74 : 6.8;
    if (
      (ctx.scale(scale, scale),
      ctx.translate(-center.x, -center.z),
      ctx.drawImage(background, -64, -64, 128, 128),
      target &&
        ((ctx.strokeStyle = `#fff3b1`),
        (ctx.lineWidth = 0.48),
        ctx.setLineDash([0.8, 0.8]),
        ctx.beginPath(),
        ctx.moveTo(position.x, position.z),
        ctx.lineTo(target.x, target.z),
        ctx.stroke(),
        ctx.setLineDash([]),
        (ctx.fillStyle = `#ffd477`),
        ctx.fillRect(target.x - 1, target.z - 1, 2, 2)),
      ctx.beginPath(),
      ctx.arc(position.x, position.z, expanded ? 2.1 : 1.56, 0, 7),
      (ctx.fillStyle = `#ffda77`),
      (ctx.strokeStyle = `#392512`),
      (ctx.lineWidth = 0.66),
      ctx.fill(),
      ctx.stroke(),
      ctx.restore(),
      expanded)
    )
      for (let [label, x, z] of [
        [`Bosque`, -42, -39],
        [`Oficina`, -17, -20],
        [`Feira`, 18, -5],
        [`Timberstone`, 14, 5],
        [`Torre de vigia`, 18, 32],
        [`Ponte`, 36, 7],
        [`Salvessina`, 54, 41],
        [`Praia das Redes`, 10, 57],
      ]) {
        ((ctx.font = `bold 23px Georgia`),
          (ctx.textAlign = `x`),
          (ctx.fillStyle = `#fff0c2`),
          (ctx.strokeStyle = `#302916`),
          (ctx.lineWidth = 5));
        let a = 450 + (x - z) * scale * Math.SQRT1_2,
          o = 450 + (x + z) * scale * Math.SQRT1_2;
        (ctx.strokeText(label, a, o), ctx.fillText(label, a, o));
      }
    else {
      for (let label = 0; label < 48; label++)
        (ctx.save(),
          ctx.translate(180, 180),
          ctx.rotate((Math.PI * 2 * label) / 48),
          (ctx.fillStyle = `#f5deb4`),
          ctx.fillRect(-1.5, -178, 3, label % 6 ? 7 : 14),
          ctx.restore());
      ((ctx.font = `bold 29px Georgia`),
        (ctx.fillStyle = `#fff1b8`),
        (ctx.strokeStyle = `#352f1b`),
        (ctx.lineWidth = 5),
        ctx.strokeText(`N`, 274, 94),
        ctx.fillText(`N`, 274, 94));
    }
  }
  function toggleMap() {
    dialog.open ? dialog.close() : (drawMap(chart, true), dialog.showModal());
  }
  ((openMap.onclick = toggleMap),
    (dialog.querySelector(`button`).onclick = toggleMap),
    (chart.canvas.onclick = (e) => {
      let n = chart.canvas.getBoundingClientRect(),
        r = ((e.clientX - n.left) * 900) / n.width - 450,
        i = ((e.clientY - n.top) * 900) / n.height - 450,
        a = ((i + r) * Math.SQRT1_2) / 4.74,
        o = ((i - r) * Math.SQRT1_2) / 4.74;
      Math.max(Math.abs(a), Math.abs(o)) > 64 || (dialog.close(), moveTo({ x: a, z: o }));
    }));
  let hideHud = document.createElement(`button`);
  ((hideHud.className = `hide-hud`),
    (hideHud.innerHTML = `<kbd>H</kbd> Ocultar interface`),
    (hideHud.onclick = () => game.classList.toggle(`clean`)),
    element(`controls`).querySelector(`.movement`).after(hideHud));
  let stats = document.createElement(`output`);
  ((stats.hidden = true), (stats.className = `stats panel`), game.append(stats));
  let frames = [],
    last = 0;
  function sample(e) {
    if (!stats.hidden) {
      if ((last && frames.push(e - last), (last = e), frames.length >= 30)) {
        let e = frames.reduce((e, t) => e + t, 0) / frames.length,
          t = frames.sort((e, t) => e - t)[Math.ceil(0.95 * frames.length) - 1],
          n = lab.renderer?.info.render;
        ((stats.textContent =
          Math.round(1e3 / e) +
          ` FPS  ·  P95 ` +
          t.toFixed(1) +
          ` ms  ·  ` +
          n?.calls +
          ` chamadas  ·  ` +
          n?.triangles +
          ` triângulos`),
          (frames.length = 0));
      }
      requestAnimationFrame(sample);
    }
  }
  return (
    window.addEventListener(`keydown`, (e) => {
      (!import.meta.env.DEV ||
        e.code !== `KeyP` ||
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        ((stats.hidden = !stats.hidden),
        stats.hidden ||
          ((stats.textContent = `Medindo…`), (last = 0), (frames.length = 0), requestAnimationFrame(sample))),
        e.ctrlKey ||
          e.altKey ||
          e.metaKey ||
          e.repeat ||
          (e.code === `KeyM` && toggleMap(),
          e.code === `KeyH` && !dialog.open && game.classList.toggle(`clean`)));
    }),
    (e, t) => {
      ((position = e), (target = t), drawMap(mini, false), dialog.open && drawMap(chart, true));
    }
  );
}
