/* Pantallas de Rutas Pasto */
(function () {
  'use strict';
  const D = DATOS, M = Motor, $ = s => document.querySelector(s), panel = $('#panel'), app = $('#app');
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const mapa = Mapa($('#mapa'));
  const leer = (k, d) => { try { return JSON.parse(localStorage.getItem('rp.' + k)) || d; } catch (e) { return d; } };
  const guardar = (k, v) => { try { localStorage.setItem('rp.' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento: la app sigue */ } };
  let favs = leer('favs', []), recientes = leer('recientes', []);
  const S = { desde: null, hasta: null, cuando: 'ahora', fecha: null, hora: null, filtro: 'todas', texto: '', abierta: 0, sentido: 0, res: null };
  const tipoRuta = r => r.c[0], color = r => r.c[0] === 'E' ? mapa.col.oxido : mapa.col.aqua, tono = r => `--tono:var(--${r.c[0] === 'E' ? 'oxido' : 'aqua'})`;
  const par = i => ({ la: D.paradas[i][2], lo: D.paradas[i][3], n: D.paradas[i][1] });
  const ICO = {
    atras: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', luego: '<svg viewBox="0 0 24 24" aria-label="y luego"><path d="M9 5l7 7-7 7"/></svg>',
    estrella: '<svg viewBox="0 0 24 24"><path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/></svg>',
    cambiar: '<svg viewBox="0 0 24 24"><path d="M8 4v15M4.500 15.500 8 19l3.500-3.500M16 20V5M12.500 8.500 16 5l3.500 3.500"/></svg>'
  };
  const DIAS = ['Lunes a viernes', 'Sábados', 'Domingos y festivos'];
  const ahora = () => { const f = new Date(); return { f, d: M.tipoDia(f), m: f.getHours() * 60 + f.getMinutes() }; };
  const iso = f => f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0') + '-' + String(f.getDate()).padStart(2, '0');
  function momento() {
    if (S.cuando === 'ahora') return ahora();
    const [a, b, c] = S.fecha.split('-').map(Number), [h, mi] = S.hora.split(':').map(Number), f = new Date(a, b - 1, c, h, mi); return { f, d: M.tipoDia(f), m: h * 60 + mi };
  }
  const avisar = t => { const a = $('#aviso'); a.textContent = t; a.classList.add('si'); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove('si'), 3800); };
  const min = m => m < 60 ? Math.max(1, Math.round(m)) + ' min' : (m / 60 | 0) + ' h ' + Math.round(m % 60) + ' min';
  const rango = h => h ? `${M.hora(h[0])} a ${M.hora(h[1])}`.replace(/ /g, '\u00a0') : 'Sin servicio registrado';
  const volver = `<a class="volver" href="#" data-volver>${ICO.atras}Volver</a>`;

  /* ---------- piezas ---------- */
  function letrero(ri, extra) {
    const r = D.rutas[ri], a = ahora(), e = M.estado(r, a.d, a.m);
    return `<li><a class="letrero" href="#ruta/${r.c}"><span class="cod ${tipoRuta(r)}${r.c.length > 3 ? ' largo' : ''}">${r.c}</span><div><b>${esc(r.n)}</b><span class="estado ${e.ok ? e.fin ? 'fin' : 'si' : ''}">${e.txt}</span>${extra ? `<small>${esc(extra)}</small>` : ''}</div></a></li>`;
  }
  const PORTADA = `<div class="portada" aria-hidden="true"><svg viewBox="0 0 440 188" preserveAspectRatio="xMidYMax slice">
    <circle cx="330" cy="74" r="50" fill="#F39120"/><path d="M-20 150 92 52l30 20 26-14 118 92z" fill="#4FBBBC"/><path d="M92 52l30 20 26-14 17 13-26 16-22-9-31 20-22-20z" fill="#E2DAC2"/>
    <path d="M250 150V96h34v-24h34v24h24V54h40v96z" fill="#E2DAC2"/><path d="M262 150v-28a11 11 0 0 1 22 0v28zM300 150v-28a11 11 0 0 1 22 0v28zM352 78h18v20h-18z" fill="#222A2A"/>
    <path class="linea" d="M392 150l14-46 14 46 14-46 14 46" stroke="#EC4624"/><path d="M-30 150h500v50h-500z" fill="#3C4848"/>
    <g class="bus"><rect x="60" y="92" width="132" height="62" rx="9" fill="#EC4624"/><path d="M70 102h24v22H70zM99 102h24v22H99zM128 102h24v22h-24zM158 102h26l3 22h-29z" fill="#E2DAC2"/><path d="M60 133h132v6H60z" fill="#F39120"/><circle cx="88" cy="154" r="11" fill="#222A2A"/><circle cx="166" cy="154" r="11" fill="#222A2A"/><circle cx="88" cy="154" r="4" fill="#E2DAC2"/><circle cx="166" cy="154" r="4" fill="#E2DAC2"/></g></svg></div>`;

  /* ---------- pantallas ---------- */
  const V = {};
  V.viajar = () => {
    const a = ahora(), fe = M.festivo(a.f);
    if (S.cuando !== 'ahora' && !S.fecha) { S.fecha = iso(a.f); S.hora = '08:00'; }
    panel.innerHTML = PORTADA + `<form class="formulario claro"><h1>¿Para dónde vas?</h1>
      <div class="puntos"><button type="button" class="punto" data-ir="#elegir/desde"><span>Desde</span><b class="${S.desde ? '' : 'vacio'}">${S.desde ? esc(S.desde.n) : 'Barrio, dirección o lugar'}</b></button>
      <button type="button" class="punto" data-ir="#elegir/hasta"><span>Hasta</span><b class="${S.hasta ? '' : 'vacio'}">${S.hasta ? esc(S.hasta.n) : 'Barrio, dirección o lugar'}</b></button>
      <button type="button" class="cambiar" data-cambiar aria-label="Intercambiar origen y destino">${ICO.cambiar}</button></div>
      <div class="cuando"><select id="cuando" aria-label="Cuándo sales"><option value="ahora">Salgo ahora</option><option value="otro" ${S.cuando === 'otro' ? 'selected' : ''}>Elegir día y hora</option></select>
      ${S.cuando === 'otro' ? `<input type="date" id="fecha" aria-label="Día" value="${S.fecha}"><input type="time" id="hora" aria-label="Hora" value="${S.hora}">` : ''}</div>
      <button class="boton">Buscar buses</button></form>
      <section class="seccion"><p class="nota">${fe ? `Hoy es festivo (${fe}): rige el horario de domingos.` : a.d === 2 ? 'Hoy es domingo: varias rutas empiezan más tarde y terminan antes.' : a.d === 1 ? 'Hoy rige el horario de sábado.' : 'Hoy rige el horario de lunes a viernes.'}</p></section>
      ${favs.length ? `<section class="seccion"><h2>Tus rutas</h2><ul class="letreros">${favs.map(c => D.rutas.findIndex(r => r.c === c)).filter(i => i >= 0).map(i => letrero(i)).join('')}</ul></section>`
        : `<section class="seccion"><h2>Rutas estratégicas</h2><ul class="letreros">${D.rutas.map((r, i) => tipoRuta(r) === 'E' ? letrero(i) : '').join('')}</ul></section>`}<div class="fin"></div>`;
    if (S.bus) panel.querySelector('.bus').style.animation = 'none'; S.bus = 1;
    mapa.mostrar([], []);
  };
  panel.addEventListener('submit', e => { e.preventDefault(); buscarViaje(); });
  function buscarViaje() {
    if (!S.desde || !S.hasta) { location.hash = '#elegir/' + (S.desde ? 'hasta' : 'desde'); return; }
    if (S.cuando === 'otro' && (!S.fecha || !S.hora)) return avisar('Escribe el día y la hora de salida');
    S.abierta = 0; S.res = null; if (location.hash === '#viaje') mostrar(); else location.hash = '#viaje';
  }

  V.viaje = () => {
    if (!S.desde || !S.hasta) { location.replace('#viajar'); return; }
    const t = momento(), R = S.res = S.res || M.viajar(S.desde, S.hasta, t.d, t.m);
    let h = `<div class="bloque">${volver}<h1>${esc(S.desde.n)} a ${esc(S.hasta.n)}</h1><p class="nota" style="margin-top:6px">${S.cuando === 'ahora' ? 'Saliendo ahora' : 'Saliendo el ' + t.f.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}, ${M.hora(t.m)} ${DIAS[t.d]}.</p></div><div class="bloque" style="padding-top:0">`;
    if ([S.desde, S.hasta].some(x => x.t === 'Dirección')) h += '<p class="nota" style="margin-bottom:12px">Ubicamos la dirección por el cruce de calles: la puerta puede quedar a una o dos cuadras. Revisa el punto en el mapa.</p>';
    if (R.metros < 900) h += `<p class="alerta">Están cerca: a pie son unos ${min(R.caminar)}.</p><br>`;
    if (R.viajes.length) {
      h += R.viajes.map((v, i) => opcion(v, i, t)).join('') + `<p class="nota">Los minutos son aproximados y no incluyen la espera: AVANTE no publica cada cuánto pasa cada ruta.</p>`;
    } else if (R.sinParadas) h += `<p class="alerta">No hay paraderos cerca de ${esc(S[R.sinParadas === 'o' ? 'desde' : 'hasta'].n)}. Elige un punto más próximo a una vía principal.</p>`;
    else {
      const p = M.proximo(S.desde, S.hasta, t.f, t.m);
      h += p ? `<p class="alerta">A esa hora ya no hay buses para este viaje. El servicio vuelve el ${p.fecha.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}.</p><br><button class="boton" data-luego="${iso(p.fecha)} ${String(p.min / 60 | 0).padStart(2, '0')}:${String(Math.round(p.min % 60)).padStart(2, '0')}">Ver opciones de ese día</button>`
        : `<p class="alerta">No hay una combinación con uno o dos buses entre estos puntos. Prueba con un barrio o paradero cercano.</p>`;
    }
    panel.innerHTML = h + '</div>'; dibujarViaje();
  };
  function opcion(v, i, t) {
    const ab = i === S.abierta, r = v.tramos.map(x => D.rutas[x.r]);
    const cab = `<button aria-expanded="${ab}" data-opcion="${i}"><span class="buses">${r.map(x => `<span class="cod ${tipoRuta(x)}">${x.c}</span>`).join(ICO.luego)}</span><span class="min">${min(v.min)}</span></button>`;
    if (!ab) return `<div class="opcion">${cab}</div>`;
    const P = (x, k) => { const q = D.rutas[x.r].r[x.q]; return `<a href="#parada/${D.paradas[q.p[x[k]]][0]}">${esc(D.paradas[q.p[x[k]]][1])}</a>`; };
    const pie = (m, txt) => `<li class="pie">${m < 1 ? txt.replace('Camina', 'Ve') : txt + ` <small>${min(m)} a pie</small>`}</li>`;
    let s = pie(v.pies[0], `Camina al paradero ${P(v.tramos[0], 'a')}`);
    v.tramos.forEach((x, k) => {
      const R = D.rutas[x.r], q = R.r[x.q], hacia = D.paradas[q.c !== null && x.a < q.c ? q.p[q.c] : q.p[q.p.length - 1]][1];
      s += `<li style="${tono(R)}">Toma la <a href="#ruta/${R.c}">${R.c}</a> hacia ${esc(hacia)}<small>${x.b - x.a} paradas, unos ${min(x.bus)}${x.falta > 1 && !k ? `. Empieza a pasar hacia las ${M.hora(t.m + v.pies[0] + x.falta)}` : ''}</small></li><li style="${tono(R)}">Bájate en ${P(x, 'b')}</li>`;
      if (k < v.tramos.length - 1) s += v.pies[1] < .5 ? `<li class="pie">Espera ahí mismo el otro bus<small>Cuenta con otro pasaje</small></li>` : `<li class="pie">Camina al paradero ${P(v.tramos[1], 'a')}<small>${min(v.pies[1])} a pie. Cuenta con otro pasaje</small></li>`;
    });
    s += pie(v.pies[v.pies.length - 1], `Camina hasta ${esc(S.hasta.n)}`).replace('Ve hasta', 'Llegas a');
    return `<div class="opcion abierta claro">${cab}<ol class="pasos">${s}</ol></div>`;
  }
  function dibujarViaje() {
    const v = S.res && S.res.viajes[S.abierta], o = { ...S.desde, g: 1, color: mapa.col.aqua, t: S.desde.n }, d = { ...S.hasta, g: 1, color: mapa.col.oxido, t: S.hasta.n };
    if (!v) return mapa.mostrar([], [o, d]);
    const L = [], Ms = []; let ant = S.desde;
    v.tramos.forEach(x => { const R = D.rutas[x.r], q = R.r[x.q], a = par(q.p[x.a]), b = par(q.p[x.b]); L.push({ q: mapa.recta(ant, a), color: mapa.col.crema, px: 4, pie: 1 }, { q: mapa.trozo(q, x.a, x.b), color: color(R), px: 6 }); Ms.push({ ...a, g: v.tramos.length > 1 && ant !== S.desde }, { ...b, g: v.tramos.length > 1 && x !== v.tramos[1] }); ant = b; });
    L.push({ q: mapa.recta(ant, S.hasta), color: mapa.col.crema, px: 4, pie: 1 });
    mapa.mostrar(L, [...Ms, o, d]);
  }

  V.elegir = k => {
    panel.innerHTML = `<div class="buscador">${volver}<h1>${k === 'desde' ? '¿Desde dónde sales?' : '¿A dónde vas?'}</h1><input id="q" type="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Barrio, dirección o lugar" aria-label="Buscar barrio, dirección, paradero o lugar" enterkeyhint="search">
      <div class="accesos"><button class="boton sec" data-gps="${k}">Usar mi ubicación</button><button class="boton sec" data-ir="#senalar/${k}">Señalar en el mapa</button></div></div><ul class="resultados" id="res"></ul>`;
    const q = $('#q'), res = $('#res'); let lista = [];
    const pinta = () => {
      const base = !q.value.trim(); lista = [...recientes, ...['Terminal de Transportes', 'Universidad de Nariño', 'Hospital Departamental de Nariño', 'Plaza del Carnaval', 'Plaza de mercado El Potrerillo', 'Centro Comercial Único Outlet'].map(n => M.sitios.find(s => s.n === n)).filter(s => s && !recientes.some(r => r.n === s.n))].slice(0, 9);
      let aviso = ''; if (!base) { const L = M.lugar(q.value, 40); lista = L.sitios; aviso = L.aviso ? `<li class="alerta">${esc(L.aviso)}</li>` : ''; }
      res.innerHTML = lista.length ? aviso + lista.map((s, i) => `<li><button data-sitio="${i}"><b>${esc(s.n)}</b><span class="nota">${s.t === 'Dirección' ? (s.prec === 'vecino' ? 'Cruce próximo' : 'Dirección aproximada') : s.t}${s.pu ? ', en ' + s.pu : s.t !== 'Barrio o sector' && s.t !== 'Punto en el mapa' ? zona(s) : ''}</span></button></li>`).join('') : `<li class="nota" style="padding:18px 0">No encontramos «${esc(q.value)}». Prueba con el nombre del barrio, una dirección como «Cra 27 # 18-20» o señala el punto en el mapa.</li>`;
    };
    q.addEventListener('input', pinta); pinta(); if (matchMedia('(min-width:900px)').matches || navigator.maxTouchPoints === 0) q.focus();
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && lista[0] && q.value.trim()) elegir(k, lista[0]); });
    res.addEventListener('click', e => { const b = e.target.closest('[data-sitio]'); if (b) elegir(k, lista[+b.dataset.sitio]); });
  };
  const zona = s => { let m = null, md = 700; D.barrios.forEach(b => { if (!b[3]) return; const n = M.metros(s.la, s.lo, b[1], b[2]); if (n < md && M.norm(b[0]) !== M.norm(s.n)) { md = n; m = b[0]; } }); return m ? `, cerca de ${esc(m)}` : ''; };
  function elegir(k, s) {
    S[k] = { n: s.n, la: s.la, lo: s.lo, t: s.t, ps: s.ps, prec: s.prec, pu: s.pu }; S.res = null;
    if (s.t !== 'Punto en el mapa' && s.t !== 'Tu ubicación') { recientes = [S[k], ...recientes.filter(r => r.n !== s.n)].slice(0, 5); guardar('recientes', recientes); }
    if (S.desde && S.hasta && S.desde.n === S.hasta.n && M.metros(S.desde.la, S.desde.lo, S.hasta.la, S.hasta.lo) < 50) { S[k === 'desde' ? 'hasta' : 'desde'] = null; }
    location.replace('#viajar');
  }
  function gps(ok) {
    if (!navigator.geolocation) return avisar('Este dispositivo no permite leer la ubicación');
    avisar('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(p => {
      const { latitude: la, longitude: lo, accuracy: r } = p.coords; if (M.metros(la, lo, 1.2136, -77.2811) > 20000) return avisar('Tu ubicación está fuera de Pasto');
      $('#aviso').classList.remove('si'); mapa.ubicacion(la, lo, r); ok(la, lo);
    }, e => avisar(e.code === 1 ? 'Permite el acceso a la ubicación para usar esta opción' : 'No se pudo obtener la ubicación. Sal a un lugar abierto o señala el punto en el mapa'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  }

  V.senalar = k => {
    panel.innerHTML = `<div class="bloque"><p style="margin-bottom:12px">Mueve el mapa hasta que el círculo quede sobre ${k === 'desde' ? 'tu punto de salida' : 'tu destino'}.</p><button class="boton" data-punto="${k}">Usar este punto</button><div style="margin-top:4px">${volver}</div></div>`;
    mapa.mostrar([], [], false); const s = S[k]; mapa.centrar(s ? s.la : 1.2136, s ? s.lo : -77.2811, .28);
  };

  V.rutas = () => {
    panel.innerHTML = `<div class="buscador"><h1>Rutas</h1><input id="q" type="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="C7, Tamasagra, Cra 27 # 18…" aria-label="Buscar ruta por código, barrio, dirección o paradero" value="${esc(S.texto)}">
      <div class="filtros">${[['todas', 'Todas'], ['E', 'Estratégicas'], ['C', 'Complementarias'], ['ahora', 'En servicio']].map(f => `<button data-filtro="${f[0]}" aria-pressed="${S.filtro === f[0]}">${f[1]}</button>`).join('')}</div></div><div class="bloque" style="padding-top:4px"><ul class="letreros" id="res"></ul></div>`;
    const pinta = () => {
      const a = ahora(), L = M.buscarRutas(S.texto).filter(x => { const r = D.rutas[x.i]; return S.filtro === 'todas' || (S.filtro === 'ahora' ? M.estado(r, a.d, a.m).ok : tipoRuta(r) === S.filtro); });
      $('#res').innerHTML = L.map(x => letrero(x.i, x.por && 'Pasa ' + (/^(cerca de|a unos) /.test(x.por) ? '' : 'por ') + x.por)).join('') || `<li class="nota">${S.texto ? `Ninguna ruta coincide con «${esc(S.texto)}».` : 'A esta hora no hay rutas en servicio. La mayoría empieza entre las 5:40 y las 6:00 a. m.'}</li>`;
    };
    $('#q').addEventListener('input', e => { S.texto = e.target.value; pinta(); }); V.rutas.pinta = pinta; pinta(); mapa.mostrar([], []);
  };

  V.ruta = c => {
    const ri = D.rutas.findIndex(r => r.c === c); if (ri < 0) { location.replace('#rutas'); return; }
    const r = D.rutas[ri], q = r.r[0], a = ahora(), e = M.estado(r, a.d, a.m), n = i => D.paradas[q.p[i]][1], fin = q.p.length - 1;
    if (S.rutaVista !== c) { S.rutaVista = c; S.sentido = 0; }
    const sen = q.c === null ? [[0, fin]] : [[0, q.c], [q.c, fin]], [x, y] = sen[S.sentido] || sen[0], fav = favs.includes(c), al = [];
    r.s.forEach((s, d) => s.forEach(m => { if (r.h[d] && m < r.h[d][0]) al.push(`${DIAS[d]}: además hay una salida a las ${M.hora(m)}`); }));
    if (c === 'C5') al.push('En domingos y festivos solo figura un recorrido corto al final de la tarde. El dato puede estar incompleto: confírmalo con AVANTE.');
    if (c === 'C1') al.push('Hacia Obonuco, las fuentes no coinciden en el centro: RUTI la lleva por la calle 18 y el Parque Infantil; la lámina de AVANTE de 2024, por la calle 20 (Cristo Rey, Policía, Las Cuadras). Pregunta si te subes en ese tramo.');
    if (!r.h[2]) al.push('Los datos no registran servicio en domingos ni festivos.');
    if (r.e === 'Tesa') al.push('En 2021 la operaba Tesa, empresa cuya liquidación se anunció en noviembre de 2024. No hay noticia de que la ruta se suspendiera, pero conviene confirmarla.');
    panel.innerHTML = `<header class="placa claro ${tipoRuta(r)}">${volver}<div class="cod">${c}</div><h1>${esc(r.n)}</h1><button class="fav" data-fav="${c}" aria-pressed="${fav}" aria-label="Guardar en tus rutas">${ICO.estrella}</button></header>
      <section class="seccion"><h2>Horario</h2><div class="tarjeta claro"><table class="horario"><tbody>${DIAS.map((d, i) => `<tr class="${i === a.d ? 'hoy' : ''}"><th scope="row">${d}</th><td>${rango(r.h[i])}</td></tr>`).join('')}</tbody></table></div>
      <p class="estado ${e.ok ? e.fin ? 'fin' : 'si' : ''}" style="margin:10px 0">Hoy: ${e.txt.charAt(0).toLowerCase() + e.txt.slice(1)}${e.txt.endsWith('.') ? '' : '.'} ${e.ok ? 'Es la hora de salida desde la terminal; a tu paradero llega después.' : ''}</p>${al.map(t => `<p class="alerta">${t}</p>`).join('')}</section>
      <section class="seccion"><h2>Recorrido</h2>${sen.length > 1 ? `<div class="pestanas">${sen.map((s, i) => `<button data-sentido="${i}" aria-pressed="${S.sentido === i}">${i ? 'Regreso' : 'Ida'}<b>Hacia ${esc(n(s[1]))}</b></button>`).join('')}</div>` : ''}
      <ol class="paradas" style="${tono(r)}">${q.p.slice(x, y + 1).map(p => `<li><a href="#parada/${D.paradas[p][0]}">${esc(D.paradas[p][1])}</a></li>`).join('')}</ol></section>
      ${r.r.length > 1 ? `<section class="seccion"><h2>Otros recorridos</h2><p class="nota" style="margin-bottom:12px">A ciertas horas la ${c} sale de otro punto, termina antes o cambia un tramo.</p>${r.r.slice(1).map((v, i) => `<details data-var="${i + 1}"><summary>${esc(D.paradas[v.p[0]][1])} a ${esc(D.paradas[v.p[v.p.length - 1]][1])}${v.c !== null ? `, por ${esc(D.paradas[v.p[v.c]][1])}` : ''}</summary><div><ul class="lista">${DIAS.map((d, k) => v.h[k] ? `<li>${d}: ${v.h[k][0] === v.h[k][1] ? 'una salida a las ' + M.hora(v.h[k][0]) : 'de ' + rango(v.h[k])}</li>` : '').join('')}</ul><p class="nota">${v.p.map(p => esc(D.paradas[p][1])).filter((t, k, A) => t !== A[k - 1]).join(', ')}.</p></div></details>`).join('')}</section>` : ''}
      <section class="seccion fin"><h2>Datos de la ruta</h2><ul class="lista"><li>Pasaje: $2.700 (tarifa de 2026)</li><li>Empresa: ${esc(r.e)}, según el registro oficial de 2021</li><li>Paraderos: ${new Set(r.r.flatMap(v => v.p)).size}. Vuelta completa: ${(q.L / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} km</li></ul></section>`;
    dibujarRuta(r, q, x, y);
    panel.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => { if (d.open) { panel.querySelectorAll('details[open]').forEach(o => { if (o !== d) o.open = false; }); const v = r.r[+d.dataset.var]; dibujarRuta(r, v, 0, v.p.length - 1); } else if (!panel.querySelector('details[open]')) dibujarRuta(r, q, x, y); }));
  };
  function dibujarRuta(r, q, x, y) {
    const L = [{ q: mapa.trozo(q), color: color(r), px: 3, tenue: 1 }, { q: mapa.trozo(q, x, y), color: color(r), px: 6 }];
    mapa.mostrar(L, q.p.slice(x, y + 1).map((p, i, A) => ({ ...par(p), g: i === 0 || i === A.length - 1, color: i === A.length - 1 ? mapa.col.calor : null, t: i === 0 || i === A.length - 1 ? D.paradas[p][1] : '' })));
  }

  function fichaParada(id, enMapa) {
    const i = D.paradas.findIndex(p => p[0] === id); if (i < 0) return null; const p = D.paradas[i], g = M.sitios.find(s => s.ps && s.ps.includes(i));
    const cercanas = M.cerca(p[2], p[3], 300).filter(x => x[0] !== i).slice(0, 6), rs = [...M.rutasDe[i].keys()];
    const hacia = ri => { const [qi, k] = M.rutasDe[i].get(ri)[0], q = D.rutas[ri].r[qi], f = q.p.length - 1; return D.paradas[q.c !== null && k < q.c ? q.p[q.c] : q.p[f]][1]; };
    S.sitioParada = g ? { ...g, la: p[2], lo: p[3], n: p[1], ps: [i] } : null;
    return { i, p, html: `<div class="bloque">${enMapa ? '' : volver}<h1>${esc(p[1])}</h1><p class="nota">Paradero ${esc(p[0])}${zona({ la: p[2], lo: p[3], n: p[1] })}</p><div class="accesos"><button class="boton" data-usar="desde">Salir de aquí</button><button class="boton sec" data-usar="hasta">Ir hasta aquí</button></div></div>
      <section class="bloque" style="padding-top:0"><h2 style="margin-bottom:12px">${rs.length === 1 ? 'Pasa una ruta' : `Pasan ${rs.length} rutas`}</h2><ul class="letreros">${rs.map(ri => letrero(ri, 'Hacia ' + hacia(ri))).join('')}</ul></section>
      ${cercanas.length && !enMapa ? `<section class="bloque" style="padding-top:0"><h2>Paraderos a menos de 300 m</h2><ul class="lista">${cercanas.map(x => `<li><a href="#parada/${D.paradas[x[0]][0]}">${esc(D.paradas[x[0]][1])}</a> <span class="nota">a ${Math.round(x[1] / 10) * 10} m, ${[...M.rutasDe[x[0]].keys()].map(k => D.rutas[k].c).join(', ')}</span></li>`).join('')}</ul></section>` : ''}` };
  }
  V.parada = id => {
    const f = fichaParada(id); if (!f) { location.replace('#mapa'); return; } panel.innerHTML = f.html;
    mapa.mostrar([], [{ ...par(f.i), g: 1, color: mapa.col.calor, t: f.p[1] }], false); mapa.centrar(f.p[2], f.p[3], .5);
  };
  V.mapa = () => { panel.innerHTML = `<div class="bloque"><p class="nota">Toca un paradero para ver qué rutas pasan. Acerca el mapa si no los ves.</p></div>`; mapa.mostrar([], []); mapa.centrar(1.2136, -77.2811, .15); };
  mapa.alTocar = i => {
    if (S.vista === 'senalar') return;
    if (S.vista !== 'mapa') { location.hash = '#parada/' + D.paradas[i][0]; return; }
    const f = fichaParada(D.paradas[i][0], true); panel.innerHTML = f.html; panel.scrollTop = 0; mapa.mostrar([], [{ ...par(i), g: 1, color: mapa.col.calor, t: f.p[1] }], false);
  };

  const SUB = [['Vía a El Encano', [['Cabecera de El Encano', 7100], ['El Puerto', 7500], ['Santa Clara', 7300], ['Santa Rosa', 7700], ['Mojondinoy', 10600], ['Casapamba', 7500], ['Carrizo', 8100], ['Motilón', 9600], ['Romerillo', 11900]]],
    ['Santa Bárbara y Catambuco', [['Río Bobo', 3500], ['Cruz de Amarillo', 4500], ['La Victoria', 5500], ['Represa Río Bobo', 5700], ['Santa Bárbara', 6900], ['Jurado', 7300], ['Casanare Bajo', 7500], ['Casanare Alto', 8000], ['San Gabriel', 7800], ['El Socorro', 7900], ['El Carmen', 8400], ['La Concepción', 7500], ['Concepción Alto', 7700], ['Los Ángeles', 6900], ['Punto La Variante', 7500], ['Punto Las Iglesias', 7000], ['La Esperanza', 8800], ['San Martín', 7800], ['Las Encinas', 8100], ['Cerotal', 8100], ['Sector Divino Niño', 9500], ['San Antonio', 6300], ['San Isidro', 6600], ['La Marqueza', 2700]]],
    ['Otros corregimientos', [['Genoy', 2700], ['La Caldera', 7000], ['La Laguna', 2700], ['Cabrera', 2700], ['Mapachico', 3200], ['Morasurco, vereda Tosohabi', 2800], ['Mocondino', 4800], ['Catambuco', 2700]]]];
  V.info = () => {
    const hoy = new Date(), F = [hoy.getFullYear(), hoy.getFullYear() + 1].flatMap(a => Object.entries(M.festivos(a)).map(([k, n]) => [new Date(a, k / 100 | 0, k % 100, 23), n])).filter(x => x[0] >= hoy).sort((a, b) => a[0] - b[0]).slice(0, 8), pesos = n => '$' + n.toLocaleString('es-CO');
    panel.innerHTML = `<div class="bloque"><h1>Información</h1></div><div class="bloque" style="padding-top:0"><div class="tarifa"><p>Pasaje urbano</p><strong>$2.700</strong><p>El mismo valor todos los días, también domingos y festivos.</p><p>Decreto 0302 de 2025, vigente desde el 1 de enero de 2026.</p></div>
      ${hoy.getFullYear() > 2026 ? '<p class="alerta" style="margin-top:8px">Esta tarifa es de 2026 y suele cambiar en enero. Confirma el valor actual en el aviso que lleva cada bus.</p>' : hoy.getMonth() === 11 ? '<p class="alerta" style="margin-top:8px">La tarifa suele cambiar en enero. Al preparar esta app aún no se conocía la de 2027.</p>' : ''}</div>
      <section class="seccion"><h2>Para viajar</h2><ul class="lista"><li>Lleva efectivo. El pago con tarjeta empezó como piloto en 50 buses en abril de 2024 y no pudimos confirmar si ya funciona en toda la flota.</li><li>Si cambias de bus, cuenta con pagar otro pasaje.</li><li>Las rutas con E (estratégicas) atraviesan la ciudad por los ejes principales; las rutas con C (complementarias) llegan a los demás barrios.</li><li>No hay una frecuencia oficial por ruta. En todo el sistema, el intervalo registrado por la Alcaldía iba de 3,5 a 20 minutos (2022-2023).</li><li>Del 2 al 7 de enero, durante el Carnaval de Negros y Blancos, puede haber desvíos en el centro.</li></ul></section>
      <section class="seccion"><h2>Pasajes a corregimientos</h2><p class="nota" style="margin-bottom:12px">Servicio suburbano, por persona y trayecto desde Pasto. Decreto 014 del 28 de enero de 2026. El Decreto 0024 del 6 de febrero lo modificó en parte y no pudimos consultar qué valores cambió.</p>${SUB.map(g => `<details><summary>${g[0]}</summary><div><table class="precios"><tbody>${g[1].map(x => `<tr><td>${x[0]}</td><td>${pesos(x[1])}</td></tr>`).join('')}</tbody></table></div></details>`).join('')}</section>
      <section class="seccion"><h2>Próximos festivos</h2><p class="nota">Estos días rige el horario de domingo.</p><ul class="lista">${F.map(x => `<li>${x[0].toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}: ${x[1]}</li>`).join('')}</ul></section>
      <section class="seccion texto"><h2>Contacto</h2><ul class="lista"><li>AVANTE SETP: CAM Anganoy, Los Rosales II. Lunes a viernes de 8:00 a. m. a 12:00 m. y de 2:00 a 6:00 p. m.</li><li><a href="mailto:notificaciones@avante.gov.co">notificaciones@avante.gov.co</a></li><li>Superintendencia de Transporte, quejas: <a href="tel:018000915615">01 8000 915 615</a></li><li>Emergencias: <a href="tel:123">123</a></li></ul></section>
      <section class="seccion texto fin"><h2>De dónde salen los datos</h2><p>Rutas, paraderos y horarios provienen de RUTI, la app oficial de AVANTE, recopilados por el proyecto abierto ColombiaTransit con corte al 22 de diciembre de 2026. Algunas salidas de madrugada de C15, E1 y E5 vienen de Cootranur. Calles, barrios y lugares: © colaboradores de OpenStreetMap, licencia ODbL.</p><p>Las direcciones se ubican por el cruce de calles de OpenStreetMap, no por la puerta exacta. Comparamos cuatro rutas con las láminas publicadas por AVANTE en 2024. Los horarios de E1, E2 y C14 coinciden. La mayoría de los paraderos también, con algunos nombres distintos y un tramo diferente en la C1. Las otras 21 rutas no se compararon.</p><p>Esta app no es oficial. No usa internet, así que no se entera de desvíos ni cambios posteriores a esa fecha. Tus rutas guardadas se quedan en este dispositivo.</p></section>`;
    mapa.mostrar([], []);
  };

  /* ---------- teclado del celular ---------- */
  let alto = innerHeight, ancho = innerWidth;
  function teclado() {
    if (innerWidth !== ancho) { ancho = innerWidth; alto = innerHeight; } // giró la pantalla
    alto = Math.max(alto, innerHeight);
    // al tocar un resultado el campo pierde el foco antes del clic: si la pantalla se reacomodara ahí, el toque se perdería.
    // Por eso el modo se quita solo cuando la ventana recupera su alto.
    const q = document.activeElement, abierto = innerHeight < alto * .78;
    if (!abierto) app.classList.remove('teclado'); else if (q && q.id === 'q') app.classList.add('teclado');
  }
  addEventListener('resize', teclado); document.addEventListener('focusin', teclado);

  /* ---------- navegación ---------- */
  function mostrar() {
    app.classList.remove('teclado');
    const [v, ...resto] = location.hash.slice(1).split('/'), arg = resto.join('/'), vista = V[v] ? v : 'viajar', cambio = S.vista !== vista || S.arg !== arg;
    S.vista = vista; S.arg = arg; app.dataset.vista = vista; $('#mira').hidden = vista !== 'senalar';
    const act = { viaje: 'viajar', elegir: 'viajar', senalar: 'viajar', ruta: 'rutas', parada: 'mapa' }[vista] || vista;
    document.querySelectorAll('#nav a').forEach(a => a.hash === '#' + act ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    V[vista](arg); if (cambio) { panel.scrollTop = 0; if (vista !== 'elegir') panel.focus({ preventScroll: true }); }
    const h = panel.querySelector('h1'); document.title = (vista === 'viajar' ? '' : (h ? h.textContent + ', ' : '')) + 'Rutas Pasto';
  }
  addEventListener('hashchange', mostrar);
  panel.addEventListener('click', e => {
    const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
    if ('volver' in d) { e.preventDefault(); if (history.length > 1) history.back(); else location.hash = '#viajar'; }
    else if (d.ir) location.hash = d.ir;
    else if ('cambiar' in d) { [S.desde, S.hasta] = [S.hasta, S.desde]; S.res = null; mostrar(); }
    else if (d.opcion) { S.abierta = +d.opcion; const y = panel.scrollTop; mostrar(); panel.scrollTop = y; panel.querySelector(`[data-opcion="${d.opcion}"]`).focus({ preventScroll: true }); }
    else if (d.luego) { [S.fecha, S.hora] = d.luego.split(' '); S.cuando = 'otro'; buscarViaje(); }
    else if (d.filtro) { S.filtro = d.filtro; panel.querySelectorAll('[data-filtro]').forEach(x => x.setAttribute('aria-pressed', x === b)); V.rutas.pinta(); }
    else if (d.sentido) { S.sentido = +d.sentido; const y = panel.scrollTop; mostrar(); panel.scrollTop = y; panel.querySelector(`[data-sentido="${d.sentido}"]`).focus({ preventScroll: true }); }
    else if (d.fav) { const ya = favs.includes(d.fav); favs = ya ? favs.filter(x => x !== d.fav) : [...favs, d.fav]; guardar('favs', favs); b.setAttribute('aria-pressed', !ya); avisar(ya ? `Quitaste la ${d.fav} de tus rutas` : `Guardaste la ${d.fav} en tus rutas`); }
    else if (d.gps) gps((la, lo) => elegir(d.gps, { n: 'Tu ubicación', la, lo, t: 'Tu ubicación' }));
    else if (d.punto) { const c = mapa.centro(), z = zona({ ...c, n: '' }); elegir(d.punto, { n: z ? 'Punto ' + z.slice(2).replace(/&amp;/g, '&').replace(/&#39;/g, "'") : 'Punto en el mapa', ...c, t: 'Punto en el mapa' }); }
    else if (d.usar && S.sitioParada) { const s = S.sitioParada; S[d.usar] = { n: s.n, la: s.la, lo: s.lo, t: s.t, ps: s.ps }; S.res = null; const otro = d.usar === 'desde' ? 'hasta' : 'desde'; if (S[otro]) buscarViaje(); else location.hash = '#elegir/' + otro; }
  });
  panel.addEventListener('change', e => { if (e.target.id === 'cuando') { S.cuando = e.target.value; S.res = null; mostrar(); } else if (e.target.id === 'fecha') { S.fecha = e.target.value; S.res = null; } else if (e.target.id === 'hora') { S.hora = e.target.value; S.res = null; } });
  $('#m-mas').onclick = () => mapa.zoom(1.5); $('#m-menos').onclick = () => mapa.zoom(1 / 1.5); $('#m-gps').onclick = () => gps((la, lo) => mapa.centrar(la, lo, .5));
  mostrar();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !location.hostname.endsWith('.invalid')) navigator.serviceWorker.register('sw.js').catch(() => { /* sin SW la app sigue funcionando */ });
})();
