// Copia de seguridad de todos los proyectos y restauración.
const { open, check } = require('./harness.cjs');
const fs = require('fs'), os = require('os'), path = require('path');
module.exports = async () => {
  const h = await open();
  await h.page.evaluate(async () => { localStorage.clear(); S = null; const a = exampleState(); a.example = false; a.project.name = 'Cocina Uno'; a.client.name = 'Ana'; activate(a);
    const b = blankState(); b.project.name = 'Cocina Dos'; activate(b); store.set(K_EMP, { name: 'Mi empresa' }); localStorage.setItem('mkpkr-cocinas-num-2026', '7');
    const c = document.createElement('canvas'); c.width = c.height = 40; const blob = await new Promise(r => c.toBlob(r, 'image/jpeg'));
    const db = await media.open(); await new Promise(res => { const tx = db.transaction('fotos', 'readwrite'); tx.objectStore('fotos').put([{ id: 'f1', label: 'pared A', blob, sel: true, meas: [], ref: null }], S.id); tx.oncomplete = res; });
    renderAll(); });
  await h.go('proyectos');
  check('avisa de que no hay copia hecha', /ninguna copia/.test(await h.page.textContent('#backup-note')));
  await h.page.click('#bk-save'); await h.page.waitForTimeout(600);
  const saved = await h.page.evaluate(() => Object.keys(window.__saved).find(k => /^mkpkr-cocinas-copia-\d{4}-\d\d-\d\d\.zip$/.test(k)));
  check('guarda un .zip con la fecha', !!saved);
  check('anota la fecha de la última copia', /Última copia.*hoy/.test(await h.page.textContent('#backup-note')));
  const file = path.join(os.tmpdir(), 'mkpkr-copia-' + Date.now() + '.zip');
  fs.writeFileSync(file, Buffer.from(await h.page.evaluate(k => window.__saved[k], saved), 'base64'));

  // Navegador vacío: se restaura todo
  await h.page.evaluate(async () => { localStorage.clear(); const db = await media.open(); await new Promise(res => { const tx = db.transaction('fotos', 'readwrite'); tx.objectStore('fotos').clear(); tx.oncomplete = res; }); S = null; activate(blankState()); S.project.name = 'Otro'; saveNow(); renderAll(); });
  await h.page.setInputFiles('#f-backup', file); await h.page.waitForTimeout(700);
  const r = await h.page.evaluate(async () => { const idx = listProjects(); const two = idx.find(p => p.name === 'Cocina Dos'); return { names: idx.map(p => p.name).sort(), client: loadProject(idx.find(p => p.name === 'Cocina Uno').id).client.name, emp: company().name, num: localStorage.getItem('mkpkr-cocinas-num-2026'), fotos: (await fotoRows(two.id)).map(f => f.label + ':' + (f.blob instanceof Blob && f.blob.size > 0)) }; });
  check('restaura los proyectos sin tocar el que había', r.names.join() === 'Cocina Dos,Cocina Uno,Otro' && r.client === 'Ana', JSON.stringify(r));
  check('restaura las fotos, la empresa y la numeración', r.fotos.join() === 'pared A:true' && r.emp === 'Mi empresa' && r.num === '7', JSON.stringify(r));

  // Con proyectos que ya existen: pregunta y respeta la elección
  await h.page.evaluate(() => { const id = listProjects().find(p => p.name === 'Cocina Uno').id; const s = loadProject(id); s.project.name = 'Cocina Uno cambiada'; store.set(K_PROJ(id), s); store.set(K_INDEX, listProjects().map(p => p.id === id ? { ...p, name: s.project.name } : p)); });
  await h.page.setInputFiles('#f-backup', file); await h.answer('Conservar los míos y añadir el resto');
  check('«Conservar los míos» no pisa los cambios', await h.page.evaluate(() => listProjects().some(p => p.name === 'Cocina Uno cambiada')));
  await h.page.setInputFiles('#f-backup', file); await h.answer('Sustituirlos por los de la copia'); await h.page.waitForTimeout(300);
  check('«Sustituirlos» recupera la versión de la copia', await h.page.evaluate(() => { const n = listProjects().map(p => p.name); return n.includes('Cocina Uno') && !n.includes('Cocina Uno cambiada') && n.length === 3; }));

  // Archivo que no es una copia
  const badf = path.join(os.tmpdir(), 'mkpkr-mala-' + Date.now() + '.zip'); fs.writeFileSync(badf, 'esto no es un zip');
  await h.page.setInputFiles('#f-backup', badf); await h.answer('Entendido');
  check('un archivo que no es copia se rechaza sin cambiar nada', await h.page.evaluate(() => listProjects().length === 3));
  check('sin errores de consola', h.errs.length === 0, h.errs.slice(0, 3).join(' | '));
  await h.close(); fs.unlinkSync(file); fs.unlinkSync(badf);
};
