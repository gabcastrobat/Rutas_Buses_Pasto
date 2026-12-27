/* Motor: fechas, búsqueda y cálculo de viajes. No toca la pantalla, por eso se puede probar con Node. */
var Motor = (function (D) {
  'use strict';
  const KX = 111320 * Math.cos(1.21 * Math.PI / 180), KY = 110574;
  const VEL_BUS = 16400 / 60;            // m/min: velocidad media municipal (Plan estratégico de Tránsito 2022-2023)
  const VEL_PIE = 4500 / 60 / 1.25;      // m/min en línea recta, con 25 % de rodeo por las calles
  const ESPERA = 8;                      // min supuestos por abordaje; solo sirve para ordenar opciones
  const metros = (a, b, c, d) => Math.hypot((b - d) * KX, (a - c) * KY);
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

  /* ---------- fechas ---------- */
  const dia = (a, m, d) => new Date(a, m - 1, d, 12);
  function pascua(a) {
    const g = a % 19, c = a / 100 | 0, h = (c - (c / 4 | 0) - ((8 * c + 13) / 25 | 0) + 19 * g + 15) % 30,
      i = h - (h / 28 | 0) * (1 - (29 / (h + 1) | 0) * ((21 - g) / 11 | 0)), j = (a + (a / 4 | 0) + i + 2 - c + (c / 4 | 0)) % 7,
      l = i - j, m = 3 + ((l + 40) / 44 | 0);
    return dia(a, m, l + 28 - 31 * (m / 4 | 0));
  }
  const cache = {};
  function festivos(a) {
    if (cache[a]) return cache[a];
    const f = {}, pon = (d, n) => { f[d.getMonth() * 100 + d.getDate()] = n; };
    const lunes = d => { const r = new Date(d); r.setDate(r.getDate() + (8 - r.getDay()) % 7); return r; };
    const mas = n => { const r = new Date(pascua(a)); r.setDate(r.getDate() + n); return r; };
    [[1, 1, 'Año Nuevo'], [5, 1, 'Día del Trabajo'], [7, 20, 'Independencia'], [8, 7, 'Batalla de Boyacá'], [12, 8, 'Inmaculada Concepción'], [12, 25, 'Navidad']].forEach(x => pon(dia(a, x[0], x[1]), x[2]));
    [[1, 6, 'Reyes Magos'], [3, 19, 'San José'], [6, 29, 'San Pedro y San Pablo'], [8, 15, 'Asunción'], [10, 12, 'Día de la Raza'], [11, 1, 'Todos los Santos'], [11, 11, 'Independencia de Cartagena']].forEach(x => pon(lunes(dia(a, x[0], x[1])), x[2]));
    pon(mas(-3), 'Jueves Santo'); pon(mas(-2), 'Viernes Santo'); pon(mas(43), 'Ascensión'); pon(mas(64), 'Corpus Christi'); pon(mas(71), 'Sagrado Corazón');
    return cache[a] = f;
  }
  const festivo = f => festivos(f.getFullYear())[f.getMonth() * 100 + f.getDate()] || null;
  /** 0 = lunes a viernes, 1 = sábado, 2 = domingo o festivo */
  const tipoDia = f => f.getDay() === 0 || festivo(f) ? 2 : f.getDay() === 6 ? 1 : 0;
  const hora = m => { m = Math.round(m) % 1440; const h = m / 60 | 0; return (h % 12 || 12) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? ' a. m.' : ' p. m.'); };

  /* ---------- índices ---------- */
  const rutasDe = D.paradas.map(() => new Map()); // parada -> Map(ruta -> [[recorrido, posición]...])
  D.rutas.forEach((r, ri) => r.r.forEach((q, qi) => q.p.forEach((s, k) => {
    if (!rutasDe[s].has(ri)) rutasDe[s].set(ri, []);
    rutasDe[s].get(ri).push([qi, k]);
  })));
  const cerca = (la, lo, radio) => D.paradas.map((p, i) => [i, metros(la, lo, p[2], p[3])]).filter(x => x[1] <= radio && rutasDe[x[0]].size).sort((a, b) => a[1] - b[1]);
  let vecinas = null; // paradas a las que se puede caminar para un transbordo
  const calcVecinas = () => vecinas || (vecinas = D.paradas.map(p => cerca(p[2], p[3], 260)));

  /* ---------- buscador de lugares ---------- */
  const sitios = [];
  D.barrios.forEach(b => sitios.push({ n: b[0], la: b[1], lo: b[2], t: 'Barrio o sector', w: b[3] ? 3 : 1 }));
  D.lugares.forEach(l => sitios.push({ n: l[0], la: l[1], lo: l[2], t: l[3], w: 4 }));
  (function () { // paradas con el mismo nombre y a menos de 450 m se muestran como una sola
    const g = {};
    D.paradas.forEach((p, i) => {
      if (!rutasDe[i].size) return;
      const L = g[norm(p[1])] = g[norm(p[1])] || [];
      const x = L.find(c => metros(c.la, c.lo, p[2], p[3]) < 450);
      if (x) { x.ps.push(i); x.la = (x.la * (x.ps.length - 1) + p[2]) / x.ps.length; x.lo = (x.lo * (x.ps.length - 1) + p[3]) / x.ps.length; }
      else L.push({ n: p[1], la: p[2], lo: p[3], t: 'Paradero', w: 2, ps: [i] });
    });
    Object.values(g).forEach(L => sitios.push(...L));
  })();
  const ALIAS = { cra: 'carrera', kra: 'carrera', cr: 'carrera', kr: 'carrera', cl: 'calle', cll: 'calle', av: 'avenida', u: 'universidad', udenar: 'udenar', hosp: 'hospital', cc: 'centro comercial', mz: 'manzana' };
  const expandir = t => norm(t).split(' ').map(x => ALIAS[x] || x).join(' ');
  sitios.forEach(s => { s.k = expandir(s.n); });
  function buscar(txt, max) {
    const q = expandir(txt); if (!q) return [];
    const T = q.split(' ');
    return sitios.map(s => {
      const W = s.k.split(' ');
      if (!T.every(t => W.some(w => w.startsWith(t)))) return null;
      return [s, (s.k === q ? 100 : s.k.startsWith(q) ? 40 : 0) + s.w * 4 - s.k.length / 6];
    }).filter(Boolean).sort((a, b) => b[1] - a[1]).slice(0, max || 30).map(x => x[0]);
  }
  function buscarRutas(txt) {
    const q = expandir(txt); if (!q) return D.rutas.map((r, i) => ({ i }));
    const dir = direccion(txt)[0];
    if (dir) return D.rutas.map((r, i) => { let m = 400; r.r.forEach(q2 => q2.p.forEach(p => { m = Math.min(m, metros(dir.la, dir.lo, D.paradas[p][2], D.paradas[p][3])); })); return m < 400 ? { i, w: -m, por: `a unos ${Math.max(10, Math.round(m / 10) * 10)} m de ${dir.prec === 'vecino' ? dir.n : 'la dirección'}` } : null; }).filter(Boolean).sort((a, b) => b.w - a.w);
    const cod = q.replace(/^ruta /, '').replace(/ /g, ''), T = q.split(' ');
    return D.rutas.map((r, i) => {
      if (norm(r.c).startsWith(cod)) return { i, w: norm(r.c) === cod ? 9 : 8 };
      if (T.every(t => expandir(r.n).split(' ').some(w => w.startsWith(t)))) return { i, w: 5 };
      for (const q2 of r.r) for (const s of q2.p) { const W = expandir(D.paradas[s][1]).split(' '); if (T.every(t => W.some(w => w.startsWith(t)))) return { i, w: 2, por: D.paradas[s][1] }; }
      // barrio conocido con una parada a menos de 300 m
      const b = sitios.find(s => s.t !== 'Paradero' && s.k.startsWith(q) && r.r.some(q2 => q2.p.some(p => metros(s.la, s.lo, D.paradas[p][2], D.paradas[p][3]) < 300)));
      return b && q.length > 2 ? { i, w: 1, por: 'cerca de ' + b.n } : null;
    }).filter(Boolean).sort((a, b) => b.w - a.w || a.i - b.i);
  }

  /* ---------- direcciones ----------
     No existe una lista libre con cada placa de Pasto: se ubica el cruce y la placa mueve el punto unos metros. */
  const TIPO = { c: 'Calle', k: 'Carrera', d: 'Diagonal', t: 'Transversal', a: 'Avenida' };
  const cruces = new Map(); // vía -> [{otra, la, lo, cal}]
  for (let i = 0; i < D.cruces.length; i += 5) {
    const [a, b, y, x, cal] = D.cruces.slice(i, i + 5), la = y / 1e5, lo = (x - 7700000) / 1e5, A = D.vias[a][0], B = D.vias[b][0];
    [[A, B], [B, A]].forEach(([p, q]) => { if (!cruces.has(p)) cruces.set(p, []); cruces.get(p).push({ otra: q, la, lo, cal }); });
  }
  const nombreVia = new Map(D.vias), avenidas = D.vias.filter(v => v[0][0] === 'a').map(v => v[0].slice(2));
  const ORD = { primera: 1, segunda: 2, tercera: 3, cuarta: 4, quinta: 5, sexta: 6, septima: 7, octava: 8, novena: 9, decima: 10 };
  const partes = k => { const m = k.match(/^([ckdt])(\d+)([a-z]?)( bis)?(?: (sur|este|oeste|norte))?$/); return m && { t: m[1], n: +m[2], l: m[3], b: !!m[4], s: m[5] || '' }; };
  const clave = v => v.t + v.n + v.l + (v.b ? ' bis' : '') + (v.s ? ' ' + v.s : '');
  const nombre = v => TIPO[v.t] + ' ' + v.n + v.l.toUpperCase() + (v.b ? ' Bis' : '') + (v.s ? ' ' + v.s[0].toUpperCase() + v.s.slice(1) : '');
  const VIA = '(\\d{1,3})(?:\\s*([a-w])(?![a-z0-9]))?(?:\\s*(bis)\\b)?(?:\\s*([a-w])(?![a-z0-9]))?(?:\\s*(sur|este|oeste|norte|occidente|oriente)\\b)?';

  // corregimientos con numeración propia: su «Carrera 4 con Calle 10» no es la de la ciudad
  const PUEBLOS = [['Catambuco', 1.1664, -77.2965, 1500], ['Genoy', 1.2675, -77.3345, 1500], ['Jongovito', 1.1878, -77.2949, 600], ['La Laguna', 1.2042, -77.2096, 1000], ['Gualmatán', 1.1718, -77.3180, 1000], ['Obonuco', 1.1904, -77.3065, 800], ['Cabrera', 1.2151, -77.2146, 800]];
  const pueblo = (la, lo) => { const p = PUEBLOS.find(x => metros(la, lo, x[1], x[2]) < x[3]); return p ? p[0] : ''; };
  cruces.forEach(L => L.forEach(c => { c.pu = pueblo(c.la, c.lo); }));
  // cruces que OSM no tiene pero que dan nombre a un paradero
  D.paradas.forEach(p => {
    const m = p[1].match(/(Calle|Carrera) (\d+)([A-Z]?)(?: (Sur|Este))? (Calle|Carrera) (\d+)([A-Z]?)(?: (Sur|Este))?$/); if (!m || m[1] === m[5]) return;
    const [a, b] = [1, 5].map(i => { const v = { t: m[i] === 'Calle' ? 'c' : 'k', n: +m[i + 1], l: m[i + 2].toLowerCase(), s: (m[i + 3] || '').toLowerCase() }; if (!nombreVia.has(clave(v))) nombreVia.set(clave(v), nombre(v)); return clave(v); });
    if ((cruces.get(a) || []).some(c => c.otra === b && metros(c.la, c.lo, p[2], p[3]) < 350)) return;
    [[a, b], [b, a]].forEach(([x, y]) => { if (!cruces.has(x)) cruces.set(x, []); cruces.get(x).push({ otra: y, la: p[2], lo: p[3], cal: 1, pu: pueblo(p[2], p[3]), deParadero: true }); });
  });

  /** 'Cra 4ta #10 C1' -> { v1, v2, placa, extra } ; null si no parece una dirección */
  function leerDireccion(txt) {
    let q = ' ' + txt.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' ';
    q = q.replace(/[º°ª]/g, '').replace(/\b(\d+)\s*(ra|da|ta|ma|va|na|er|do|to|mo|vo|no)\b/g, '$1')
      .replace(/\b(primera|segunda|tercera|cuarta|quinta|sexta|septima|octava|novena|decima)\b/g, m => ORD[m]);
    // casa, manzana, apartamento…: no cambian la ubicación, pero se conservan en el nombre
    const extra = []; q = q.replace(/\b(casa|cs|apto|apartamento|ap|piso|torre|bloque|bl|interior|int|local|lc|oficina|of|manzana|mz|lote|lt)\.?\s*#?\s*([a-z]?\d+[a-z]?|[a-z])\b/g, m => { extra.push(m.trim()); return ' '; });
    q = q.replace(/\b(numero|nro|num|no|n)\b\.?(?=\s*#?\s*\d)/g, '#').replace(/#+(\s*#+)*/g, ' # ').replace(/[.,;]/g, ' ')
      .replace(/\b(avenida|avda|av)\s+(?=(calle|carrera|cra|kra|cll?|kr|cr)\b)/g, ' ')
      .replace(/\b(carrera|carera|cra|kra|crr|krr|kr|cr|car|carr|k)\s*(?=\d)/g, ' k').replace(/\b(calle|cll|clle|cl|cale|c)\s*(?=\d)/g, ' c')
      .replace(/\b(diagonal|diag|dg|dig)\s*(?=\d)/g, ' d').replace(/\b(transversal|transv|trans|trv|tv|tr)\s*(?=\d)/g, ' t').replace(/\s+/g, ' ').trim();
    const via = (t, g) => { let [n, l, bis, l2, s] = g; l = l || ''; if (!s && l2 && /[es]/.test(l2)) { s = l2 === 'e' ? 'este' : 'sur'; l2 = ''; } if (!l && l2) l = l2; s = { occidente: 'oeste', oriente: 'este' }[s] || s || ''; return { t, n: +n, l, b: !!bis, s }; };
    let v1, m = q.match(new RegExp('^([ckdt])' + VIA)), resto;
    if (m) { v1 = via(m[1], m.slice(2, 7)); resto = q.slice(m[0].length); }
    else {
      const s = q.replace(/^(avenida|avda|av)\s+/, '').replace(/^(de )?(los |las )?/, ''), esAv = s !== q;
      const a = avenidas.filter(x => s === x || s.startsWith(x + ' ')).sort((x, y) => y.length - x.length)[0];
      if (a) { v1 = { t: 'a', x: a }; resto = s.slice(a.length); if (!esAv && !/^\s*(#|con|y|entre)|^\s*[ckdt]\d/.test(resto)) return null; }
      else { // «10 # 4-20» o texto cualquiera: sin tipo de vía no se adivina
        return null;
      }
    }
    const sep = resto.match(/^\s*(#|con\b|y\b|entre\b|esquina\b|esq\b|x\b|-|por\b)?\s*/); const hay = !!sep[1]; resto = resto.slice(sep[0].length);
    m = resto.match(new RegExp('^([ckdt])?\\s*' + VIA)); let v2 = null, placa = null, alt = null;
    if (m) {
      const t2 = m[1] || (v1.t === 'k' || v1.t === 't' ? 'c' : v1.t === 'a' ? null : 'k'); v2 = via(t2, m.slice(2, 7)); v2.libre = !m[1]; resto = resto.slice(m[0].length);
      const p = resto.match(/^\s*(?:-|–|#)?\s*([a-z])?\s*(\d{1,3})\b/);
      // «#10 C1» se puede leer como calle 10 casa 1, o como calle 10C placa 1: se ofrecen las dos
      if (p) { placa = +p[2]; if (p[1] && !v2.l) { alt = { ...v2, l: p[1] }; if (p[1] === 'c') { extra.push('casa ' + p[2]); placa = null; alt.placa = +p[2]; } } resto = resto.slice(p[0].length); }
      // «Calle 12 # 4-15 Este»: el sufijo final pertenece a la carrera (Este) o a la calle (Sur)
      const suf = p && resto.match(/^\s*(sur|este|oeste|oriente|occidente)\b/);
      if (suf) { const z = { oriente: 'este', occidente: 'oeste' }[suf[1]] || suf[1], w = [v1, v2].find(v => (z === 'sur' ? 'cd' : 'kt').includes(v.t)); if (w && !w.s) { w.s = z; resto = resto.slice(suf[0].length); } }
    } else if (resto.trim()) { const s = resto.replace(/^(avenida|avda|av)\s+/, '').replace(/^(de )?(los |las )?/, ''), a = avenidas.find(x => s.trim() === x || s.startsWith(x + ' ')); if (a) v2 = { t: 'a', x: a }; }
    const sector = v2 && v2.t !== 'a' ? resto.replace(/\b(barrio|br|esquina|esq|pasto|narino|colombia|sector|urbanizacion|urb)\b/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim() : '';
    return { v1, v2, placa, alt, extra, sector, hay };
  }
  // variantes de escritura de una misma vía: «5E» puede ser 5E o 5 Este; sin sufijo también se prueban Este y Sur
  function posibles(v) {
    if (v.t === 'a') return [['a:' + v.x, 0]];
    const T = v.libre || v.t === null ? { c: ['c', 'd'], k: ['k', 't'], null: ['c', 'k'] }[v.t] || [v.t] : [v.t], o = [];
    T.forEach((t, i) => {
      const w = { t, n: v.n, l: v.l, b: v.b, s: v.s }; o.push([clave(w), i]);
      if (!v.s && v.l === 'e') o.push([clave({ ...w, l: '', s: 'este' }), i]); if (!v.s && v.l === 's') o.push([clave({ ...w, l: '', s: 'sur' }), i]);
      if (v.s === 'este' && !v.l) o.push([clave({ ...w, l: 'e', s: '' }), i]);
      if (!v.s) ['este', 'sur', 'oeste'].forEach(s => o.push([clave({ ...w, s }), i + 3]));
    });
    return o.filter(x => cruces.has(x[0]));
  }
  const valor = p => p.n * 100 + (p.l ? (p.l.charCodeAt(0) - 96) * 6 : 0) + (p.b ? 3 : 0);
  /** mueve el punto desde el cruce hacia el siguiente, tantos metros como diga la placa */
  function conPlaca(k1, c, placa) {
    const b = partes(c.otra); if (!placa || !b) return c;
    const sig = cruces.get(k1).map(x => ({ x, p: partes(x.otra), d: metros(c.la, c.lo, x.la, x.lo) })).filter(y => y.p && y.p.t === b.t && y.p.s === b.s && valor(y.p) > valor(b) && y.d > 15 && y.d < 350).sort((p, q) => p.d - q.d)[0];
    if (!sig) return c;
    const f = Math.min(placa, sig.d * .92) / sig.d; return { ...c, la: c.la + (sig.x.la - c.la) * f, lo: c.lo + (sig.x.lo - c.lo) * f, movido: true };
  }
  function direccion(txt) {
    const d = leerDireccion(txt); if (!d || !d.v2 || !d.v2.n && d.v2.t !== 'a') return [];
    const sec = d.sector.length > 2 ? buscar(d.sector, 8).filter(x => x.t === 'Barrio o sector') : [], enPueblo = PUEBLOS.some(p => norm(p[0]) === d.sector);
    const lejos = c => sec.length ? Math.min(20, Math.min(...sec.map(b => metros(c.la, c.lo, b.la, b.lo))) / 150) : c.pu ? 4 : 0;
    const R = [], rotulo = (a, b, placa) => nombreVia.get(a) + (placa ? '\u00a0#\u00a0' + nombreVia.get(b).replace(/^\S+ /, '') + '-' + placa : ' con ' + nombreVia.get(b)) + (d.extra.length ? ', ' + d.extra.join(', ') : '');
    const probar = (v2, placa, pena) => posibles(d.v1).forEach(([a, pa]) => posibles(v2).forEach(([b, pb]) => cruces.get(a).filter(c => c.otra === b).forEach(c => {
      const p = conPlaca(a, c, placa); R.push({ n: rotulo(a, b, placa), la: p.la, lo: p.lo, t: 'Dirección', prec: 'cruce', cal: c.cal, pu: c.pu, orden: pena + pa * 2 + pb * 2 + c.cal * 1.5 + lejos(c) });
    })));
    probar(d.v2, d.placa, 0); if (d.alt) probar(d.alt, d.alt.placa || d.placa, 1);
    // el cruce no existe (o solo en un corregimiento): se ofrecen los más próximos sobre la misma vía en la ciudad
    const soloPueblo = R.length > 0 && !enPueblo && !sec.length && R.every(x => x.pu);
    if ((!R.length || soloPueblo) && d.v2.t !== 'a') {
      const cand = [];
      posibles(d.v1).filter(x => x[1] < 3).forEach(([a, pa]) => cruces.get(a).forEach(c => {
        const b = partes(c.otra); if (!b || b.s !== d.v2.s) return; const T = d.v2.t ? (d.v2.t === 'c' ? 'cd' : d.v2.t === 'k' ? 'kt' : d.v2.t) : 'ck'; if (!T.includes(b.t)) return;
        const dif = Math.abs(valor(b) - valor({ ...d.v2 })); if (dif <= 320 && !(soloPueblo && c.pu)) cand.push({ n: nombreVia.get(a) + ' con ' + nombreVia.get(c.otra), la: c.la, lo: c.lo, t: 'Dirección', prec: 'vecino', cal: c.cal, pu: c.pu, orden: (soloPueblo ? -20 : 10) + pa + dif / 40 + lejos(c) });
      }));
      cand.sort((x, y) => x.orden - y.orden).slice(0, 40).forEach(x => { if (R.filter(y => y.prec === 'vecino').length < 3 && R.every(y => y.n !== x.n && metros(x.la, x.lo, y.la, y.lo) > 60)) R.push(x); });
    }
    R.sort((x, y) => x.orden - y.orden);
    const min = R.length ? R[0].orden : 0; // si hay coincidencia exacta, las variantes lejanas sobran
    return R.filter((x, i) => R.findIndex(y => metros(x.la, x.lo, y.la, y.lo) < 60) === i && (x.prec === 'vecino' || soloPueblo || x.orden < min + 3 || x.orden < 9 && i < 4)).slice(0, 5);
  }
  /** cruces para sugerir mientras se escribe «Carrera 4 #» */
  function sugerirCruces(txt) {
    const d = leerDireccion(txt); if (!d || d.v2 || !d.hay) return [];
    const [a] = posibles(d.v1)[0] || []; if (!a) return []; const vistos = new Set();
    return cruces.get(a).filter(c => c.cal < 2 && c.otra[0] !== a[0]).sort((x, y) => (x.pu ? 1 : 0) - (y.pu ? 1 : 0)).filter(c => !vistos.has(c.otra) && vistos.add(c.otra)).sort((x, y) => { if (!x.pu !== !y.pu) return x.pu ? 1 : -1; const p = partes(x.otra), q = partes(y.otra); return (p ? valor(p) : 1e6) - (q ? valor(q) : 1e6); })
      .map(c => ({ n: nombreVia.get(a) + ' con ' + nombreVia.get(c.otra), la: c.la, lo: c.lo, t: 'Dirección', prec: 'cruce', cal: c.cal, pu: c.pu }));
  }
  /** «Tamasagra mz 28 casa 5»: si no aparece completo, se prueba sin casa y luego sin manzana */
  function lugar(txt, max) {
    const dir = direccion(txt), sug = dir.length ? [] : sugerirCruces(txt); let L = buscar(txt, max), aviso = null;
    if (!L.length && !dir.length && !sug.length) {
      const sinCasa = txt.replace(/\b(casa|cs|apto|apartamento|piso|torre|bloque|interior|local|lote)\.?\s*#?\s*\w+/gi, ' ').replace(/\b(barrio|br|urbanizaci[oó]n|urb)\b\.?/gi, ' ');
      L = buscar(sinCasa, max);
      if (!L.length) { const sinMz = sinCasa.replace(/\b(manzana|mz)\.?\s*#?\s*\w+/gi, ' '); L = buscar(sinMz, max); if (L.length && sinMz !== sinCasa) aviso = 'No tenemos esa manzana. Estos son los puntos conocidos del sector:'; }
    }
    if (dir.length && dir[0].prec === 'vecino') {
      const ex = dir.find(x => x.prec === 'cruce'); // nombre exacto, pero en un corregimiento
      aviso = ex ? `En la ciudad no encontramos ese cruce; te mostramos los más próximos. El que coincide exactamente queda en ${ex.pu}.` : 'No encontramos ese cruce en el mapa. Estos son los más próximos sobre la misma vía:';
    }
    return { sitios: [...dir, ...sug, ...L].slice(0, max || 40), aviso, direccion: !!leerDireccion(txt) };
  }

  /* ---------- servicio ---------- */
  function estado(r, d, m) {
    const h = r.h[d];
    if (!h) return { ok: false, txt: d === 2 ? 'Sin servicio registrado domingos y festivos' : 'Sin servicio registrado este día' };
    if (m < h[0]) return { ok: false, txt: 'Empieza a las ' + hora(h[0]) };
    if (m > h[1]) return { ok: false, txt: 'Terminó a las ' + hora(h[1]) };
    return { ok: true, fin: h[1] - m < 45, txt: 'Salidas hasta las ' + hora(h[1]) };
  }

  /* ---------- viajes ---------- */
  const tBus = (q, a, b) => (q.d[b] - q.d[a]) / VEL_BUS;
  /** minutos hasta que el recorrido q pueda pasar por la posición k; null si ya no pasa */
  function falta(q, k, d, m) {
    const h = q.h[d]; if (!h) return null;
    const off = q.d[k] / VEL_BUS;
    return m > h[1] + off ? null : Math.max(0, h[0] + off - m);
  }
  function accesos(p) {
    let c = cerca(p.la, p.lo, 500);
    if (c.length < 3) c = cerca(p.la, p.lo, 1200).slice(0, 8);
    if (p.ps) p.ps.forEach(i => { const x = c.find(y => y[0] === i); if (x) x[1] = Math.min(x[1], 30); });
    return new Map(c);
  }
  function viajar(o, de, d, m) {
    const A = accesos(o), B = accesos(de), res = new Map();
    const directa = metros(o.la, o.lo, de.la, de.lo);
    const guardar = v => { const k = v.tramos.map(t => t.r).join('>'); const y = res.get(k); if (!y || v.costo < y.costo) res.set(k, v); };
    const recs = []; D.rutas.forEach((r, ri) => r.r.forEach((q, qi) => recs.push([ri, qi, q])));
    // directos
    recs.forEach(([ri, qi, q]) => {
      q.p.forEach((s, a) => {
        if (!A.has(s)) return; const pie = A.get(s) / VEL_PIE, f = falta(q, a, d, m + pie); if (f === null) return;
        for (let b = a + 1; b < q.p.length; b++) if (B.has(q.p[b])) {
          const bus = tBus(q, a, b), pie2 = B.get(q.p[b]) / VEL_PIE;
          guardar({ tramos: [{ r: ri, q: qi, a, b, bus, falta: f }], pies: [pie, pie2], costo: pie * 1.6 + pie2 * 1.6 + bus + f + ESPERA });
        }
      });
    });
    // un transbordo
    const V = calcVecinas();
    const llegada = new Map(); // parada -> ruta -> mejor manera de terminar desde ahí
    recs.forEach(([ri, qi, q]) => {
      let mejor = null;
      for (let k = q.p.length - 1; k >= 0; k--) {
        if (mejor) {
          const c = tBus(q, k, mejor.b) + mejor.pie * 1.6; let M = llegada.get(q.p[k]); if (!M) llegada.set(q.p[k], M = new Map());
          const lista = M.get(ri) || []; lista.push({ qi, q, k, b: mejor.b, pie: mejor.pie, c }); M.set(ri, lista);
        }
        if (B.has(q.p[k])) { const pie = B.get(q.p[k]) / VEL_PIE; if (!mejor || pie * 1.6 < tBus(q, k, mejor.b) + mejor.pie * 1.6) mejor = { b: k, pie }; }
      }
    });
    recs.forEach(([ri, qi, q]) => {
      q.p.forEach((s, a) => {
        if (!A.has(s)) return; const pie = A.get(s) / VEL_PIE, f = falta(q, a, d, m + pie); if (f === null) return;
        for (let b = a + 2; b < q.p.length; b++) {
          const bus = tBus(q, a, b);
          for (const [s2, dm] of V[q.p[b]]) {
            const M = llegada.get(s2); if (!M) continue;
            const cam = s2 === q.p[b] ? 0 : dm / VEL_PIE, t = m + pie + f + ESPERA + bus + cam;
            M.forEach((lista, r2) => {
              if (r2 === ri) return;
              lista.forEach(x => {
                const f2 = falta(x.q, x.k, d, t); if (f2 === null) return;
                const costo = pie * 1.6 + f + bus + cam * 1.6 + f2 + x.c + ESPERA * 2 + 9;
                const k = ri + '>' + r2, y = res.get(k);
                if (y && y.costo <= costo) return;
                res.set(k, { tramos: [{ r: ri, q: qi, a, b, bus, falta: f }, { r: r2, q: x.qi, a: x.k, b: x.b, bus: tBus(x.q, x.k, x.b), falta: f2 }], pies: [pie, cam, x.pie], costo });
              });
            });
          }
        }
      });
    });
    let L = [...res.values()].sort((x, y) => x.costo - y.costo);
    const dir = L.filter(v => v.tramos.length === 1);
    // un transbordo solo vale la pena si ahorra tiempo frente al mejor bus directo
    if (dir.length) L = L.filter(v => v.tramos.length === 1 ? v.costo < dir[0].costo + 30 : v.costo < dir[0].costo - 5);
    else L = L.filter(v => v.costo < L[0].costo + 20);
    const usados = {}; // variedad: la misma primera ruta no puede llenar la lista
    L = L.filter(v => { if (v.tramos.length === 1) return true; const c = v.tramos[0].r; usados[c] = (usados[c] || 0) + 1; return usados[c] <= 2; }).slice(0, 6);
    L.forEach(v => { v.min = v.pies.reduce((a, b) => a + b, 0) + v.tramos.reduce((a, t) => a + t.bus, 0); });
    const orden = v => v.min + v.tramos.reduce((a, t) => a + t.falta, 0) + (v.tramos.length - 1) * 12; L.sort((a, b) => orden(a) - orden(b));
    return { viajes: L, caminar: directa / VEL_PIE, metros: directa, sinParadas: !A.size ? 'o' : !B.size ? 'd' : null };
  }
  /** próxima fecha y minuto en que exista algún viaje, si a esta hora no hay */
  function proximo(o, de, f, m) {
    const x = new Date(f);
    for (let i = 0; i < 4; i++) {
      const d = tipoDia(x), ini = i ? 300 : m;
      if (viajar(o, de, d, ini).viajes.length) return { fecha: x, min: Math.max(ini, 360), d };
      x.setDate(x.getDate() + 1);
    }
    return null;
  }
  function decodificar(c) { const o = []; let y = 0, x = 0; for (let i = 0; i < c.length; i += 2) { y += c[i]; x += c[i + 1]; o.push([y / 1e5, x / 1e5]); } return o; }

  return { metros, norm, festivo, festivos, tipoDia, hora, rutasDe, cerca, sitios, buscar, buscarRutas, leerDireccion, direccion, lugar, estado, viajar, proximo, decodificar, VEL_BUS };
})(typeof DATOS !== 'undefined' ? DATOS : require('./datos.js'));
if (typeof module !== 'undefined') module.exports = Motor;
