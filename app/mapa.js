/* Mapa propio en canvas: calles, río y parques vienen en datos.js, no pide nada a la red. */
var Mapa = function (canvas) {
  'use strict';
  const D = DATOS, LA0 = 1.2136, LO0 = -77.2811, KX = 111320 * Math.cos(1.21 * Math.PI / 180), KY = 110574;
  const X = lo => (lo - LO0) * KX, Y = la => (LA0 - la) * KY, C = canvas.getContext('2d');
  const col = { fondo: '#1A2121', parque: '#24403E', rio: '#2F6E70', c: ['#6E7468', '#535C56', '#364140', '#364140'], crema: '#E2DAC2', hierro: '#222A2A', calor: '#F39120', oxido: '#EC4624', aqua: '#4FBBBC' };
  let v = { x: 0, y: 0, z: .1 }, w = 0, h = 0, dpr = 1, lineas = [], marcas = [], yo = null, pend = false, api;
  const camino = L => { const p = new Path2D(); L.forEach(c => { let y = 0, x = 0; for (let i = 0; i < c.length; i += 2) { y += c[i]; x += c[i + 1]; const a = X(x / 1e5), b = Y(y / 1e5); i ? p.lineTo(a, b) : p.moveTo(a, b); } }); return p; };
  const calles = D.calles.map(camino), rio = camino(D.rio), parques = camino(D.parques);
  const pts = D.paradas.map((p, i) => [X(p[3]), Y(p[2]), i]).filter(p => Motor.rutasDe[p[2]].size);
  const barrios = D.barrios.filter(b => b[3]).map(b => [X(b[2]), Y(b[1]), b[0]]);
  const pinta = () => { if (!pend) { pend = true; requestAnimationFrame(dibuja); } };
  const SX = x => (x - v.x) * v.z + w / 2, SY = y => (y - v.y) * v.z + h / 2;

  function dibuja() {
    pend = false; if (!w || !h) return;
    C.setTransform(dpr, 0, 0, dpr, 0, 0); C.fillStyle = col.fondo; C.fillRect(0, 0, w, h);
    C.setTransform(dpr * v.z, 0, 0, dpr * v.z, dpr * (w / 2 - v.x * v.z), dpr * (h / 2 - v.y * v.z));
    C.lineCap = C.lineJoin = 'round';
    C.fillStyle = col.parque; C.fill(parques);
    const tr = (p, c, px) => { C.strokeStyle = c; C.lineWidth = px / v.z; C.stroke(p); };
    tr(rio, col.rio, Math.max(1.5, 9 * v.z));
    if (v.z > .055) { tr(calles[3], col.c[3], Math.max(.5, 4 * v.z)); tr(calles[2], col.c[2], Math.max(.6, 7 * v.z)); }
    tr(calles[1], col.c[1], Math.max(1, 9 * v.z)); tr(calles[0], col.c[0], Math.max(1.6, 12 * v.z));
    lineas.forEach(l => { C.globalAlpha = l.tenue ? .4 : 1; if (!l.tenue) tr(l.p, col.hierro, l.px + 4); C.setLineDash(l.pie ? [2 / v.z, 9 / v.z] : []); tr(l.p, l.color, l.px); C.setLineDash([]); C.globalAlpha = 1; });
    C.setTransform(dpr, 0, 0, dpr, 0, 0);
    lineas.forEach(l => { if (!l.tenue && !l.pie) flechas(l); });
    const cajas = [], libre = (x, y, a, b) => { if (cajas.some(c => x < c[2] && a > c[0] && y < c[3] && b > c[1])) return false; cajas.push([x, y, a, b]); return true; };
    const texto = (t, x, y, f, c, centro) => { C.font = f; const an = C.measureText(t).width, x0 = centro ? x - an / 2 : x; if (!libre(x0 - 4, y - 9, x0 + an + 4, y + 9)) return; C.lineWidth = 4; C.strokeStyle = col.fondo; C.textBaseline = 'middle'; C.strokeText(t, x0, y); C.fillStyle = c; C.fillText(t, x0, y); };
    marcas.forEach(m => { const x = SX(m.x), y = SY(m.y); if (m.g) cajas.push([x - 9, y - 9, x + 9, y + 9]); });
    marcas.filter(m => m.t).forEach(m => { C.font = '700 14px Archivo'; const an = C.measureText(m.t).width, x = SX(m.x), y = SY(m.y); texto(m.t, x + 14 + an > w ? x - 14 - an : x + 14, y, '700 14px Archivo', col.crema); });
    marcas.forEach(m => { if (!m.g) { const x = SX(m.x), y = SY(m.y); cajas.push([x - 5, y - 5, x + 5, y + 5]); } });
    if (v.z > .06 && !lineas.length || v.z > .35) {
      const r = Math.min(6, 1.4 + v.z * 7);
      pts.forEach(p => { const x = SX(p[0]), y = SY(p[1]); if (x < -9 || y < -9 || x > w + 9 || y > h + 9) return; C.beginPath(); C.arc(x, y, r, 0, 7); C.fillStyle = lineas.length ? '#8C8F82' : col.aqua; C.fill(); });
      if (v.z > .75) pts.forEach(p => { const x = SX(p[0]), y = SY(p[1]); if (x > -80 && y > 0 && x < w && y < h) texto(D.paradas[p[2]][1], x + 10, y, '500 12px Archivo', col.crema); });
    }
    marcas.forEach(m => { const x = SX(m.x), y = SY(m.y); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) return; C.beginPath(); C.arc(x, y, m.g ? 9 : 4, 0, 7); C.fillStyle = m.color || col.crema; C.fill(); C.lineWidth = m.g ? 4 : 2; C.strokeStyle = m.g && m.color ? col.crema : col.hierro; C.stroke(); });
    if (v.z > .07) barrios.forEach(b => { const x = SX(b[0]), y = SY(b[1]); if (x > 0 && y > 0 && x < w && y < h) texto(b[2], x, y, '600 12px Archivo', '#A6A595', true); });
    if (yo) { const x = SX(yo.x), y = SY(yo.y); C.beginPath(); C.arc(x, y, Math.max(16, yo.r * v.z), 0, 7); C.fillStyle = 'rgba(243,145,32,.22)'; C.fill(); C.beginPath(); C.arc(x, y, 8, 0, 7); C.fillStyle = col.calor; C.fill(); C.lineWidth = 3; C.strokeStyle = col.crema; C.stroke(); }
  }
  function flechas(l) { // sentido del bus
    let ac = 60; C.strokeStyle = col.hierro; C.lineWidth = 2;
    for (let i = 1; i < l.q.length; i++) {
      const a = [SX(l.q[i - 1][0]), SY(l.q[i - 1][1])], b = [SX(l.q[i][0]), SY(l.q[i][1])], n = Math.hypot(b[0] - a[0], b[1] - a[1]); ac += n;
      if (ac < 90 || n < 7) continue; ac = 0;
      const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (x < 0 || y < 0 || x > w || y > h) continue;
      C.save(); C.translate(x, y); C.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); C.beginPath(); C.moveTo(-2, -3); C.lineTo(2, 0); C.lineTo(-2, 3); C.stroke(); C.restore();
    }
  }
  function medir() {
    const r = canvas.getBoundingClientRect(); if (r.width === w && r.height === h && dpr === devicePixelRatio) return;
    const antes = h; w = r.width; h = r.height; dpr = devicePixelRatio || 1; canvas.width = w * dpr; canvas.height = h * dpr;
    if (h && (!antes || ajuste)) encuadre(); dibuja();
  }
  let ajuste = null;
  function encuadre() {
    if (!ajuste || !w || !h) return; const [a, b, c, d] = ajuste, m = Math.min(40, w / 9), der = 72;
    v.z = Math.min(1.1, (w - m - der) / Math.max(c - a, 60), (h - m * 2) / Math.max(d - b, 60)); limitar(); v.x = (a + c) / 2 + (der - m) / 2 / v.z; v.y = (b + d) / 2;
  }
  const limitar = () => { v.z = Math.max(.022, Math.min(3, v.z)); v.x = Math.max(-9000, Math.min(12000, v.x)); v.y = Math.max(-8000, Math.min(9500, v.y)); };
  const zoom = (f, px, py) => { ajuste = null; const x = v.x + (px - w / 2) / v.z, y = v.y + (py - h / 2) / v.z; v.z *= f; limitar(); v.x = x - (px - w / 2) / v.z; v.y = y - (py - h / 2) / v.z; limitar(); pinta(); };

  /* gestos */
  const P = new Map(); let mov = 0, dist = 0;
  const loc = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, loc(e)); if (P.size === 1) mov = 0; dist = 0; });
  canvas.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId)) return; const a = P.get(e.pointerId), b = loc(e); P.set(e.pointerId, b);
    if (P.size === 1) { mov += Math.hypot(b[0] - a[0], b[1] - a[1]); if (mov > 5) { ajuste = null; v.x -= (b[0] - a[0]) / v.z; v.y -= (b[1] - a[1]) / v.z; limitar(); pinta(); } }
    else { mov = 99; const [p, q] = [...P.values()], n = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dist) zoom(n / dist, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); dist = n; }
  });
  const suelta = e => {
    if (!P.has(e.pointerId)) return; P.delete(e.pointerId); dist = 0;
    if (e.type === 'pointerup' && mov <= 5 && !P.size) { const [x, y] = loc(e); let m = null, md = 26; pts.forEach(p => { const n = Math.hypot(SX(p[0]) - x, SY(p[1]) - y); if (n < md) { md = n; m = p[2]; } }); if (m !== null && api.alTocar) api.alTocar(m); }
  };
  canvas.addEventListener('pointerup', suelta); canvas.addEventListener('pointercancel', suelta);
  canvas.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = loc(e); zoom(Math.exp(-e.deltaY * .0016), x, y); }, { passive: false });
  canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { ajuste = null; v.x += k[0] * 70 / v.z; v.y += k[1] * 70 / v.z; limitar(); pinta(); } else if (e.key === '+') zoom(1.4, w / 2, h / 2); else if (e.key === '-') zoom(1 / 1.4, w / 2, h / 2); else return; e.preventDefault(); });
  new ResizeObserver(medir).observe(canvas);
  if (document.fonts) document.fonts.ready.then(pinta);

  /** trozo del trazado de un recorrido entre dos posiciones de parada */
  function trozo(q, a, b) {
    const L = Motor.decodificar(q.t).map(p => [X(p[1]), Y(p[0])]); if (a === undefined) return L;
    const ac = [0]; for (let i = 1; i < L.length; i++) ac.push(ac[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
    const f = ac[ac.length - 1] / q.L, d0 = q.d[a] * f, d1 = q.d[b] * f, en = d => { let i = 1; while (i < ac.length - 1 && ac[i] < d) i++; const t = (d - ac[i - 1]) / ((ac[i] - ac[i - 1]) || 1), u = Math.max(0, Math.min(1, t)); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * u, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * u]; };
    return [en(d0), ...L.filter((_, i) => ac[i] > d0 && ac[i] < d1), en(d1)];
  }
  const deXY = q => { const p = new Path2D(); q.forEach((c, i) => i ? p.lineTo(c[0], c[1]) : p.moveTo(c[0], c[1])); return p; };
  return api = {
    col, trozo, alTocar: null,
    recta: (a, b) => [[X(a.lo), Y(a.la)], [X(b.lo), Y(b.la)]],
    mostrar(ls, ms, encuadrar) {
      lineas = (ls || []).map(l => ({ ...l, p: deXY(l.q) })); marcas = (ms || []).map(m => ({ ...m, x: X(m.lo), y: Y(m.la) }));
      if (encuadrar !== false) { const T = [...lineas.flatMap(l => l.q), ...marcas.map(m => [m.x, m.y])]; if (T.length) { ajuste = [1 / 0, 1 / 0, -1 / 0, -1 / 0]; T.forEach(p => { ajuste[0] = Math.min(ajuste[0], p[0]); ajuste[1] = Math.min(ajuste[1], p[1]); ajuste[2] = Math.max(ajuste[2], p[0]); ajuste[3] = Math.max(ajuste[3], p[1]); }); } else ajuste = [-2600, -2400, 2600, 3000]; encuadre(); }
      pinta();
    },
    centrar(la, lo, z) { ajuste = null; v.x = X(lo); v.y = Y(la); if (z) v.z = z; limitar(); pinta(); },
    centro: () => ({ la: LA0 - v.y / KY, lo: LO0 + v.x / KX }),
    ubicacion(la, lo, r) { yo = { x: X(lo), y: Y(la), r }; pinta(); },
    zoom: f => zoom(f, w / 2, h / 2)
  };
};
