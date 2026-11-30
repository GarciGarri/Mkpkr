// Islas, penínsulas y las tres alternativas de distribución.
const { open, check } = require('./harness.cjs');
module.exports = async () => {
  const h = await open();
  const room = (w, d, walls, kind) => h.page.evaluate(([w, d, walls, kind]) => { const s = blankState(); s.shape.w = w; s.shape.d = d; s.design.walls = walls; s.design.island = kind; s.openings = [{ id: 'p', type: 'puerta', wall: 2, x: 40, w: 82, h: 210, sill: 0 }]; S = null; activate(s); autoLayout(); renderAll();
    return { isl: S.islands.map(o => o.kind), onIsl: S.modules.filter(m => m.wall >= 100).length, bad: CHECKS.filter(c => c[0] === 'bad').map(c => c[1]), paso: CHECKS.find(c => /Paso alrededor/.test(c[1])), nofit: CHECKS.some(c => /No cabe una/.test(c[1])), ml: budget().lowML }; }, [w, d, walls, kind]);

  let r = await room(520, 470, [0, 1], 'isla');
  check('en una cocina amplia coloca la isla con muebles y sin problemas', r.isl.join() === 'isla' && r.onIsl >= 2 && r.bad.length === 0, JSON.stringify(r));
  check('comprueba el paso alrededor de la isla (≥ 90 cm)', r.paso && r.paso[0] === 'good', JSON.stringify(r.paso));
  const noIsl = await room(520, 470, [0, 1], 'none');
  check('la isla suma encimera al presupuesto', r.ml > noIsl.ml + 2, `${noIsl.ml} → ${r.ml}`);
  r = await room(520, 400, [0], 'peninsula');
  check('coloca la península unida a la pared, con rincón y sin problemas', r.isl.join() === 'peninsula' && r.bad.length === 0 && await h.page.evaluate(() => !!islAttach(G.isl[0]) && S.modules.some(m => m.type === 'rincon')), JSON.stringify(r));
  r = await room(380, 290, [0, 1], 'isla');
  check('en una cocina pequeña no fuerza la isla y lo avisa', r.isl.length === 0 && r.nofit && r.bad.length === 0, JSON.stringify(r));

  // 200 cocinas al azar con isla o península: nunca solapes ni invasión de puertas
  const rnd = await h.page.evaluate(() => { let bad = 0, placed = 0, first = '', seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 200; k++) { const s = blankState(); s.shape.w = 320 + Math.round(R() * 380); s.shape.d = 300 + Math.round(R() * 300); s.design.walls = [[0], [0, 1], [3, 0], [0, 1, 2]][Math.floor(R() * 4)]; s.design.island = R() < .5 ? 'isla' : 'peninsula';
      const dw = 2 + Math.floor(R() * 2); s.openings = [{ id: 'p', type: 'puerta', wall: dw, x: 20 + Math.round(R() * 150), w: 82, h: 210, sill: 0 }]; if (R() < .6) s.openings.push({ id: 'v', type: 'ventana', wall: 0, x: 60 + Math.round(R() * 100), w: 100, h: 120, sill: 100 });
      S = s; geom(); fixRefs(); autoLayout(); geom(); if (S.islands.length) placed++;
      const b = checks().filter(c => c[0] === 'bad' && /solapan|invade|se sale/.test(c[1])); if (b.length) { bad++; if (!first) first = JSON.stringify([s.shape.w, s.shape.d, s.design.walls, s.design.island, b[0][1]]); } }
    return { bad, placed, first }; });
  check('200 cocinas al azar con isla o península: sin solapes ni puertas invadidas', rnd.bad === 0 && rnd.placed > 30, JSON.stringify(rnd));

  // Interfaz: selector, arrastre de la isla, alzado, DXF y guardado
  await room(540, 470, [0, 1], 'none'); await h.go('diseno');
  await h.page.selectOption('#d-island', 'isla'); await h.page.waitForTimeout(200);
  check('el selector «Isla» la añade y muestra sus controles', await h.page.evaluate(() => S.islands.length === 1 && !$('#isl-row').hidden && !!document.querySelector('#design-svg [data-drag^="i:"]')));
  const before = await h.page.evaluate(() => ({ x: S.islands[0].x, y: S.islands[0].y }));
  await h.page.focus('#design-svg [data-drag^="i:"]'); await h.page.keyboard.press('Shift+ArrowRight'); await h.page.waitForTimeout(100);
  const after = await h.page.evaluate(() => ({ x: S.islands[0].x, y: S.islands[0].y, auto: S.islands[0].auto, n: S.modules.filter(m => m.wall >= 100).length }));
  check('las flechas mueven la isla y queda fijada a mano', after.x === before.x + 10 && after.auto === false && after.n >= 2, JSON.stringify({ before, after }));
  await h.page.click('#d-auto'); await h.page.waitForTimeout(150);
  check('«Recalcular» respeta la isla colocada a mano', await h.page.evaluate(x => S.islands[0].x === x, after.x));
  await h.page.click('#isl-rot'); await h.page.waitForTimeout(150);
  check('«Girar 90°» gira la isla', await h.page.evaluate(() => Math.abs(S.islands[0].ang % 180) === 90));
  await h.page.click('#btn-undo'); await h.page.waitForTimeout(150);
  await h.go('planos');
  check('los planos incluyen el alzado de la isla', await h.page.evaluate(() => [...document.querySelectorAll('#elevs svg')].some(s => /isla/i.test(s.getAttribute('aria-label'))) && /Isla/.test(dxf())));
  const round = await h.page.evaluate(() => { const s = sanitizeProject(JSON.parse(JSON.stringify(S))); return s.islands.length === 1 && s.design.island === 'isla' && s.modules.some(m => m.wall === 100); });
  check('la isla se guarda y se vuelve a abrir con el proyecto', round);
  await h.go('diseno'); await h.page.selectOption('#d-island', 'none'); await h.page.waitForTimeout(150);
  check('«Sin isla» la quita con sus muebles', await h.page.evaluate(() => !S.islands.length && !S.modules.some(m => m.wall >= 100)));

  // Alternativas
  await h.page.click('#d-alts'); await h.page.waitForSelector('#alts .alt', { timeout: 8000 });
  const alts = await h.page.evaluate(() => ALTS.map(a => ({ name: a.name, shape: a.shape, bad: a.bad, total: a.total, isl: a.isl })));
  check('propone tres alternativas con formas distintas y precio', alts.length === 3 && new Set(alts.map(a => a.name)).size === 3 && new Set(alts.map(a => a.shape)).size >= 2 && alts.every(a => a.total > 0), JSON.stringify(alts));
  check('una de las alternativas lleva isla o península si cabe', alts.some(a => a.isl), JSON.stringify(alts));
  const keep = await h.page.evaluate(() => S.modules.map(m => m.type + m.wall + m.x).join());
  check('ver alternativas no cambia el proyecto', await h.page.evaluate(k => S.modules.map(m => m.type + m.wall + m.x).join() === k, keep));
  await h.page.click('#alts [data-alt="1"]'); await h.page.waitForTimeout(200);
  check('«Usar esta» aplica la alternativa', await h.page.evaluate(k => S.modules.map(m => m.type + m.wall + m.x).join() !== k && $('#alts').hidden, keep));
  await h.page.click('#btn-undo'); await h.page.waitForTimeout(150);
  check('«Deshacer» recupera la distribución anterior', await h.page.evaluate(k => S.modules.map(m => m.type + m.wall + m.x).join() === k, keep));

  // Render con isla
  await h.page.selectOption('#d-island', 'isla'); await h.go('render');
  const png = await h.page.evaluate(async () => { const b = await three.png(900); return b ? b.size : 0; });
  check('el render con isla se genera', png > 20000, String(png));
  check('sin errores de consola', h.errs.length === 0, h.errs.slice(0, 3).join(' | '));
  await h.close();
};
