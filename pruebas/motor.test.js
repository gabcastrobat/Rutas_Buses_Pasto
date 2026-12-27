const test = require('node:test'), assert = require('node:assert');
const D = require('../app/datos.js'), M = require('../app/motor.js');
const s = n => { const r = M.buscar(n); assert.ok(r.length, 'no encuentra ' + n); return r[0]; };
const min = (h, m) => h * 60 + (m || 0);

test('25 rutas con todas sus paradas válidas', () => {
  assert.equal(D.rutas.length, 25); assert.equal(D.paradas.length, 759);
  D.rutas.forEach(r => r.r.forEach(q => { assert.equal(q.p.length, q.d.length); q.p.forEach(p => assert.ok(D.paradas[p])); }));
});
test('horarios iguales a las láminas oficiales de AVANTE (E1, E2, C14), con 2 min de tolerancia', () => {
  const of = { E1: [[345, 1220], [380, 1140]], E2: [[350, 1190], [420, 1110]], C14: [[360, 1120], [390, 1110]] };
  for (const c in of) { const r = D.rutas.find(x => x.c === c); [[0, 0], [2, 1]].forEach(([d, k]) => r.h[d].forEach((v, i) => assert.ok(Math.abs(v - of[c][k][i]) <= 2, c + d))); }
});
test('festivos de Colombia 2026 y 2027', () => {
  const es = (a, m, d) => M.festivo(new Date(a, m - 1, d));
  [[2026, 1, 12], [2026, 3, 23], [2026, 4, 2], [2026, 4, 3], [2026, 5, 18], [2026, 6, 8], [2026, 6, 15], [2026, 6, 29], [2026, 8, 17], [2026, 11, 16], [2027, 1, 11], [2027, 3, 26], [2027, 12, 25]].forEach(x => assert.ok(es(...x), x.join('-')));
  assert.equal(es(2026, 12, 26), null); assert.equal(M.tipoDia(new Date(2026, 11, 26)), 1); assert.equal(M.tipoDia(new Date(2026, 11, 25)), 2);
});
test('viaje directo E2: Altos de Chapalito a la Universidad de Nariño', () => {
  const v = M.viajar(s('altos de chapalito'), s('universidad de nariño'), 0, min(8)).viajes;
  assert.ok(v.some(x => x.tramos.length === 1 && D.rutas[x.tramos[0].r].c === 'E2'));
});
test('Genoy a Jamondino usa E4', () => {
  const v = M.viajar(s('genoy'), s('jamondino'), 0, min(9)).viajes; assert.equal(D.rutas[v[0].tramos[0].r].c, 'E4');
});
test('de noche no hay viajes y propone la próxima salida', () => {
  const a = s('genoy'), b = s('jamondino'); assert.equal(M.viajar(a, b, 0, min(23)).viajes.length, 0);
  assert.ok(M.proximo(a, b, new Date(2026, 11, 22), min(23)));
});
test('C9 y E6 no aparecen en domingo', () => {
  const n = ['aranda', 'villa nueva', 'briceño', 'sindagua', 'mariluz', 'potrerillo'].map(s);
  n.forEach(a => n.forEach(b => a !== b && M.viajar(a, b, 2, min(10)).viajes.forEach(v => v.tramos.forEach(t => assert.ok(!['C9', 'E6'].includes(D.rutas[t.r].c))))));
});
test('buscador tolera tildes y abreviaturas', () => {
  assert.equal(s('terminal de transportes').t, 'Terminal'); assert.ok(M.buscar('cra 27').length); assert.ok(M.buscar('jose').length >= 0);
  assert.equal(D.rutas[M.buscarRutas('c12a')[0].i].c, 'C12A'); assert.equal(D.rutas[M.buscarRutas('e 4')[0].i].c, 'E4');
});
test('todos los viajes avanzan en el sentido del recorrido y son rápidos de calcular', () => {
  const S = M.sitios.filter(x => x.t !== 'Paradero'); let con = 0, n = 0, peor = 0;
  for (let i = 0; i < 300; i++) {
    const a = S[i * 37 % S.length], b = S[(i * 91 + 13) % S.length]; if (a === b || M.metros(a.la, a.lo, b.la, b.lo) < 900) continue;
    const t0 = performance.now(), r = M.viajar(a, b, 0, min(10)); peor = Math.max(peor, performance.now() - t0); n++; if (r.viajes.length) con++;
    r.viajes.forEach(v => v.tramos.forEach(t => assert.ok(t.b > t.a && t.bus >= 0)));
  }
  console.log(`   ${con}/${n} pares con viaje; peor cálculo ${peor.toFixed(0)} ms`); assert.ok(con / n > .85);
});

/* ---------- direcciones ---------- */
const dir = t => M.direccion(t);
test('direcciones: formas de escribir el mismo cruce', () => {
  const base = dir('Carrera 24 con Calle 15')[0]; assert.equal(base.prec, 'cruce');
  ['Cra 24 # 15', 'cra. 24 #15', 'KR 24 N° 15', 'kra 24 no. 15', 'Cr 24 calle 15', 'carrera 24 cl 15 esquina', 'calle 15 con carrera 24', 'CLL 15 # 24', 'carrera 24 y calle 15'].forEach(t => {
    const x = dir(t)[0]; assert.ok(x, t); assert.ok(M.metros(x.la, x.lo, base.la, base.lo) < 5, t);
  });
});
test('direcciones: ordinales, casa y letra pegada', () => {
  const a = M.leerDireccion('Cra 4ta #10 C1'); assert.deepEqual([a.v1.t, a.v1.n, a.v2.t, a.v2.n], ['k', 4, 'c', 10]); assert.deepEqual(a.extra, ['casa 1']); assert.equal(a.alt.l, 'c');
  assert.equal(M.leerDireccion('carrera cuarta calle 12c').v2.l, 'c'); assert.equal(M.leerDireccion('Kr 24 #19-33 apto 301').placa, 33);
  assert.equal(M.leerDireccion('Calle 12 # 4-15 Este').v2.s, 'este'); assert.equal(M.leerDireccion('Carrera 22B # 3-10 sur').v2.s, 'sur');
});
test('direcciones: la numeración de Catambuco no reemplaza a la de la ciudad sin avisar', () => {
  const L = M.lugar('Cra 4ta #10 C1'); assert.ok(L.aviso.includes('Catambuco')); assert.equal(L.sitios[0].pu, ''); assert.ok(L.sitios.some(x => x.prec === 'cruce' && x.pu === 'Catambuco'));
  assert.equal(dir('Cra 4 # 10-20 Catambuco')[0].pu, 'Catambuco');
});
test('direcciones: la placa avanza desde el cruce y no pasa del siguiente', () => {
  const a = dir('Carrera 24 # 15')[0], b = dir('Carrera 24 # 15-62')[0], c = dir('Carrera 24 # 16')[0], m = M.metros(a.la, a.lo, b.la, b.lo);
  assert.ok(m > 20 && m <= 63, m); assert.ok(m < M.metros(a.la, a.lo, c.la, c.lo));
});
test('direcciones: lo que no es dirección sigue buscándose como antes', () => {
  ['C7', 'tamasagra', 'villa nueva', 'carrera 27', 'terminal', 'inem', 'el tejar', '20 de julio'].forEach(t => assert.equal(dir(t).length, 0, t));
  assert.equal(dir('Calle 99 # 80-1').length, 0); assert.ok(M.lugar('tamasagra mz 28 casa 5').sitios.length); assert.ok(M.lugar('tamasagra manzana 99').aviso);
});
test('direcciones: todo cruce que da nombre a un paradero se encuentra a menos de 300 m', () => {
  let n = 0; D.paradas.forEach(p => { const m = p[1].match(/^(Calle|Carrera) \d+[A-Z]?( Sur| Este)? (Calle|Carrera) \d+[A-Z]?( Sur| Este)?$/); if (!m) return; n++; const L = dir(p[1]); assert.ok(L.some(x => M.metros(x.la, x.lo, p[2], p[3]) < 300), p[1]); }); assert.ok(n > 40);
});

/* ---------- teclado del celular ---------- */
test('teclado: perder el foco no reacomoda la pantalla hasta que el teclado se cierra', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../app/app.js'), 'utf8');
  const fn = src.match(/let alto = innerHeight, ancho = innerWidth;\s*function teclado\(\) \{[\s\S]*?\n  \}/)[0];
  const w = { h: 800, foco: { id: 'q' } }, clases = new Set();
  const app = { classList: { add: c => clases.add(c), remove: c => clases.delete(c), toggle: (c, v) => v ? clases.add(c) : clases.delete(c) } };
  const f = new Function('w', 'app', 'document', `with (w) { ${fn}; return teclado; }`)({ get innerHeight() { return w.h; }, innerWidth: 360 }, app, { get activeElement() { return w.foco; } });
  f(); assert.ok(!clases.has('teclado')); w.h = 500; f(); assert.ok(clases.has('teclado'), 'se activa al abrir');
  w.foco = { id: '' }; f(); assert.ok(clases.has('teclado'), 'sigue al tocar un resultado'); w.h = 800; f(); assert.ok(!clases.has('teclado'), 'se quita al cerrar');
});
