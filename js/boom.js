'use strict';
/* Pirotecnia Boom · tienda (rediseño). Datos, precios, mínimos, descuentos y pedidos salen del sistema (Supabase). */
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const PRODUCCION = /(^|\.)pirotecniaboom\.com\.ar$/.test(location.hostname);
const sb = window.supabase.createClient(LOCAL ? location.origin : 'https://ounzsqhxzdluqkcszkes.supabase.co', 'sb_publishable_g5SGDg6taIq-O8-skchu0w_Zk1Ze1_W', { auth: { persistSession: true, storageKey: 'pb_tienda' } });
const $ = s => document.querySelector(s), all = s => Array.from(document.querySelectorAll(s));
const I = n => ICONS[n] || '';
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const money = n => '$ ' + nf.format(Math.round(Number(n || 0) * 100) / 100);
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const soloNum = s => String(s ?? '').replace(/\D/g, '');

/* ---------- Estado ---------- */
let LISTA = 'MAYORISTA', T = {}, PROD = [], CATORD = {}, CACHE = {};
let selected = 'Todo', term = '', sort = 'normal', slide = 0, step = {}, draft = {}, stack = [], overlay = null, ultimo = null, enviando = false;
let NUEVO = null, ESTRELLAS = 0, OP = null, OP_TODAS = false, beforeFocus = null, timeout, heroTimer;
const panel = $('#panel'), scrollbox = $('#scroll'), live = $('#toast');
const esMin = () => LISTA === 'MINORISTA';
const titulo = () => esMin() ? 'Minorista' : 'Mayorista';

/* Un carrito por lista: cambiar de modalidad no mezcla productos ni pierde lo elegido */
let CARROS = { MAYORISTA: {}, MINORISTA: {} };
try {
  const g = JSON.parse(localStorage.getItem('pb_carros') || 'null');
  if (g && typeof g === 'object') CARROS = { MAYORISTA: g.MAYORISTA || {}, MINORISTA: g.MINORISTA || {} };
  else { const viejo = JSON.parse(localStorage.getItem('pb_carro') || '{}'); if (viejo && typeof viejo === 'object') CARROS.MAYORISTA = viejo; }
} catch (e) { }
const carro = () => CARROS[LISTA];
const guardar = () => { try { localStorage.setItem('pb_carros', JSON.stringify(CARROS)); } catch (e) { } };

/* ---------- Reglas comerciales (las mismas que aplica el servidor) ---------- */
const minimo = () => Number(esMin() ? T.minimo_minorista : T.minimo_mayorista) || 0;
const ofEnMinimo = () => !esMin() && !!T.minimo_mayorista_incluye_ofertas;
const descuentos = () => ((T.descuentos_listas || {})[LISTA] || []).map(d => ({ desde: Number(d.desde), pct: Number(d.porcentaje) })).sort((a, b) => a.desde - b.desde);
const plazo = () => Number(T.plazo_horas) || 48;
const prod = id => PROD.find(x => x.producto_id == id);
function totales() {
  let fin = 0, finDto = 0, cant = 0; const lines = [];
  for (const [id, q] of Object.entries(carro())) {
    const p = prod(id); if (!p) continue;
    const f = q * Number(p.precio_neto) * (1 + Number(p.iva_pct) / 100);
    fin += f; cant += q; if (!p.es_oferta) finDto += f;
    lines.push({ p, q, sum: f });
  }
  const d = descuentos().filter(x => finDto >= x.desde).pop(), pct = d ? d.pct : 0;
  const descuento = finDto * pct / 100, base = ofEnMinimo() ? fin : finDto;
  return { lines, cant, fin, finDto, ofertas: fin - finDto, pct, descuento, total: fin - descuento, base, falta: Math.max(0, minimo() - base), sinStock: lines.some(l => l.p.sin_stock) };
}

/* ---------- Utilidades de interfaz ---------- */
function boton(accion, texto, icono = '', cls = 'btn', id = '', extra = '') {
  return '<button type="button" class="' + cls + '" data-do="' + accion + '" data-id="' + esc(id) + '" ' + extra + '>' + I(icono) + texto + '</button>';
}
const enlace = (url, texto, icono = '', cls = 'btn outline') => '<a class="' + cls + '" href="' + esc(url) + '" rel="noopener" target="_blank">' + I(icono) + texto + '</a>';
const callout = (s, cls = '') => '<div class="callout ' + cls + '">' + s + '</div>';
const par = (a, b, cls = '') => '<div class="pair ' + cls + '"><span>' + a + '</span><strong>' + b + '</strong></div>';
function aviso(msg) {
  clearTimeout(timeout);
  const el = panel.open && $('#dialog-note') ? $('#dialog-note') : live;
  el.textContent = msg; el.hidden = false;
  timeout = setTimeout(() => { el.hidden = true; live.hidden = true; }, 2800);
}
const wa = () => soloNum(T.whatsapp);
const telLindo = () => { const n = wa(); const m = n.match(/^54(9?)(\d{3})(\d{3})(\d{4})$/); return m ? '+54 ' + m[2] + ' ' + m[3] + ' ' + m[4] : (T.whatsapp || ''); };
const waLink = txt => 'https://wa.me/' + wa() + (txt ? '?text=' + encodeURIComponent(txt) : '');
const waSaludo = () => waLink(DIS.contact.message || DIS_BASE.contact.message);
const direccion = () => String(T.direccion || 'Av. 17 de Junio y Fronterizos').replace(/^Av\.?\s/i, 'Av. ').replace(/ de junio/i, ' de Junio');
const pid = () => T.google_place_id ? encodeURIComponent(T.google_place_id) : '';
const destino = () => encodeURIComponent((T.nombre || 'Pirotecnia Boom') + ', ' + direccion() + ', Salta Capital, Salta, Argentina');
const linkLlegar = () => 'https://www.google.com/maps/dir/?api=1&destination=' + destino() + (pid() ? '&destination_place_id=' + pid() : '');
const linkMaps = () => 'https://www.google.com/maps/search/?api=1&query=' + destino() + (pid() ? '&query_place_id=' + pid() : '');
const instagram = () => !T.instagram ? '' : /^https?:/.test(T.instagram) ? T.instagram : 'https://www.instagram.com/' + String(T.instagram).replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '') + '/';

/* Presentación real de venta: en Mayorista el display; en Minorista la unidad o el texto de precio cargado en el sistema */
function presentacion(p) {
  if (!esMin()) return p.display ? 'Display ' + String(p.display).replace(/x/i, '×') : 'Por unidad';
  if (p.precio_por && !/^unitari/i.test(p.precio_por)) return 'Precio por ' + String(p.precio_por).toLowerCase().replace(/x(\d)/, '× $1');
  return 'Por unidad';
}
const foto = p => p.fotos && p.fotos[0] ? '<img src="' + esc(p.fotos[0]) + '" alt="' + esc(p.nombre) + '" loading="lazy">' : '<img class="nofoto" src="img/logo.png" alt="" loading="lazy">';
const catsDe = p => p.cats || [p.categoria];

/* ---------- Carga de datos del sistema ---------- */
async function cargar() {
  if (CACHE[LISTA]) { PROD = CACHE[LISTA].prod; CATORD = CACHE[LISTA].catord; T = CACHE[LISTA].t; return true; }
  const r = await Promise.all([sb.rpc('datos_tienda'), sb.rpc('catalogo_lista', { p_codigo: LISTA }), sb.rpc('catalogo_detalle'), sb.rpc('catalogo_display'), sb.rpc('catalogo_bajo_impacto'), sb.rpc('catalogo_no_salta'), sb.rpc('catalogo_bulto'), sb.rpc('catalogo_cat2'), sb.rpc('catalogo_precio_por')]);
  const [{ data: t }, { data: p, error }, { data: ex }, { data: dsp }, { data: bim }, { data: nsa }, { data: dpb }, { data: ct2 }, { data: ppo }] = r;
  if (error || !p) return false;
  const r2 = n => Math.round(Number(n) * 100) / 100;
  // Precios siempre finales (IVA incluido)
  p.forEach(x => { if (x.muestra_iva_aparte) { const k = 1 + Number(x.iva_pct) / 100; x.precio = r2(Number(x.precio) * k); if (x.precio_anterior) x.precio_anterior = r2(Number(x.precio_anterior) * k); x.muestra_iva_aparte = false; } });
  const D = new Map((dsp || []).map(x => [x.producto_id, x.display])), BI = new Set((bim || []).map(x => x.producto_id)), NS = new Set((nsa || []).map(x => x.producto_id));
  const DPB = new Map((dpb || []).map(x => [x.producto_id, x.displays_por_bulto])), C2 = new Map((ct2 || []).map(x => [x.producto_id, x])), PPO = new Map((ppo || []).map(x => [x.producto_id, x.texto])), X = new Map((ex || []).map(x => [x.producto_id, x]));
  const catord = {};
  p.forEach(q => {
    q.precio_por = PPO.get(q.producto_id) || null; q.cats = [q.categoria]; catord[q.categoria] = q.categoria_orden;
    const c2 = C2.get(q.producto_id); if (c2 && c2.categoria !== q.categoria) { q.cats.push(c2.categoria); catord[c2.categoria] = c2.categoria_orden; }
    q.displays_por_bulto = DPB.get(q.producto_id) || null; q.display = D.get(q.producto_id) || null; q.bajo_impacto = BI.has(q.producto_id); q.no_salta = NS.has(q.producto_id);
    const x = X.get(q.producto_id); if (x) { q.video_url = x.video_url; q.info_adicional = x.info_adicional; }
  });
  CACHE[LISTA] = { prod: p, catord, t: t || {} };
  PROD = p; CATORD = catord; T = t || {};
  // Saca del carrito lo que ya no está en esta lista o quedó sin stock
  for (const k of Object.keys(carro())) { const q = prod(k); if (!q || q.sin_stock) delete carro()[k]; }
  guardar();
  return true;
}

/* ---------- Encabezado, accesos, condiciones y categorías ---------- */
function categorias() {
  const cs = [...new Set(PROD.flatMap(catsDe))].sort((a, b) => (CATORD[a] ?? 999) - (CATORD[b] ?? 999) || a.localeCompare(b, 'es'));
  const l = ['Todo', ...(PROD.some(x => x.es_oferta) ? ['Ofertas'] : []), ...cs];
  const cfg = (DIS.cats || []).filter(c => c && c.key);
  if (!cfg.length) return l;
  const pos = new Map(cfg.map((c, i) => [c.key, i])), oculta = new Set(cfg.filter(c => c.active === false && c.key !== 'Todo').map(c => c.key));
  const fijas = l.filter(c => c === 'Todo' || c === 'Ofertas'), resto = l.filter(c => c !== 'Todo' && c !== 'Ofertas' && (!oculta.has(c) || c === selected));
  return [...fijas, ...resto.map((c, i) => [c, i]).sort((a, b) => (pos.has(a[0]) ? pos.get(a[0]) : 1000 + a[1]) - (pos.has(b[0]) ? pos.get(b[0]) : 1000 + b[1])).map(x => x[0])];
}
const nombreCat = c => { const x = (DIS.cats || []).find(k => k && k.key === c); return x && x.label ? x.label : c; };
function pintarAccesos() {
  const html = (DIS.menu || []).filter(m => m && m.active !== false && m.label).map(m => m.dest === 'link' ? (disUrl(m.url) ? '<a class="nav-entry" href="' + esc(disUrl(m.url)) + '" target="_blank" rel="noopener">' + I(m.icon || 'external-link') + '<span>' + esc(m.label) + '</span></a>' : '') : boton(m.dest === 'cat' ? 'cat' : m.dest, '<span>' + esc(m.label) + '</span>', m.icon || '', 'nav-entry', m.target || '')).join('');
  all('.direct-links').forEach(nav => { nav.innerHTML = html; nav.hidden = !html; });
}
function tamBuscador() { const s = $('.search'); if (s) $('#search').placeholder = DIS.brand.search ? DIS.brand.search : s.clientWidth < 242 ? 'Buscar productos' : 'Buscar por nombre o código'; }
function pintarModo() {
  all('.mode').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === LISTA)));
  const m = minimo();
  $('#mintext').textContent = m ? 'Mínimo ' + money(m) : 'Sin compra mínima';
  $('#minnote').textContent = m ? (ofEnMinimo() ? 'Las ofertas cuentan para el mínimo.' : 'Las ofertas no cuentan para el mínimo.') : '';
  const ds = descuentos();
  $('#terms').innerHTML = '<div><h3>' + titulo() + ' · ' + esc(esMin() ? DIS.catalog.min : DIS.catalog.may) + '</h3>' +
    (m ? '<p>Compra mínima: <b>' + money(m) + '</b>' + (ofEnMinimo() ? ', incluyendo los productos en oferta.' : ', sin contar los productos en oferta.') + '</p>' : '') +
    (ds.length ? '<p>El descuento se calcula sobre los productos sin oferta. Se aplica un solo tramo, el más alto que alcances. Las ofertas tienen precio final y no reciben descuento.</p>' : '<p>Esta lista no tiene descuentos por monto.</p>') + '</div>' +
    (ds.length ? '<div class="scales">' + ds.map(d => '<div><small>Desde ' + money(d.desde) + '</small><b>' + nf.format(d.pct) + '% de descuento</b></div>').join('') + '</div>' : '') +
    (T.leyenda ? '<p class="reservation">' + I('truck') + ' ' + esc(T.leyenda) + '</p>' : '') +
    '<p class="reservation">' + I('clock') + ' Al registrar el pedido, el precio queda reservado por ' + plazo() + ' horas. El stock, el pago y la entrega se confirman por WhatsApp.</p>';
  const cs = categorias(); if (selected !== 'Todo' && !cs.includes(selected)) cs.push(selected);
  $('#cats').innerHTML = cs.map(c => boton('cat', esc(nombreCat(c)), c === 'Ofertas' ? 'flame' : '', 'chip', c, 'aria-pressed="' + (c === selected) + '"')).join('');
  requestAnimationFrame(catsVisibility);
}
function catsVisibility() {
  const c = $('#cats');
  $('#morecats').hidden = false;
  $('#morecats').disabled = c.scrollLeft >= c.scrollWidth - c.clientWidth - 2;
  $('#prevcats').disabled = c.scrollLeft <= 1;
  c.classList.toggle('fade-left', c.scrollLeft > 1);
  c.classList.toggle('fade-right', c.scrollWidth - c.clientWidth - c.scrollLeft > 2);
}
function mostrarChip() {
  const bar = $('#cats'), chip = bar.querySelector('[aria-pressed=true]'); if (!chip) return;
  const a = bar.getBoundingClientRect(), b = chip.getBoundingClientRect();
  if (b.left < a.left || b.right > a.right) bar.scrollLeft += b.left - a.left - (a.width - b.width) / 2;
}
/* Rueda del mouse y trackpad: mueven la fila; en los extremos sigue la página. No se toca Ctrl/Cmd + rueda. */
function moverCategorias(ev) {
  if (ev.ctrlKey || ev.metaKey || ev.defaultPrevented) return;
  const bar = $('#cats'), max = Math.max(0, bar.scrollWidth - bar.clientWidth); if (!max) return;
  const d = Math.abs(ev.deltaX) >= Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY;
  const u = ev.deltaMode === 1 ? 34 : ev.deltaMode === 2 ? bar.clientWidth : 1;
  const next = Math.max(0, Math.min(max, bar.scrollLeft + d * u));
  if (Math.abs(next - bar.scrollLeft) < .5) return;
  ev.preventDefault(); bar.scrollLeft = next; catsVisibility();
}
function pintarContacto() {
  const n = wa();
  $('#top-tel').textContent = n ? n.replace(/^54(9?)(\d{3})(\d{3})(\d{4})$/, '$2 $3 $4') : '';
  $('#top-wa').href = $('#dock-wa').href = $('#foot-wa').href = waSaludo();
  $('#loc-wa').href = waSaludo(); $('#loc-tel').textContent = telLindo(); $('#loc-wa').setAttribute('aria-label', 'WhatsApp ' + telLindo());
  $('#foot-ig').hidden = !instagram(); if (instagram()) $('#foot-ig').href = instagram();
  $('#dir-calle').textContent = direccion();
  $('#como-llegar').href = rutaCentral(); $('#abrir-maps').href = linkMaps();
  if (!$('#mapa').dataset.ok) {
    $('#mapa').dataset.ok = '1';
    const src = T.google_cid ? 'https://maps.google.com/maps?cid=' + encodeURIComponent(T.google_cid) + '&output=embed' : 'https://maps.google.com/maps?q=' + destino() + '&output=embed';
    $('#mapa').innerHTML = '<iframe src="' + src + '" title="Mapa de Google con la ubicación de Pirotecnia Boom en Salta Capital" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>';
  }
}

/* ---------- Banners (Diseño de Página): uno por vez, cada uno con sus segundos ---------- */
let SLIDES = [], heroVisible = true;
const heroCls = () => $('#hero');
const segundos = s => { const n = Math.round(Number(s && s.secs)); return n >= 2 && n <= 120 ? n : 7; };
/* La animación del logo pesa ~4,5 MB: arranca con el primer cuadro fijo y se carga cuando el catálogo ya está en pantalla */
let animLogo = false;
function cargarAnimLogo() {
  if (animLogo || matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData)) return;
  const sky = new Image(), kid = new Image(); let n = 0;
  const listo = () => { if (++n < 2) return; animLogo = true; all('.banner-logo .boom-scene').forEach(s => { s.classList.add('anim'); const im = s.querySelector('img'); if (im) im.src = 'img/boom.webp'; }); };
  sky.onload = kid.onload = listo; sky.src = 'img/cielo.webp'; kid.src = 'img/boom.webp';
}
function programarAnimLogo() { if (!(DIS.banners || []).some(b => b && b.kind === 'logo' && b.active !== false)) return; const go = () => setTimeout(() => { if (window.requestIdleCallback) requestIdleCallback(cargarAnimLogo, { timeout: 2500 }); else cargarAnimLogo(); }, 1200); if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true }); }
function bannerLogo(b, i, n) {
  const sl = esc(b.slogan || DIS.brand.slogan || 'FESTEJE SEGURO');
  return '<div class="banner banner-logo" role="group" aria-roledescription="diapositiva" aria-label="' + (i + 1) + ' de ' + n + '"><div class="boom-scene' + (animLogo ? ' anim' : '') + '"><div class="loopStage"><img src="img/' + (animLogo ? 'boom.webp' : 'boom-0.webp') + '" alt="' + esc(b.alt || 'Pirotecnia Boom · Festeje seguro') + '"' + (i ? ' loading="lazy"' : '') + ' decoding="async">' +
    '<svg class="boom-sign" viewBox="0 0 324 34" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="#ffce39" d="M10 15L18 2H324L314 33H0Z"/><text text-anchor="middle" x="162" y="26" font-size="' + (sl.length > 18 ? Math.max(14, Math.round(23 * 18 / sl.length)) : 23) + '" font-weight="900" font-style="italic" font-family="Arial, sans-serif" fill="#690b1b">' + sl + '</text></svg></div></div></div>';
}
function bannerBoton(s) {
  if (!s.b || !s.cta || s.act === 'none') return '';
  if (s.act === 'link') { const u = disUrl(s.url); return u ? enlace(u, esc(s.cta), '', 'btn gold') : ''; }
  return boton(s.act, esc(s.cta), '', 'btn gold', s.id || '');
}
function bannerNormal(s, i, n) {
  const pos = { top: '50% 10%', bottom: '50% 90%', left: '15% 50%', right: '85% 50%' }[s.align] || '';
  const estilo = (s.fit ? 'object-fit:contain;' : '') + (pos ? 'object-position:' + pos + ';' : '');
  const img = '<img src="' + esc(s.img || 'img/local.webp') + '" alt="' + esc(s.img ? s.alt : 'Local de Pirotecnia Boom en Salta Capital') + '"' + (i ? ' loading="lazy"' : '') + (estilo ? ' style="' + estilo + '"' : '') + '>';
  const pic = s.mobile ? '<picture><source media="(max-width: 640px)" srcset="' + esc(s.mobile) + '">' + img + '</picture>' : img;
  if (s.art) return '<div class="banner banner-art" role="group" aria-roledescription="diapositiva" aria-label="' + (i + 1) + ' de ' + n + '">' + (s.act && s.act !== 'none' ? '' : '') + pic + '</div>';
  return '<div class="banner" role="group" aria-roledescription="diapositiva" aria-label="' + (i + 1) + ' de ' + n + '">' +
    '<div class="hero-image' + (s.auto ? ' sample-photo' : s.img ? ' custom-photo' : '') + '">' + pic + '</div>' +
    '<div class="hero-copy"><div class="hero-over">' + I(s.icon) + ' ' + esc(s.k) + '</div><h1>' + s.t + '</h1>' + (s.p ? '<p>' + esc(s.p) + '</p>' : '') + bannerBoton(s) + '</div></div>';
}
function armarSlides() {
  const c = DIS.carousel || {};
  const conFoto = PROD.filter(x => x.fotos && x.fotos[0] && !x.sin_stock);
  const orden = (a, b) => (b.destacado - a.destacado) || (b.es_oferta - a.es_oferta) || a.nombre.localeCompare(b.nombre, 'es');
  const guia = [...conFoto].sort(orden)[0], cs = categorias();
  let lista = c.active === false ? [] : (DIS.banners || []).filter(b => b && b.active !== false);
  if (c.pin) { const lg = lista.find(b => b.kind === 'logo') || (DIS.banners || []).find(b => b && b.kind === 'logo'); if (lg) lista = [lg, ...lista.filter(b => b !== lg)]; }
  SLIDES = lista.map(b => {
    const secs = b.seconds || c.seconds;
    if (b.kind === 'logo') return { logo: true, b, k: b.label || 'Logo animado', secs };
    let img = '', alt = '', auto = false;
    if (b.act === 'cat') {
      if (!cs.includes(b.target)) return null;
      const grupo = String(b.cats || b.target).split(',').map(x => x.trim()).filter(Boolean);
      const f = conFoto.filter(x => grupo.includes(x.categoria)).sort(orden)[0];
      if (b.photo === 'auto') { if (!f) return null; img = f.fotos[0]; alt = f.nombre; auto = true; }
    } else if (b.photo === 'auto' && guia) { img = guia.fotos[0]; alt = guia.nombre; auto = true; }
    if (b.photo && b.photo !== 'auto') { img = disFoto(b.photo); alt = b.alt || b.title || b.label || ''; }
    return { b, k: b.label || '', icon: b.icon || 'sparkles', t: disRico(b.title), p: b.description || '', cta: b.cta || '', act: b.act || 'none', id: b.act === 'cat' || b.act === 'go' ? b.target : '', url: b.url,
      img, alt, auto, mobile: disFoto(b.mobile), fit: !!b.fit, align: b.align, art: !!b.art && !!img, secs };
  }).filter(Boolean);
  const n = SLIDES.length, h = heroCls();
  $('#slides').innerHTML = SLIDES.map((s, i) => s.logo ? bannerLogo(s.b, i, n) : bannerNormal(s, i, n)).join('');
  $('#dots').innerHTML = SLIDES.map((s, i) => '<button aria-label="' + esc(s.k) + '" data-do="dot" data-id="' + i + '"><span></span></button>').join('');
  h.classList.toggle('fx-fade', c.effect === 'fade'); h.classList.toggle('fx-slide', c.effect === 'slide');
  h.classList.toggle('solo', n < 2); h.classList.toggle('sin-flechas', c.arrows === false); h.classList.toggle('sin-puntos', c.dots === false);
  h.classList.toggle('con-progreso', !!c.progress && n > 1 && c.auto !== false && !c.pin);
  h.classList.toggle('intro-logo', !!(SLIDES[0] && SLIDES[0].logo));
  slide = c.pin ? 0 : Math.min(slide, Math.max(0, n - 1)); pintarSlide(); autoSlide();
}
function pintarSlide() {
  Array.from($('#slides').children).forEach((el, i) => { el.inert = i !== slide; el.setAttribute('aria-hidden', String(i !== slide)); });
  Array.from($('#dots').children).forEach((d, i) => d.setAttribute('aria-pressed', String(i === slide)));
  const h = heroCls(); if (h) h.classList.toggle('intro-visible', !!(SLIDES[slide] && SLIDES[slide].logo));
}
/* Un solo temporizador. Cada banner espera su tiempo completo; al tocar flechas, puntos o deslizar, se reprograma una sola vez.
   Se frena si la página no se ve, si el carrusel está fuera de pantalla, con el mouse encima o con una ventana abierta. */
function carruselQuieto() { const h = heroCls(); return !h || h.hidden || document.hidden || !heroVisible || panel.open || h.matches(':hover,:focus-within'); }
function autoSlide() {
  clearTimeout(heroTimer); heroTimer = null;
  const c = DIS.carousel || {}, h = heroCls(), bar = h && h.querySelector('.hero-progress i');
  if (bar) { bar.style.transition = 'none'; bar.style.width = '0'; }
  if (c.auto === false || c.pin || SLIDES.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches || carruselQuieto()) return;
  const ms = segundos(SLIDES[slide]) * 1000;
  if (bar) requestAnimationFrame(() => { bar.style.transition = 'width ' + ms + 'ms linear'; bar.style.width = '100%'; });
  heroTimer = setTimeout(() => { heroTimer = null; if (carruselQuieto()) return; slide = (slide + 1) % SLIDES.length; pintarSlide(); autoSlide(); }, ms);
}
function moverSlide(d, abs) { if (!SLIDES.length) return; slide = abs ? Math.max(0, Math.min(SLIDES.length - 1, d)) : (slide + d + SLIDES.length) % SLIDES.length; pintarSlide(); autoSlide(); }
function prepararCarrusel() {
  const h = heroCls(); if (!h) return;
  h.insertAdjacentHTML('beforeend', '<div class="hero-progress" aria-hidden="true"><i></i></div>');
  ['mouseleave', 'focusout'].forEach(ev => h.addEventListener(ev, () => setTimeout(() => { if (!heroTimer) autoSlide(); }, 0)));
  ['mouseenter', 'focusin'].forEach(ev => h.addEventListener(ev, () => { clearTimeout(heroTimer); heroTimer = null; }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(heroTimer); heroTimer = null; } else autoSlide(); });
  panel.addEventListener('close', () => autoSlide());
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { heroVisible = es.some(e => e.isIntersecting); if (heroVisible) { if (!heroTimer) autoSlide(); } else { clearTimeout(heroTimer); heroTimer = null; } }, { threshold: .25 }).observe(h);
  h.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (e.target.closest('input,textarea,select')) return; e.preventDefault(); moverSlide(e.key === 'ArrowRight' ? 1 : -1); } });
}

/* ---------- Fondo de fuegos (v6) ---------- */
function bloom(petals, offset, colors = ['#f24b43', '#fdac14', '#0788d9', '#ec327f', '#9348dc']) {
  let lines = '', dots = '';
  for (let i = 0; i < petals; i++) {
    const a = i * 360 / petals + offset, end = 65 + (i * 37) % 31, start = 15 + (i * 13) % 24, tint = colors[(Math.floor(i / 3) + i % 2) % colors.length];
    lines += '<g stroke="' + tint + '" transform="rotate(' + a + ')"><path d="M0 -' + start + ' Q1 -' + (end * .72) + ' 3 -' + (end - 9) + '"/><path d="M3 -' + (end - 4) + ' l0 -3"/></g>';
    dots += '<circle fill="' + tint + '" cx="0" cy="-' + (end + 2) + '" r="' + (i % 3 ? 1.6 : 2.4) + '" transform="rotate(' + (a + 7) + ')"/>';
  }
  return '<svg class="bloom" viewBox="-105 -105 210 210" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-linecap="round" stroke-width="2.15">' + lines + '</g><g fill="currentColor">' + dots + '<path d="M0 -14Q2 -2 14 0Q2 2 0 14Q-2 2 -14 0Q-2 -2 0 -14"/></g></svg>';
}
function pintarFondo() {
  const blooms = bloom(32, 12) + bloom(22, 8), sky = ['#ffe05d', '#67efff', '#ff8ec3', '#fffcd1', '#feaa44'];
  $('.brand-pattern').innerHTML = '<div class="lights">' + blooms + '</div><div class="lights">' + blooms + '</div><div class="skyline">' + bloom(26, 4) + bloom(21, 5) + '</div>';
  $('.section-head').insertAdjacentHTML('beforeend', '<div class="ghostbrand" aria-hidden="true">' + bloom(19, 30) + '<img alt="" src="img/logo.png">' + bloom(24, 23) + '</div>');
  $('#hero').insertAdjacentHTML('beforeend', '<div class="hero-glow" aria-hidden="true">' + bloom(34, 10, sky) + bloom(20, 18, sky) + '</div>');
}
let timerLuz;
function celebrar() {
  const el = $('.brand-pattern'); if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.classList.remove('lit'); void el.offsetWidth; el.classList.add('lit');
  clearTimeout(timerLuz); timerLuz = setTimeout(() => el.classList.remove('lit'), 1500);
}

/* ---------- Catálogo ---------- */
const LIMITE = 9999;
const ytId = u => (String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/) || [])[1] || '';
function cintas(p) {
  const r = [];
  if (p.es_oferta) r.push('<span class="promo">' + I('flame') + ' Oferta</span>');
  if (p.sin_stock) r.push('<span class="nostock">Sin stock</span>');
  if (p.es_nuevo) r.push('<span class="tagb nuevo">Nuevo</span>');
  if (p.bajo_impacto) r.push('<span class="tagb bajo">Bajo impacto</span>');
  if (p.es_outlet) r.push('<span class="tagb outlet">Outlet</span>');
  return r.length ? '<span class="ribbons">' + r.join('') + '</span>' : '';
}
const regional = p => p.no_salta ? '<span class="regional">' + I('map-pin-off') + '<span>No disponible en Salta Capital</span></span>' : '';
const codigoHtml = p => '<div class="sku">' + esc(DIS.product.sku) + ': <b>' + esc(p.codigo) + '</b></div>';
const precioHtml = p => '<div class="cardPrice">' + (p.precio_anterior ? '<s>' + money(p.precio_anterior) + '</s>' : '') + '<strong>' + money(p.precio) + '</strong><small>' + esc(presentacion(p)) + '</small></div>';
function filtrados() {
  const k = norm(term);
  let l = PROD.filter(p => (selected === 'Todo' || (selected === 'Ofertas' ? p.es_oferta : catsDe(p).includes(selected))) &&
    (!k || norm([p.nombre, p.codigo, catsDe(p).join(' '), p.es_oferta ? 'ofertas' : '', p.descripcion || ''].join(' ')).includes(k)));
  const porCat = (a, b) => (a.categoria_orden - b.categoria_orden) || a.categoria.localeCompare(b.categoria, 'es');
  if (sort === 'asc') l.sort((a, b) => a.precio - b.precio);
  else if (sort === 'desc') l.sort((a, b) => b.precio - a.precio);
  else if (sort === 'name') l.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  else if (sort === 'cat') l.sort((a, b) => porCat(a, b) || a.nombre.localeCompare(b.nombre, 'es'));
  else l.sort((a, b) => (b.destacado - a.destacado) || (b.es_oferta - a.es_oferta) || porCat(a, b) || a.nombre.localeCompare(b.nombre, 'es'));
  return l;
}
function contador(p, vista = 'card') {
  const id = p.producto_id, v = vista === 'basket' ? carro()[id] : (step[id] || carro()[id] || 1), off = p.sin_stock && vista !== 'basket';
  return '<div class="stepper" data-which="' + vista + '" data-product="' + id + '"><button type="button" data-do="less" data-id="' + id + '" aria-label="Restar ' + esc(p.nombre) + '" ' + (v <= 1 || off ? 'disabled' : '') + '>' + I('minus') + '</button>' +
    '<input class="qty" aria-label="Cantidad de ' + esc(p.nombre) + '" type="text" role="spinbutton" inputmode="numeric" enterkeyhint="done" pattern="[0-9]*" autocomplete="off" aria-valuemin="1" aria-valuemax="' + LIMITE + '" aria-valuenow="' + v + '" title="Escribí la cantidad" value="' + v + '" ' + (off ? 'disabled' : '') + '>' +
    '<button type="button" data-do="more" data-id="' + id + '" aria-label="Sumar ' + esc(p.nombre) + '" ' + (v >= LIMITE || off ? 'disabled' : '') + '>' + I('plus') + '</button></div>';
}
function botonAgregar(p, enDetalle = false) {
  const id = p.producto_id, ya = !!carro()[id], cls = 'btn ' + (enDetalle ? 'wide' : 'add');
  if (p.sin_stock) return '<button type="button" class="' + cls + '" disabled>Sin stock</button>';
  const txt = ya ? (enDetalle ? 'Ver mi pedido' : 'En pedido') : esc(enDetalle ? DIS.product.cart : DIS.product.add);
  const lab = ya ? 'Ver mi pedido, ' + p.nombre : 'Agregar ' + p.nombre + ' a mi pedido';
  return '<button type="button" data-do="add" data-id="' + id + '" class="' + cls + (ya ? ' saved-item' : '') + '" aria-label="' + esc(lab) + '" title="' + esc(lab) + '">' + I(ya ? 'check' : 'shopping-cart') + '<span>' + txt + '</span></button>';
}
function tarjeta(p) {
  const id = p.producto_id, r = cintas(p);
  return '<article class="product' + (p.no_salta ? ' flagged' : '') + (carro()[id] ? ' in-order' : '') + '" data-item="' + id + '"><div class="photo-wrap"><button type="button" class="prodPhoto" data-do="product" data-id="' + id + '" aria-label="Detalles de ' + esc(p.nombre) + '">' + foto(p) + '</button></div>' +
    '<div class="below-photo">' + (p.video_url ? boton('video', esc(DIS.product.video), 'circle-play', 'play-small', id) : (!r && DIS.product.category !== false ? '<div class="group-name">' + esc(nombreCat(p.categoria)) + '</div>' : '')) + r + '</div>' +
    '<h3>' + esc(p.nombre) + '</h3>' + codigoHtml(p) + regional(p) + precioHtml(p) +
    boton('product', esc(DIS.product.detail), '', 'detail-btn', id) + '<div class="addline">' + contador(p) + botonAgregar(p) + '</div></article>';
}
function marcar(id) {
  const t = $('.product[data-item="' + id + '"]'), p = prod(id); if (!t || !p) return;
  t.classList.toggle('in-order', !!carro()[id]);
  const b = t.querySelector('.addline .btn'); if (b) b.outerHTML = botonAgregar(p);
}
function pintar() {
  const l = filtrados(), filtro = selected !== 'Todo' || term.length;
  $('#hero').hidden = !!filtro || !SLIDES.length;
  $('#clear').hidden = !term.length;
  $('#reset-filter').hidden = !filtro;
  $('#catalog-title').textContent = term ? 'Resultados' : selected === 'Todo' ? DIS.catalog.title + ' ' + titulo().toLowerCase() : nombreCat(selected);
  $('#summary').textContent = DIS.catalog.count === false ? titulo() : l.length + ' producto' + (l.length === 1 ? '' : 's') + (term ? ' para «' + term + '»' : '') + ' · ' + titulo();
  all('.chip').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.id === selected)));
  if (!l.length) {
    const cat = !term && selected !== 'Todo';
    $('#products').innerHTML = '<div class="empty">' + I('search') + '<h3>' + (cat ? 'No hay productos de ' + esc(nombreCat(selected)) + ' en la lista ' + titulo().toLowerCase() : 'No encontramos ese producto') + '</h3><p>' + (cat ? 'Podés cambiar de lista o elegir otra categoría.' : 'Probá con otro nombre o código.') + '</p>' + boton('clear', esc(DIS.catalog.reset), 'layout-grid', 'btn outline') + '</div>';
    $('#reset-filter').hidden = true; return;
  }
  if (sort === 'cat' && selected === 'Todo' && !term) {
    const g = new Map(); l.forEach(p => { if (!g.has(p.categoria)) g.set(p.categoria, []); g.get(p.categoria).push(p); });
    $('#products').innerHTML = [...g].map(([c, ps]) => '<h3 class="catgroup">' + esc(c) + ' <small>' + ps.length + '</small></h3>' + ps.map(tarjeta).join('')).join('');
  } else $('#products').innerHTML = l.map(tarjeta).join('');
}
function actualizarCarro(origen) {
  const t = totales();
  all('.count').forEach(el => el.textContent = Object.keys(carro()).length);
  $('#mini-total').textContent = t.lines.length ? money(t.total) : '';
  $('.dock').classList.toggle('filled', t.lines.length > 0);
  return seguirTramo(t, origen);
}
const suave = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
function ir(id, animar = true) {
  cerrarPanel();
  const el = document.getElementById(id); if (!el) return;
  const top = scrollbox.scrollTop + el.getBoundingClientRect().top - scrollbox.getBoundingClientRect().top - $('.mast').offsetHeight - 9;
  scrollbox.scrollTo({ top: Math.max(0, top), behavior: animar && Math.abs(top - scrollbox.scrollTop) < 2500 ? suave() : 'instant' });
}
function arriba(rapido = false) { cerrarPanel(); scrollbox.scrollTo({ top: 0, behavior: rapido ? 'instant' : suave() }); }
function filtrar(c) {
  selected = c; term = ''; $('#search').value = ''; pintarModo(); pintar(); ir('shop', false);
  mostrarChip(); catsVisibility();
  if (c !== 'Todo') visita('categoria', { categoria: c });
}
/* Cambiar de lista conserva categoría, búsqueda, orden y posición; cada lista guarda su propio pedido */
async function cambiarLista(l, silencio = false) {
  if (!['MAYORISTA', 'MINORISTA'].includes(l)) return;
  const antes = LISTA, habia = Object.keys(carro()).length, top = scrollbox.scrollTop, left = $('#cats').scrollLeft;
  LISTA = l; $('#terms').hidden = true; $('#conditions').setAttribute('aria-expanded', 'false'); $('#conditions strong').innerHTML = esc(DIS.catalog.terms) + ' ' + I('chevron-down');
  ocultarTramo();
  all('.count').forEach(el => el.textContent = Object.keys(carro()).length); $('#mini-total').textContent = '';
  if (!CACHE[l]) { pintarModo(); $('#products').innerHTML = '<div class="empty"><h3>Cargando productos…</h3></div>'; }
  const ok = await cargar();
  if (!ok) { $('#products').innerHTML = '<div class="empty">' + I('circle-alert') + '<h3>No pudimos cargar el catálogo</h3><p>Revisá tu conexión y probá de nuevo.</p>' + boton('reload', 'Reintentar', 'refresh-cw', 'btn') + '</div>'; return; }
  step = {}; for (const [k, q] of Object.entries(carro())) step[k] = q;
  tramoActual = totales().pct;
  pintarModo(); pintarContacto(); if (!SLIDES.length || antes !== l) armarSlides(); pintar(); actualizarCarro(); pintarOpinionesGoogle();
  if (!silencio) { scrollbox.scrollTop = top; $('#cats').scrollLeft = left; mostrarChip(); catsVisibility(); }
  if (!silencio && antes !== l && habia) aviso('Tu pedido ' + (antes === 'MAYORISTA' ? 'mayorista' : 'minorista') + ' queda guardado en su lista.');
}

/* ---------- Cantidades: menos, número editable y más ---------- */
const valorActual = box => box.dataset.which === 'basket' ? carro()[box.dataset.product] : (step[box.dataset.product] || carro()[box.dataset.product] || 1);
function ajustarBotones(box, n) {
  const inp = box.querySelector('input'), lock = inp.disabled;
  box.querySelector('[data-do=less]').disabled = lock || n <= 1;
  box.querySelector('[data-do=more]').disabled = lock || n >= LIMITE;
  inp.setAttribute('aria-valuenow', String(n));
}
function sincronizar(id, keep = null) {
  const v = step[id] || carro()[id] || 1;
  all('.stepper[data-product="' + id + '"]').forEach(b => { const f = b.querySelector('input'); if (f !== keep) f.value = b.dataset.which === 'basket' ? (carro()[id] || v) : v; ajustarBotones(b, Number(f.value) || v); });
  const p = prod(id);
  if (overlay && overlay.tipo === 'product' && overlay.id == id && $('#item-subtotal') && p) $('#item-subtotal').textContent = money(p.precio * v);
}
function refrescarCarro() {
  if (!overlay || overlay.tipo !== 'cart') return;
  const t = totales();
  t.lines.forEach(({ p, sum }) => { const el = $('#content .cartline[data-item="' + p.producto_id + '"] > strong'); if (el) el.textContent = money(sum); });
  const pb = $('#content .progressbox'); if (pb) pb.outerHTML = progreso(t);
  const bl = $('#content .bill'); if (bl) bl.outerHTML = cuenta(t);
  const c = $('#bottom [data-do="checkout"]'); if (c) c.disabled = !!(t.falta || t.sinStock);
}
function ponerCantidad(box, n, keep = null) {
  const id = box.dataset.product; n = Math.min(LIMITE, Math.max(1, Math.trunc(n)));
  if (box.dataset.which === 'basket' || carro()[id]) {
    carro()[id] = step[id] = n; guardar(); sincronizar(id, keep);
    actualizarCarro(keep ? 'typing' : 'change'); refrescarCarro(); return;
  }
  step[id] = n; sincronizar(id, keep);
}
function cambiarCantidad(el, d) { const box = el.closest('.stepper'); ponerCantidad(box, valorActual(box) + d); }
function confirmarCantidad(el) {
  if (!el.isConnected) return;
  const box = el.closest('.stepper'), prev = valorActual(box), raw = el.value.trim();
  if (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > LIMITE) { el.value = prev; if (raw !== String(prev)) aviso('Ingresá una cantidad entera de 1 a ' + nf.format(LIMITE) + '.'); return; }
  el.value = Number(raw); if (Number(raw) !== prev) ponerCantidad(box, Number(raw));
}
/* Agregar guarda la cantidad elegida; si ya está en el pedido, abre el pedido sin duplicar */
function agregar(id) {
  const p = prod(id); if (!p || p.sin_stock) return;
  if (carro()[id]) { abrir('cart', '', true); return; }
  const n = step[id] || 1; carro()[id] = step[id] = n; guardar(); sincronizar(id); marcar(id);
  if (panel.open) cerrarPanel();
  const gano = actualizarCarro('add'); celebrar();
  if (!gano) aviso('Agregaste ' + n + ' × ' + p.nombre);
}

/* ---------- Aviso animado al subir de tramo de descuento (solo Mayorista) ---------- */
const premio = document.createElement('aside');
premio.className = 'tier-notice'; premio.hidden = true; premio.setAttribute('aria-label', 'Descuento mayorista');
premio.innerHTML = '<div class="tier-sparks" aria-hidden="true">' + Array.from({ length: 22 }, (_, i) => { const sd = i % 2 ? -1 : 1, x = sd * (9 + (i * 23) % 84), y = -12 - (i * 29) % 76; return '<i style="--dx:' + x + 'px;--dy:' + y + 'px;--delay:' + (i % 6) * 40 + 'ms;--twist:' + (i * 69 % 290) + 'deg"></i>'; }).join('') + '</div>' +
  '<div class="tier-paper"><div class="tier-main"><div class="tier-emblem" aria-hidden="true">' + I('award') + '</div><div class="tier-copy" role="status" aria-live="polite" aria-atomic="true"><div class="tier-title"></div><div class="tier-saving"></div></div></div>' +
  '<div class="tier-track" aria-hidden="true"><i></i></div><div class="tier-goal"></div></div><button type="button" class="tier-close" aria-label="Cerrar aviso de descuento">' + I('x') + '</button>';
document.body.append(premio);
let tramoActual = 0, tramoDemora, tramoTimer, tramoFade;
const siguienteTramo = t => descuentos().find(d => d.desde > t.finDto && d.pct > t.pct);
function ocultarTramo() { clearTimeout(tramoTimer); clearTimeout(tramoFade); premio.hidden = true; premio.classList.remove('arriving', 'leaving', 'tier-lower'); }
function vencerTramo() { clearTimeout(tramoTimer); tramoTimer = setTimeout(() => { if (premio.contains(document.activeElement)) return; premio.classList.add('leaving'); tramoFade = setTimeout(ocultarTramo, 230); }, 6200); }
premio.querySelector('button').addEventListener('click', ocultarTramo);
premio.addEventListener('focusin', () => clearTimeout(tramoTimer));
premio.addEventListener('focusout', () => { if (!premio.hidden) vencerTramo(); });
function pintarTramo(t, anunciar) {
  const sig = siguienteTramo(t), pct = nf.format(t.pct);
  if (anunciar) {
    ocultarTramo();
    const host = panel.open ? panel : document.body; if (premio.parentNode !== host) host.append(premio);
    live.hidden = true; const note = $('#dialog-note'); if (note) note.hidden = true;
    premio.hidden = false; premio.classList.toggle('tier-max', !sig);
    premio.querySelector('.tier-title').innerHTML = sig ? '¡Ya tenés <b>' + pct + '%</b> de descuento!' : '¡Llegaste al <b>' + pct + '%</b> de descuento!';
  }
  premio.querySelector('.tier-saving').innerHTML = 'Ahorrás <strong>' + money(t.descuento) + '</strong>' + (t.ofertas ? ' en productos sin oferta.' : ' en este pedido.');
  premio.querySelector('.tier-goal').innerHTML = sig ? esc(DIS.order.reward || DIS_BASE.order.reward) + ' Te faltan <b>' + money(sig.desde - t.finDto) + '</b> para el <b>' + nf.format(sig.pct) + '%</b>.' : '¡Alcanzaste el descuento máximo de la lista mayorista!';
  premio.querySelector('.tier-track i').style.width = (sig ? Math.min(t.finDto / sig.desde * 100, 100) : 100) + '%';
  if (anunciar) {
    const f = document.activeElement && document.activeElement.closest && document.activeElement.closest('.stepper');
    if (f) { const a = f.getBoundingClientRect(), r = premio.getBoundingClientRect(); if (a.top < r.bottom + 8 && a.bottom > r.top - 8) premio.classList.add('tier-lower'); }
    void premio.offsetWidth; premio.classList.add('arriving'); vencerTramo();
  }
}
function seguirTramo(t, origen) {
  clearTimeout(tramoDemora);
  if (esMin() || !origen) { tramoActual = t.pct; ocultarTramo(); return false; }
  if (tramoActual !== t.pct) ocultarTramo();
  const resolver = () => {
    const gano = t.pct > tramoActual; tramoActual = t.pct;
    if (panel.open && !['cart', 'product'].includes(overlay && overlay.tipo)) return false;
    if (gano || !premio.hidden) pintarTramo(t, gano);
    return gano;
  };
  if (origen === 'typing') { tramoDemora = setTimeout(resolver, 330); return false; }
  return resolver();
}

/* ---------- Diálogos ---------- */
function abrir(tipo, id = '', reemplazar = false) {
  if (panel.open) { if (overlay && !reemplazar) stack.push({ overlay, scroll: $('#content').scrollTop }); }
  else { stack = []; beforeFocus = document.activeElement; }
  overlay = { tipo, id }; refrescar();
  if (!panel.open) panel.showModal();
  panel.querySelector('[data-do="close"]').focus({ preventScroll: true });
  if (tipo === 'product') visita('producto', { producto_id: Number(id) });
}
function cerrarPanel() {
  if (!panel.open) return;
  panel.close(); overlay = null; stack = []; $('#content').replaceChildren(); $('#bottom').replaceChildren();
  if (beforeFocus && beforeFocus.isConnected) beforeFocus.focus({ preventScroll: true });
}
function volver() { if (!stack.length) { cerrarPanel(); return; } const s = stack.pop(); overlay = s.overlay; refrescar(); $('#content').scrollTop = s.scroll; }
function refrescar(mantener = false) {
  const { tipo, id } = overlay, sc = mantener ? $('#content').scrollTop : 0;
  const [tit, cuerpo, pie = ''] = dialogo(tipo, id);
  panel.dataset.kind = tipo; $('#back').hidden = !stack.length; $('#panel-title').textContent = tit;
  $('#content').innerHTML = cuerpo + '<div id="dialog-note" hidden role="status"></div>';
  $('#bottom').innerHTML = pie; $('#bottom').hidden = !pie; $('#content').scrollTop = sc; live.hidden = true;
  if (tipo === 'checkout') prepararDatos();
  if (tipo === 'product') { const g = $('#galeria'); if (g && $('#gal-n')) g.onscroll = () => { $('#gal-n').textContent = (Math.round(g.scrollLeft / g.clientWidth) + 1) + ' de ' + g.children.length; }; }
  if (tipo === 'zoom') { const g = $('.full-picture'); if (g) g.scrollTop = 0; }
}
const fila = (accion, icono, texto, chico = '', id = '') => '<button type="button" class="navrow" data-do="' + accion + '" data-id="' + esc(id) + '"><span class="circle">' + I(icono) + '</span><span><b>' + texto + '</b>' + (chico ? '<small>' + chico + '</small>' : '') + '</span>' + I('chevron-right') + '</button>';
const filaLink = (url, icono, texto, chico = '') => '<a class="navrow" href="' + esc(url) + '" target="_blank" rel="noopener"><span class="circle">' + I(icono) + '</span><span><b>' + texto + '</b>' + (chico ? '<small>' + chico + '</small>' : '') + '</span>' + I('chevron-right') + '</a>';
const caja = (icono, titulo, contenido) => '<div class="block"><h3 class="icon-title">' + I(icono) + titulo + '</h3>' + contenido + '</div>';
function ytEmbed(u) { const m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/); return m ? 'https://www.youtube-nocookie.com/embed/' + m[1] : null; }

function reproductor(p, auto = false) {
  const v = ytId(p.video_url); if (!v) return '';
  const src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v) + '?autoplay=' + (auto ? 1 : 0) + '&rel=0&playsinline=1&controls=1';
  return '<div class="movie"><iframe title="Video de ' + esc(p.nombre) + '" src="' + esc(src) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
}
const linkVideo = p => ytId(p.video_url) ? 'https://www.youtube.com/watch?v=' + ytId(p.video_url) : p.video_url;
function paginaProducto(p) {
  const id = p.producto_id, fotos = p.fotos || [], vid = !!ytId(p.video_url);
  const bultos = Number(p.displays_por_bulto) >= 1 ? p.displays_por_bulto + (Number(p.displays_por_bulto) === 1 ? ' display' : ' displays') : (Number(p.bulto) >= 1 ? p.bulto + (Number(p.bulto) === 1 ? ' unidad' : ' unidades') : '');
  const specs = (esMin()
    ? par('Presentación', esc(p.precio_por && !/^unitari/i.test(p.precio_por) ? p.precio_por.charAt(0) + p.precio_por.slice(1).toLowerCase() : 'Unidad')) + par('Contenido', esc(p.precio_por && !/^unitari/i.test(p.precio_por) ? String(p.precio_por).toLowerCase().replace(/x\s*(\d)/, '× $1') : '1 unidad'))
    : par('Presentación', p.display ? 'Display' : 'Unidad') + (p.display ? par('Contenido', esc(String(p.display).replace(/x/i, ' × '))) : '') + (bultos ? par('Bulto', esc(bultos)) : '')) +
    par('Disponibilidad', p.sin_stock ? 'Sin stock' : 'A confirmar por WhatsApp') + par('Categoría', esc(catsDe(p).join(' · ')));
  const galeria = fotos.length ? fotos.map((f, i) => '<button type="button" data-do="zoom" data-id="' + id + '" data-n="' + i + '" aria-label="Ampliar la foto ' + (i + 1) + ' de ' + esc(p.nombre) + '"><img src="' + esc(f) + '" alt="' + esc(p.nombre) + '"' + (i ? ' loading="lazy"' : '') + '></button>').join('') : '<img class="nofoto" src="img/logo.png" alt="">';
  const media = '<div class="product-media"><div class="detailimage"><div class="galeria" id="galeria">' + galeria + '</div>' + cintas(p) + (fotos.length ? '<span class="magnify" aria-hidden="true">' + I('zoom-in') + '</span>' : '') + '</div>' +
    (fotos.length > 1 ? '<p class="sub gal-n" id="gal-n">1 de ' + fotos.length + ' · deslizá para ver más</p>' : '') + '</div>';
  const info = '<div class="product-info"><div class="eyebrow">' + titulo() + '</div><h3 class="big">' + esc(p.nombre) + '</h3>' + codigoHtml(p) + regional(p) + precioHtml(p) +
    reproductor(p) + '<div class="media-actions">' + boton('share', esc(DIS.product.share), 'share-2', 'btn outline', id) + (p.video_url && !vid ? enlace(p.video_url, esc(DIS.product.video), 'circle-play', 'btn outline') : '') + '</div>';
  const extra = (p.descripcion ? '<p class="desc">' + esc(p.descripcion) + '</p>' : '') + (p.info_adicional ? '<p class="desc pre">' + esc(p.info_adicional) + '</p>' : '') +
    (T.resenas_activas !== false ? boton('opinar', '¿Ya nos compraste? Dejanos tu opinión', 'star', 'textbtn wide') : '');
  return [DIS.product.detail,
    '<div class="detail-layout' + (vid ? ' with-video' : '') + '">' + media + info + (vid ? '</div><div class="specs">' + specs + '</div>' : '<div class="specs">' + specs + '</div></div>') + '</div>' + extra,
    '<div class="item-controls"><div class="between itemqty">' + contador(p, 'detail') + '<strong id="item-subtotal">' + money(p.precio * (step[id] || carro()[id] || 1)) + '</strong></div>' + botonAgregar(p, true) + '</div>'];
}
function paginaZoom(p, n) {
  const f = (p.fotos || [])[n] || (p.fotos || [])[0] || 'img/logo.png';
  return [p.nombre, '<div class="full-picture"><button type="button" data-do="magnify" aria-label="Acercar o alejar imagen" aria-pressed="false"><img src="' + esc(f) + '" alt="' + esc(p.nombre) + '"></button></div>', boton('back', 'Volver al producto', 'chevron-left', 'btn outline wide')];
}
function paginaVideo(p) {
  return [DIS.product.video, '<h3 class="movie-title">' + esc(p.nombre) + '</h3>' + codigoHtml(p) + (ytId(p.video_url) ? reproductor(p, true) + '<p class="sub">Si el reproductor no carga, abrí el video en YouTube.</p>' : '<p>El video de este producto se abre en otra pestaña.</p>'),
    enlace(linkVideo(p), ytId(p.video_url) ? 'Abrir en YouTube' : 'Abrir el video', 'external-link', 'btn outline wide') + boton('back', 'Volver', 'chevron-left', 'textbtn wide')];
}

/* ---------- Sucursales (las carga y edita el dueño desde el panel; acá solo se consultan) ---------- */
const FOTOS_SUC = 'https://ounzsqhxzdluqkcszkes.supabase.co/storage/v1/object/public/sucursales/';
const SUC = { items: [{ id: 'central', nombre: 'Casa central', direccion: 'Av. 17 de Junio y Fronterizos, Salta Capital, Salta, Argentina', maps: '', fotos: ['local'], central: true }], cargando: false, fallo: false, puede: false };
const sucFoto = k => k === 'local' ? 'img/local.webp' : FOTOS_SUC + k;
const sucRuta = b => b.maps || (b.central ? linkLlegar() : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(b.direccion));
const rutaCentral = () => sucRuta(SUC.items.find(b => b.central) || SUC.items[0]);
async function sucCargar() {
  if (SUC.cargando) return; SUC.cargando = true; SUC.fallo = false;
  try { const { data, error } = await sb.rpc('sucursales_listar'); if (error || !data || !Array.isArray(data.items) || !data.items.length) throw 0; SUC.items = data.items; SUC.puede = !!data.puede_editar; }
  catch (e) { SUC.fallo = true; }
  SUC.cargando = false;
  if ($('#como-llegar') && T.nombre) $('#como-llegar').href = rutaCentral();
  if (overlay && overlay.tipo === 'branches') refrescar(true);
}
function sucTarjeta(b) {
  return '<article class="branch-card"><button type="button" class="branch-photo" data-do="branchGallery" data-id="' + esc(b.id) + '" aria-label="Ver fotos de ' + esc(b.nombre) + '"><img src="' + esc(sucFoto(b.fotos[0])) + '" alt="' + esc(b.nombre) + '" loading="lazy"><span>' + I('camera') + (b.fotos.length === 1 ? 'Ver foto' : b.fotos.length + ' fotos') + '</span></button>' +
    '<div class="branch-info"><h3>' + esc(b.nombre) + '</h3><p>' + I('map-pin') + '<span>' + esc(b.direccion) + '</span></p><a href="' + esc(sucRuta(b)) + '" class="btn wide" target="_blank" rel="noopener">' + I('navigation') + 'Cómo llegar</a></div></article>';
}
function paginaSucursales() {
  return ['Sucursales', '<div class="branch-grid">' + SUC.items.map(sucTarjeta).join('') + '</div>' + (SUC.fallo ? '<p role="alert">No pudimos actualizar las sucursales. ' + boton('sucrecargar', 'Reintentar', '', 'textbtn') + '</p>' : ''),
    SUC.puede ? enlace('https://pirotecniaboom.online/', 'Panel de gestión', 'panels-top-left', 'btn outline') : (SUC.cargando ? '<span role="status">Actualizando sucursales…</span>' : '')];
}
function paginaGaleria(b) {
  return [b.nombre, '<div class="branch-album">' + b.fotos.map((f, i) => '<img src="' + esc(sucFoto(f)) + '" alt="' + esc(b.nombre) + ' · Foto ' + (i + 1) + '" loading="lazy">').join('') + '</div>',
    '<div class="branch-pages">' + b.fotos.map((f, i) => '<button type="button" aria-label="Ver foto ' + (i + 1) + '" data-do="sucfoto" data-id="' + i + '"><img src="' + esc(sucFoto(f)) + '" alt="" loading="lazy"></button>').join('') + '</div>'];
}
const linkProducto = p => location.origin + location.pathname + '?p=' + encodeURIComponent(p.codigo) + (esMin() ? '&l=min' : '');
function textoProducto(p) {
  return [p.nombre + ' · Código ' + p.codigo, (p.es_oferta ? 'OFERTA · ' : '') + 'Precio ' + titulo().toLowerCase() + ': ' + money(p.precio) + ' (' + presentacion(p).toLowerCase() + ')', p.no_salta ? 'No disponible en Salta' : '', 'Pirotecnia Boom'].filter(Boolean).join('\n');
}
function paginaCompartir(p) {
  const txt = textoProducto(p) + '\n' + linkProducto(p);
  return [DIS.product.share, '<p>El enlace abre ' + esc(p.nombre) + ' en la lista ' + titulo().toLowerCase() + '.</p><textarea class="input copytext" id="copytext" readonly rows="5">' + esc(txt) + '</textarea><p class="sub" id="copyresult" role="status"></p>',
    '<div class="actions">' + boton('copy', 'Copiar', 'copy', 'btn outline') + enlace('https://wa.me/?text=' + encodeURIComponent(txt), 'WhatsApp', 'wa', 'btn chat') + '</div>'];
}
async function compartir(id) {
  const p = prod(id); if (!p) return;
  if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ title: p.nombre, text: textoProducto(p), url: linkProducto(p) }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  abrir('share', id);
}
function progreso(t) {
  const sig = descuentos().find(d => t.finDto < d.desde), m = minimo();
  const meta = t.falta ? m : sig ? sig.desde : m || 1, valor = t.falta ? t.base : t.finDto;
  const titulo2 = t.falta ? 'Mínimo ' + money(m) : t.pct ? 'Descuento del ' + nf.format(t.pct) + '%' : m ? 'Mínimo alcanzado' : 'Tu pedido';
  const txt = t.falta ? 'Te faltan ' + money(t.falta) + ' para el mínimo' + (t.ofertas && !ofEnMinimo() ? ' en productos que no están en oferta' : '') + '.'
    : sig ? 'Te faltan ' + money(sig.desde - t.finDto) + (t.ofertas ? ' en productos sin oferta' : '') + ' para el ' + nf.format(sig.pct) + '% de descuento.'
      : descuentos().length ? 'Alcanzaste el último tramo de descuento.' : 'Tu pedido alcanza el mínimo.';
  return '<div class="progressbox' + (t.pct ? ' has-tier' : '') + '"><div class="between"><b>' + titulo2 + '</b>' + I(t.falta ? 'shopping-basket' : 'circle-check') + '</div><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(Math.min(100, 100 * valor / meta)) + '"><i style="width:' + Math.min(100, 100 * valor / meta) + '%"></i></div><p>' + txt + (t.ofertas ? ' Las ofertas tienen precio final' + (ofEnMinimo() ? '.' : ' y no suman al mínimo.') : '') + '</p></div>';
}
function cuenta(t) {
  return '<div class="bill">' + par('Subtotal sin ofertas', money(t.finDto)) +
    (t.pct ? par('Descuento (' + nf.format(t.pct) + '%)', '− ' + money(t.descuento), 'saving') : '') +
    (t.pct || t.ofertas ? par('Subtotal con descuento', money(t.finDto - t.descuento)) : '') +
    (t.ofertas ? par('Ofertas · precio final', money(t.ofertas)) : '') + par('Total', money(t.total), 'total') + '</div>';
}
function paginaCarro() {
  const t = totales();
  if (!t.lines.length) return [DIS.order.label, '<div class="empty">' + I('shopping-cart') + '<h3>Tu pedido está vacío</h3><p>Estás en la lista ' + titulo().toLowerCase() + '. Cada lista guarda su propio pedido.</p></div>', boton('browse', 'Ver catálogo', 'layout-grid', 'btn wide')];
  return [DIS.order.label, '<div class="between topcart"><div class="eyebrow">' + titulo() + ' · ' + t.lines.length + (t.lines.length === 1 ? ' producto' : ' productos') + '</div>' + boton('empty', 'Vaciar', 'trash-2', 'textbtn') + '</div>' + progreso(t) +
    t.lines.map(({ p, q, sum }) => '<div class="cartline" data-item="' + p.producto_id + '"><img src="' + esc(p.fotos && p.fotos[0] ? p.fotos[0] : 'img/logo.png') + '" alt=""><div class="lineinfo"><b>' + esc(p.nombre) + '</b><small>' + money(p.precio) + ' · ' + esc(presentacion(p).toLowerCase()) + (p.es_oferta ? ' · <span class="ofl">Oferta</span>' : '') + (p.no_salta ? ' · No disponible en Salta Capital' : '') + '</small><div class="row">' + contador(p, 'basket') + '<button type="button" class="iconbtn" data-do="remove" data-id="' + p.producto_id + '" aria-label="Quitar ' + esc(p.nombre) + '">' + I('trash-2') + '</button></div></div><strong>' + money(sum) + '</strong></div>').join('') +
    cuenta(t) + (DIS.order.note ? '<p class="sub">' + esc(DIS.order.note) + '</p>' : ''),
  '<button type="button" class="btn wide" data-do="checkout" ' + (t.falta || t.sinStock ? 'disabled' : '') + '>Continuar con mis datos</button>' + boton('close', 'Seguir viendo productos', '', 'textbtn wide')];
}

/* ---------- Tus datos y registro del pedido ---------- */
function dniDeCuit(d) {
  if (!/^\d{11}$/.test(d)) return null;
  const w = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < 10; i++) s += Number(d[i]) * w[i];
  let v = 11 - (s % 11); if (v === 11) v = 0; if (v === 10) return null;
  return v === Number(d[10]) ? String(Number(d.slice(2, 10))) : null;
}
function errorDni(raw) {
  if (!String(raw || '').trim()) return { msg: 'Ingresá tu DNI para continuar.' };
  const d = String(raw).replace(/[\s.]/g, '');
  if (/^\d{11}$/.test(d) || /^\d{2}-\d{8}-\d$/.test(d)) { const n = dniDeCuit(d.replace(/-/g, '')); return n ? { msg: 'Eso es un CUIT. Tu DNI es ' + n + '.', sugerido: n } : { msg: 'Ingresá 7 u 8 números, sin puntos ni CUIT.' }; }
  if (!/^\d{7,8}$/.test(d)) return { msg: 'Ingresá 7 u 8 números, sin puntos ni CUIT.' };
  return null;
}
function paginaDatos() {
  const t = totales();
  const campo = (k, label, ph, opts = {}) => '<label class="field" for="' + k + '">' + label + '<span class="required">Obligatorio</span></label><input class="input" type="text" id="' + k + '" ' + (opts.modo ? 'inputmode="' + opts.modo + '"' : '') + ' autocomplete="' + (opts.ac || 'off') + '" maxlength="' + (opts.max || 80) + '" placeholder="' + ph + '" required aria-required="true" aria-describedby="err-' + k + '" value="' + esc(draft[k]) + '"><small class="error" id="err-' + k + '" role="alert"></small>';
  return ['Tus datos', '<div class="eyebrow">Paso 4 de 5</div><h3 class="big">Tus datos</h3>' + (DIS.order.data ? '<p>' + esc(DIS.order.data) + '</p>' : '') + '' +
    '<form id="checkout-form" novalidate autocomplete="on"><div class="quien" role="radiogroup" aria-label="¿Ya compraste antes?"><button type="button" role="radio" data-do="quien" data-id="1" aria-checked="' + (NUEVO === true) + '">Soy cliente nuevo</button><button type="button" role="radio" data-do="quien" data-id="0" aria-checked="' + (NUEVO === false) + '">Ya soy cliente</button></div><small class="error" id="err-quien" role="alert"></small>' +
    '<div id="alta" ' + (NUEVO ? '' : 'hidden') + '>' + campo('nombre', 'Nombre y apellido', 'Nombre completo', { ac: 'name' }) + campo('celular', 'Celular con WhatsApp', 'Código de área y número', { modo: 'tel', ac: 'tel', max: 23 }) + '</div>' +
    campo('dni', 'DNI', 'Solo números', { modo: 'numeric', max: 14 }) + '<div id="dni-ayuda"></div>' +
    '<label class="field" for="nota">Comentario <small>Opcional</small></label><textarea class="input" maxlength="300" id="nota" rows="2" placeholder="Retiro, envío u otra aclaración">' + esc(draft.nota) + '</textarea></form>' +
    boton('privacy', 'Política de privacidad', 'shield-check', 'textbtn') +
    callout('<b>Registrar no implica pagar</b><p>Al registrar, tu pedido recibe un número y el precio queda reservado por ' + plazo() + ' horas. Después enviás el mensaje por WhatsApp y Boom confirma el stock, el pago y la entrega.</p>') +
    '<div id="checkout-error" role="alert"></div>',
  '<div class="between checkout-total"><b>' + titulo() + '</b><strong>' + money(t.total) + '</strong></div><button type="submit" form="checkout-form" class="btn wide" id="registrar">Registrar pedido ' + I('chevron-right') + '</button>'];
}
function prepararDatos() {
  const d = $('#dni'); if (!d) return;
  d.addEventListener('blur', revisarDni);
}
async function revisarDni() {
  const box = $('#dni-ayuda'), raw = $('#dni') ? $('#dni').value : ''; if (!box) return;
  // Solo se redibuja si cambia: así el botón «Usar este DNI» no desaparece justo cuando lo tocan
  const poner = h => { if (box.dataset.h !== h) { box.innerHTML = h; box.dataset.h = h; } };
  if (!raw.trim()) { poner(''); return; }
  const e = errorDni(raw);
  if (e) { if (!e.sugerido) $('#err-dni').textContent = e.msg; poner(e.sugerido ? sugerencia(e) : ''); return; }
  poner('');
  try {
    const { data: est } = await sb.rpc('catalogo_dni_estado', { p_dni: raw.replace(/[\s.]/g, '') });
    if (!$('#dni-ayuda') || $('#dni').value !== raw) return;
    if (est === 'baja') poner(callout('<b>Ese DNI figura dado de baja.</b><p>Escribinos por WhatsApp para habilitarlo.</p>', 'soft'));
    else if (NUEVO === true && est === 'cliente') poner(callout('Ese DNI ya está registrado: elegí <b>Ya soy cliente</b>.'));
    else if (NUEVO === false && est === 'nuevo') poner(callout('No encontramos ese DNI. Si es tu primera compra, elegí <b>Soy cliente nuevo</b>.'));
    else if (NUEVO === false && est === 'cliente') poner('<p class="ok-dni">' + I('circle-check') + ' DNI registrado</p>');
  } catch (er) { }
}
const sugerencia = e => '<div class="dnisug"><span>' + esc(e.msg) + '</span>' + boton('usardni', 'Usar este DNI', 'check', 'btn outline', e.sugerido) + '</div>';
function limpiarAyuda() { const b = $('#dni-ayuda'); if (b) { b.innerHTML = ''; b.dataset.h = ''; } }
function marcarError(campo, msg) {
  const el = $('#' + campo), er = $('#err-' + campo);
  if (er) er.textContent = msg || ''; if (el) el.setAttribute('aria-invalid', String(!!msg));
}
async function registrar() {
  if (overlay?.tipo !== 'checkout' || enviando) return;
  if (DIS_PREVIA) { $('#checkout-error').innerHTML = callout('<b>Vista previa del diseño</b><p>En la vista previa no se registran pedidos.</p>', 'soft'); return; }
  const t = totales(); if (t.falta || !t.lines.length || t.sinStock) { volver(); return; }
  const nombre = $('#nombre') ? $('#nombre').value.trim() : '', cel = $('#celular') ? $('#celular').value.trim() : '', raw = $('#dni').value;
  const errores = {};
  ['nombre', 'celular', 'dni'].forEach(c => marcarError(c, '')); $('#err-quien').textContent = ''; $('#checkout-error').innerHTML = '';
  if (NUEVO === null) errores.quien = 'Elegí si sos cliente nuevo o ya sos cliente.';
  if (NUEVO) {
    if (nombre.length < 2) errores.nombre = 'Ingresá tu nombre y apellido.';
    if (!/^[+\d\s()-]+$/.test(cel) || !/^\d{8,15}$/.test(soloNum(cel))) errores.celular = 'Ingresá un celular con código de área, por ejemplo 387 4123456.';
  }
  const ed = errorDni(raw); if (ed) errores.dni = ed.msg;
  if (errores.quien) $('#err-quien').textContent = errores.quien;
  ['nombre', 'celular', 'dni'].forEach(c => { if (errores[c]) marcarError(c, errores[c]); });
  if (ed && ed.sugerido) { marcarError('dni', 'Eso es un CUIT: usá tu DNI.'); const bx = $('#dni-ayuda'), h = sugerencia(ed); if (bx.dataset.h !== h) { bx.innerHTML = h; bx.dataset.h = h; } }
  const primero = ['quien', 'nombre', 'celular', 'dni'].find(k => errores[k]);
  if (primero) { const el = primero === 'quien' ? $('.quien button') : $('#' + primero); el.focus(); el.scrollIntoView({ block: 'center' }); return; }
  enviando = true; const btn = $('#registrar'); btn.disabled = true; btn.textContent = 'Registrando…';
  const items = t.lines.map(l => ({ producto_id: Number(l.p.producto_id), cantidad: l.q }));
  let nota = $('#nota').value.trim(); if (!PRODUCCION) nota = ('[PRUEBA] ' + nota).trim();
  const dni = raw.replace(/[\s.]/g, '');
  let resp;
  try { resp = await sb.rpc('pedido_web_dni', { p: { nombre: nombre || null, celular: cel || null, dni, items, nota: nota || null, lista: LISTA, nuevo: NUEVO } }); }
  catch (e) { resp = { error: { message: 'red' } }; }
  enviando = false;
  if (resp.error) {
    btn.disabled = false; btn.innerHTML = 'Registrar pedido ' + I('chevron-right');
    const m = resp.error.message || '';
    if (/fetch|network|red|Failed/i.test(m)) { $('#checkout-error').innerHTML = callout('<b>No pudimos conectar.</b><p>Revisá tu conexión y probá de nuevo. Tu pedido y tus datos siguen guardados.</p>', 'soft'); return; }
    if (/DNI|CUIT/i.test(m) && !/dado de baja|registrado|encontramos/i.test(m)) { marcarError('dni', m); $('#dni').focus(); return; }
    $('#checkout-error').innerHTML = callout(esc(m) + (/dado de baja|cliente/i.test(m) ? '<p>' + enlace(waSaludo(), 'Escribir por WhatsApp', 'wa', 'btn chat') + '</p>' : ''), 'soft');
    $('#checkout-error').scrollIntoView({ block: 'center' }); return;
  }
  const r = resp.data && resp.data[0]; if (!r) { btn.disabled = false; return; }
  let det = null; try { const v = await sb.rpc('ver_pedido', { p_token: r.token }); if (!v.error) det = v.data; } catch (e) { }
  ultimo = { r, det, lista: LISTA, nota: $('#nota').value.trim(), nombre, cel };
  CARROS[LISTA] = {}; guardar(); draft = {}; step = {}; NUEVO = null; stack = [];
  actualizarCarro(); pintar(); abrir('success', '', true);
}
function mensajeWhatsApp(u) {
  let lineas = '', sub = 0;
  if (u.det && u.det.items) lineas = u.det.items.map(i => {
    const k = 1 + Number(i.iva_pct) / 100, q = Number(i.cantidad), pu = Math.round(Number(i.precio_neto_unit) * k * 100) / 100, st = Math.round(Number(i.precio_neto_unit) * q * k * 100) / 100; sub += st;
    return '• ' + nf.format(q) + ' x ' + i.nombre + ' (' + i.codigo + ')\n   ' + money(pu) + ' c/u = *' + money(st) + '*';
  }).join('\n');
  const tot = (sub && Math.abs(sub - Number(u.r.total)) >= 1 ? 'Subtotal: ' + money(sub) + '\nDescuento: - ' + money(sub - Number(u.r.total)) + '\n' : '') + '*TOTAL: ' + money(u.r.total) + '*';
  // Sin DNI en el mensaje ni en el enlace
  return 'Hola! Registré el pedido *' + u.r.numero + '* en la web (' + (u.lista === 'MINORISTA' ? 'minorista' : 'mayorista') + ').' + (lineas ? '\n\n*Detalle:*\n' + lineas : '') + '\n\n' + tot + '\n\nNombre: ' + (u.nombre || (u.det && u.det.nombre) || '') + (u.cel ? '\nCelular: ' + u.cel : '') + (u.nota ? '\nComentario: ' + u.nota : '');
}
function paginaListo() {
  const u = ultimo; if (!u) return [DIS.order.label, ''];
  const vence = u.r.vence_at ? new Date(u.r.vence_at).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  return ['Pedido registrado', '<div class="success"><span>' + I('circle-check') + '</span><h3>Pedido ' + esc(u.r.numero) + ' registrado</h3><p>' + (u.lista === 'MINORISTA' ? 'Minorista' : 'Mayorista') + ' · Total ' + money(u.r.total) + '</p></div>' +
    (u.r.cambios || []).filter(c => c !== 'Pedido ya registrado.').map(c => callout(esc(c), 'soft')).join('') +
    callout('<b>Falta confirmarlo</b><p>Enviá el mensaje por WhatsApp. Boom confirma el stock, el pago y la entrega.' + (vence ? ' El precio queda reservado hasta el ' + esc(vence) + '.' : '') + '</p>'),
  enlace(waLink(mensajeWhatsApp(u)), 'Enviar pedido por WhatsApp', 'wa', 'btn wide chat confirmar') + boton('home', 'Volver al catálogo', 'store', 'textbtn wide')];
}

/* ---------- Ayuda ---------- */
function preguntas() {
  const mm = Number(T.minimo_mayorista) || 0, mi = Number(T.minimo_minorista) || 0, dm = ((T.descuentos_listas || {}).MAYORISTA || []);
  const auto = {
    minimos: [mm ? 'Mayorista: ' + money(mm) + (T.minimo_mayorista_incluye_ofertas ? ', incluyendo las ofertas.' : ', sin contar las ofertas.') : '', mi ? 'Minorista: ' + money(mi) + ', sin contar las ofertas.' : ''].filter(Boolean).join(' ') || 'No hay compra mínima.',
    descuentos: dm.length ? 'En Mayorista se aplica el porcentaje del tramo alcanzado sobre los productos sin oferta: ' + dm.map(d => nf.format(d.porcentaje) + '% desde ' + money(d.desde)).join(', ') + '. Los tramos no se acumulan y las ofertas no reciben descuento.' : 'Por el momento no hay descuentos por monto.',
    plazo: String(plazo()), minimo_mayorista: money(mm), minimo_minorista: money(mi) };
  const fill = s => esc(s).replace(/\{(minimos|descuentos|plazo|minimo_mayorista|minimo_minorista)\}/g, (_, k) => auto[k]);
  return (DIS.faq || []).filter(f => f && f.q && f.a && f.active !== false && (f.auto !== 'no_salta' || PROD.some(p => p.no_salta))).map(f => [esc(f.q), fill(f.a)]);
}
const horarios = () => { const h = DIS.hours; if (h && h.active) { const r = (h.rows || []).filter(x => x && x.days && x.hours).map(x => esc(x.days) + ': ' + esc(x.hours)).join(' · '); if (r) return r + (h.note ? ' · ' + esc(h.note) : ''); if (h.note) return esc(h.note) + (T.horarios ? ' · ' + esc(T.horarios) : ''); } return T.horarios ? esc(T.horarios) : esc(DIS.contact.text || DIS_BASE.contact.text); };
function dialogo(tipo, id) {
  switch (tipo) {
    case 'menu': return ['Menú', fila('home', 'store', 'Inicio y catálogo') + fila('categories', 'layout-grid', 'Todas las categorías') + fila('how', 'book-open', 'Cómo comprar') + fila('pay', 'wallet', 'Envíos y pagos') + fila('about', 'user', 'Nosotros') + fila('go', 'star', 'Opiniones', '', 'opiniones') + fila('branches', 'map-pin', 'Sucursales') + fila('go', 'map-pin', 'Dónde estamos', '', 'ubicacion') + fila('faq', 'circle-help', 'Preguntas frecuentes') + fila('contact', 'wa', 'Contacto') + fila('privacy', 'shield-check', 'Privacidad')];
    case 'categories': return ['Todas las categorías', '<div class="eyebrow">' + titulo() + '</div><h3 class="big">Categorías</h3>' + categorias().map(c => {
      const n = PROD.filter(p => c === 'Todo' || (c === 'Ofertas' ? p.es_oferta : catsDe(p).includes(c))).length;
      return fila('cat', selected === c ? 'circle-check' : c === 'Ofertas' ? 'flame' : 'layout-grid', esc(nombreCat(c)), n + (n === 1 ? ' producto' : ' productos'), c);
    }).join(''), boton('up', 'Volver arriba', 'chevron-up', 'btn outline wide')];
    case 'product': { const p = prod(id); return p ? paginaProducto(p) : [DIS.product.detail, '<p>Este producto no está disponible en la lista ' + titulo().toLowerCase() + '.</p>']; }
    case 'zoom': { const [pi, n] = String(id).split(':'); const p = prod(pi); return p ? paginaZoom(p, Number(n) || 0) : ['Foto', '']; }
    case 'video': { const p = prod(id); return p ? paginaVideo(p) : ['Ver video', '']; }
    case 'branches': return paginaSucursales();
    case 'branchGallery': { const b = SUC.items.find(x => x.id === id); return b ? paginaGaleria(b) : paginaSucursales(); }
    case 'share': { const p = prod(id); return p ? paginaCompartir(p) : ['Compartir producto', '']; }
    case 'cart': return paginaCarro();
    case 'checkout': return paginaDatos();
    case 'success': return paginaListo();
    case 'empty': return ['Vaciar pedido', '<p>¿Querés quitar todos los productos de la lista ' + titulo().toLowerCase() + '? El pedido de la otra lista queda igual.</p>', boton('confirmempty', 'Vaciar este pedido', 'trash-2', 'btn wide') + boton('back', 'Cancelar', '', 'textbtn wide')];
    case 'about': return ['Nosotros', '<div class="eyebrow">' + esc(DIS.about.kicker) + '</div><h3 class="big">' + esc(DIS.about.title) + '</h3>' + fotosNosotros() + (DIS.about.subtitle ? '<h3>' + esc(DIS.about.subtitle) + '</h3>' : '') + (DIS.about.body ? '<p>' + disRico(DIS.about.body) + '</p>' : '') +
      caja('map-pin', esc(direccion()), '<p>Salta Capital</p>' + enlace(linkLlegar(), 'Cómo llegar', 'navigation', 'btn')) +
      fila('branches', 'store', 'Sucursales', 'Fotos, direcciones y cómo llegar') + filaLink(waSaludo(), 'wa', esc(telLindo()), horarios()) + (instagram() ? filaLink(instagram(), 'camera', 'Instagram', 'Redes oficiales de Boom') : '') + redesFilas() + fila('go', 'star', 'Opiniones de clientes', 'Google y opiniones de la web', 'opiniones')];
    case 'how': return ['Cómo comprar', '<div class="eyebrow">Guía de compra</div><h3 class="big">' + esc(String(DIS.how.title || '').replace('{pasos}', pasos().length)) + '</h3>' + (DIS.how.intro ? '<p>' + esc(DIS.how.intro) + '</p>' : '') +
      caja('shopping-basket', 'Antes de empezar', (Number(T.minimo_mayorista) ? par('Mayorista', money(T.minimo_mayorista) + ' mínimo') : '') + (Number(T.minimo_minorista) ? par('Minorista', money(T.minimo_minorista) + ' mínimo') : '') + '<p class="sub">' + (T.minimo_mayorista_incluye_ofertas ? 'En Mayorista las ofertas cuentan para el mínimo; en Minorista, no.' : 'Las ofertas no cuentan para el mínimo.') + '</p>') +
      pasos().map(([h, p], i) => '<div class="guide"><span class="circle">' + (i + 1) + '</span><div><b>' + esc(h) + '</b><p>' + esc(p) + '</p></div></div>').join('') +
      callout('<b>Registrar no es confirmar</b><p>Al registrar, tu pedido recibe un número y el precio queda reservado por ' + plazo() + ' horas. Si no se confirma a tiempo, el pedido vence.</p>'), boton('browse', 'Ir al catálogo', 'layout-grid', 'btn wide')];
    case 'faq': return ['Preguntas frecuentes', '<div class="faqs">' + preguntas().map(([q, a]) => '<details><summary>' + q + I('chevron-down') + '</summary><p>' + a + '</p></details>').join('') + '</div>', boton('how', 'Cómo comprar', 'book-open', 'btn outline wide')];
    case 'pay': { const y = DIS.pay, ic = ['banknote', 'landmark', 'credit-card']; return ['Envíos y pagos', '<div class="eyebrow">Atención al cliente</div><h3 class="big">' + esc(y.title) + '</h3>' + (y.intro ? '<p>' + esc(y.intro) + '</p>' : '') +
      caja('wallet', 'Medios de pago', '<div class="payments">' + String(y.methods || '').split('\n').map(x => x.trim()).filter(Boolean).map((x, i) => '<span>' + I(ic[i] || 'wallet') + esc(x) + '</span>').join('') + '</div>' + (y.note ? '<p>' + esc(y.note) + '</p>' : '')) +
      caja('truck', esc(y.shipping), (y.coverage ? '<b>' + esc(y.coverage) + '</b>' : '') + (y.coverageBody ? '<p>' + esc(y.coverageBody) + '</p>' : '') + (y.cost ? '<b>' + esc(y.cost) + '</b>' : '') + (y.costBody ? '<p>' + esc(y.costBody) + '</p>' : '')) +
      caja('store', esc(y.pickup), '<p>' + esc(direccion()) + '.' + (y.pickupBody ? ' ' + esc(y.pickupBody) : '') + '</p>' + enlace(linkLlegar(), 'Cómo llegar', 'navigation', 'btn')), boton('faq', 'Preguntas frecuentes', 'circle-help', 'btn outline wide')]; }
    case 'contact': return ['Contacto', caja('wa', 'WhatsApp', '<h3>' + esc(telLindo()) + '</h3><p>' + horarios() + '.</p>' + boton('copyphone', 'Copiar número', 'copy', 'btn outline') + '<p class="sub" id="copyresult" role="status"></p>') +
      caja('map-pin', 'Salta Capital', '<p>' + esc(direccion()) + '</p>' + enlace(linkLlegar(), 'Cómo llegar', 'navigation', 'btn')) + fila('go', 'map-pin', 'Ver el mapa en la página', '', 'ubicacion') + fila('branches', 'store', 'Sucursales') + (instagram() ? filaLink(instagram(), 'camera', 'Instagram') : '') + redesFilas(), enlace(waSaludo(), 'Abrir WhatsApp', 'wa', 'btn chat wide')];
    case 'privacy': return ['Privacidad', (DIS.privacy || []).filter(x => x && (x.label || x.body)).map(x => (x.label ? '<h3>' + esc(x.label) + '</h3>' : '') + (x.body ? '<p>' + esc(x.body) + '</p>' : '')).join('')];
    case 'safety': return [DIS.safety.title || 'Información preventiva', '<p>' + disRico(DIS.safety.body) + '</p>'];
    case 'notice': { const n = (DIS.notices || [])[Number(id)]; return n ? [n.title || 'Aviso', '<p>' + disRico(n.body) + '</p>'] : ['Aviso', '']; }
    default: return ['Pirotecnia Boom', ''];
  }
}

/* ---------- Opiniones (Google + web) ---------- */
function estrellasHtml(v) { return '<span class="bo-stars" role="img" aria-label="' + nf.format(v) + ' de 5">' + Array.from({ length: 5 }, (_, i) => '<i style="--part:' + Math.min(100, Math.max(0, (v - i) * 100)) + '%">' + I('star') + '<span>' + I('star') + '</span></i>').join('') + '</span>'; }
function pintarOpinionesGoogle() {
  // Sin números cargados a mano: el puntaje y la cantidad de opiniones los muestra Google en el mapa, siempre al día
  const p = pid();
  $('#google-box').innerHTML = p && DIS.reviews.google !== false ? '<div class="bo-card bo-rating-card"><div class="bo-rating"><div class="bo-rating-copy"><b>Opiniones en Google</b><span class="sub">El puntaje y la cantidad de opiniones al día los ves en el mapa de Google.</span></div><span class="bo-gmark" aria-hidden="true">' + I('google') + '</span></div>' +
    '<div class="bo-actions"><a class="bo-cta bo-outline" href="https://search.google.com/local/reviews?placeid=' + p + '" target="_blank" rel="noopener">' + esc(DIS.reviews.view) + '</a><a class="bo-cta" href="https://search.google.com/local/writereview?placeid=' + p + '" target="_blank" rel="noopener">' + esc(DIS.reviews.post) + '</a></div></div>' : '';
  $('#review-form').hidden = T.resenas_activas === false || DIS.reviews.write === false;
  $('#web-rating').hidden = $('#reviews').hidden = DIS.reviews.local === false;
}
async function cargarOpiniones() {
  try { const { data, error } = await sb.rpc('resenas_publicas'); if (!error && data) { OP = data; pintarOpiniones(); } } catch (e) { }
}
function pintarOpiniones() {
  const d = OP; if (!d) return;
  if (!d.total) { $('#web-rating').innerHTML = '<b>Todavía no hay opiniones en esta página</b>'; $('#reviews').innerHTML = T.resenas_activas === false ? '' : '<p class="sub vacio-op">¡Sé el primero en dejar la tuya!</p>'; return; }
  const prom = Number(d.promedio);
  $('#web-rating').innerHTML = '<b>' + d.total + (d.total == 1 ? ' opinión' : ' opiniones') + ' en esta página</b><div class="bo-score"><b>' + prom.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '</b>' + estrellasHtml(prom) + '</div>';
  const its = OP_TODAS ? d.items : d.items.slice(0, 4);
  $('#reviews').innerHTML = its.map(o => '<article class="bo-card bo-review"><div class="bo-writer"><div class="bo-grow"><span class="bo-initial" aria-hidden="true">' + esc(Array.from(String(o.nombre || '?').trim())[0] || '?').toUpperCase() + '</span><div><b>' + esc(o.nombre) + '</b><time>' + esc(o.fecha) + '</time></div></div>' + estrellasHtml(Number(o.estrellas)) + '</div>' + (o.comentario ? '<p>' + esc(o.comentario) + '</p>' : '') + '</article>').join('') +
    (d.items.length > 4 ? boton('masop', OP_TODAS ? 'Ver menos opiniones' : 'Ver más opiniones', '', 'textbtn wide') : '');
}
function prepararOpiniones() {
  $('#stars').insertAdjacentHTML('beforeend', [1, 2, 3, 4, 5].map(i => '<label class="bo-choice"><input type="radio" name="stars" value="' + i + '" aria-label="' + i + (i === 1 ? ' estrella' : ' estrellas') + '">' + I('star') + '</label>').join(''));
  const rs = all('.bo-choice input');
  const marcar = () => { const k = rs.findIndex(x => x.checked); ESTRELLAS = k + 1; rs.forEach((el, i) => el.parentElement.classList.toggle('is-on', i <= k)); };
  rs.forEach(el => el.addEventListener('change', marcar));
  $('#review-form').addEventListener('submit', async e => {
    e.preventDefault(); const msg = $('#rv-msg'), nom = $('#rv-nombre'), ok = $('#rv-ok');
    if (DIS_PREVIA) { msg.textContent = 'Vista previa del diseño: no se envían opiniones.'; return; }
    if (!ESTRELLAS) { msg.textContent = 'Elegí de una a cinco estrellas.'; rs[0].focus(); return; }
    if (nom.value.trim().length < 2) { msg.textContent = 'Escribí tu nombre.'; nom.focus(); return; }
    ok.disabled = true; msg.textContent = '';
    try {
      const { data, error } = await sb.rpc('resena_enviar', { p: { nombre: nom.value.trim(), estrellas: ESTRELLAS, comentario: $('#rv-texto').value.trim(), visitante: visitante(), sitio: $('#rv-sitio').value } });
      if (error || !data) throw error || new Error('sin respuesta');
      msg.textContent = data.mensaje;
      if (data.ok) { $('#review-form').reset(); ESTRELLAS = 0; rs.forEach(el => el.parentElement.classList.remove('is-on')); cargarOpiniones(); }
    } catch (er) { msg.textContent = 'No se pudo enviar. Tu opinión sigue escrita: probá de nuevo en un rato.'; }
    ok.disabled = false;
  });
}

/* ---------- Visitas (anónimas, solo en el sitio publicado) ---------- */
function visitante() { try { let v = localStorage.getItem('pb_vis'); if (!v) { v = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('pb_vis', v); } return v; } catch (e) { return null; } }
function dispositivo() { const w = Math.min(screen.width, innerWidth); return /iPad|Tablet/i.test(navigator.userAgent) || (w >= 600 && w < 1024 && 'ontouchstart' in window) ? 'tablet' : /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'celular' : 'pc'; }
const VISTAS = new Set();
function visita(tipo, extra = {}) {
  if (!PRODUCCION || DIS_PREVIA) return;
  const k = tipo + ':' + (extra.producto_id || extra.categoria || ''); if (VISTAS.has(k)) return; VISTAS.add(k);
  try { sb.rpc('registrar_visita', { p: { tipo, visitante: visitante(), lista: LISTA, dispositivo: dispositivo(), ...extra } }).then(() => { }, () => { }); } catch (e) { }
}

/* ---------- Copiar ---------- */
function copiar(s) {
  const res = $('#copyresult');
  const plan = () => { const el = $('#copytext'); if (el) { el.focus(); el.select(); } if (res) res.textContent = el ? 'Seleccioná el texto y elegí Copiar.' : 'Mantené presionado el número para copiarlo.'; };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(() => { if (res) res.textContent = 'Copiado.'; }, plan); else plan();
}

/* ---------- Acciones ---------- */
function accion(b) {
  const a = b.dataset.do, id = b.dataset.id;
  switch (a) {
    case 'up': arriba(); break;
    case 'home': cerrarPanel(); filtrar('Todo'); slide = 0; pintarSlide(); arriba(true); break;
    case 'mode': if (id !== LISTA) cambiarLista(id); break;
    case 'browse': cerrarPanel(); filtrar('Todo'); break;
    case 'cat': cerrarPanel(); filtrar(id); celebrar(); break;
    case 'clear': filtrar('Todo'); $('#search').focus({ preventScroll: true }); break;
    case 'go': ir(id); break;
    case 'reload': CACHE = {}; cambiarLista(LISTA, true); break;
    case 'conditions': { const t = $('#terms'); t.hidden = !t.hidden; $('#conditions').setAttribute('aria-expanded', String(!t.hidden)); $('#conditions strong').innerHTML = (t.hidden ? esc(DIS.catalog.terms) : 'Ocultar condiciones') + ' ' + I('chevron-down'); break; }
    case 'prevcats': case 'morecats': { const el = $('#cats'); el.scrollTo({ left: el.scrollLeft + (a === 'morecats' ? 1 : -1) * el.clientWidth * .75, behavior: suave() }); break; }
    case 'video': abrir('video', id); break;
    case 'zoom': abrir('zoom', id + ':' + (b.dataset.n || 0)); break;
    case 'magnify': { const on = b.getAttribute('aria-pressed') === 'true'; b.setAttribute('aria-pressed', String(!on)); if (!on) requestAnimationFrame(() => { const f = b.parentElement; f.scrollLeft = (f.scrollWidth - f.clientWidth) / 2; f.scrollTop = (f.scrollHeight - f.clientHeight) / 2; }); break; }
    case 'branches': abrir('branches'); sucCargar(); break;
    case 'sucrecargar': sucCargar(); break;
    case 'sucfoto': { const al = $('.branch-album'); if (al) al.scrollLeft = Number(id) * al.clientWidth; break; }
    case 'dot': moverSlide(Number(id), true); break;
    case 'slide': moverSlide(Number(id)); break;
    case 'close': cerrarPanel(); break;
    case 'back': volver(); break;
    case 'less': case 'more': cambiarCantidad(b, a === 'less' ? -1 : 1); break;
    case 'add': agregar(id); break;
    case 'remove': delete carro()[id]; delete step[id]; guardar(); marcar(id); sincronizar(id); actualizarCarro('change'); refrescar(true); break;
    case 'confirmempty': CARROS[LISTA] = {}; step = {}; guardar(); pintar(); actualizarCarro(); volver(); break;
    case 'checkout': if (!totales().falta) abrir('checkout'); break;
    case 'quien': NUEVO = id === '1'; guardarBorrador(); refrescar(true); if ($('#dni').value) revisarDni(); (NUEVO ? $('#nombre') : $('#dni')).focus(); break;
    case 'usardni': $('#dni').value = id; draft.dni = id; marcarError('dni', ''); limpiarAyuda(); revisarDni(); $('#dni').focus({ preventScroll: true }); aviso('Listo: pusimos tu DNI.'); break;
    case 'share': compartir(id); break;
    case 'copy': copiar($('#copytext').value); break;
    case 'copyphone': copiar('+' + wa()); break;
    case 'opinar': cerrarPanel(); ir('review-form'); setTimeout(() => { const s = $('.bo-choice input'); if (s) s.focus({ preventScroll: true }); }, 500); break;
    case 'masop': OP_TODAS = !OP_TODAS; pintarOpiniones(); break;
    default: abrir(a, id || '');
  }
}
function guardarBorrador() { ['nombre', 'celular', 'dni', 'nota'].forEach(k => { const el = document.getElementById(k); if (el) draft[k] = el.value; }); }
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) { e.preventDefault(); accion(b); } });
panel.addEventListener('cancel', e => { e.preventDefault(); volver(); });
panel.addEventListener('click', e => { if (e.target === panel) { const r = panel.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cerrarPanel(); } });
panel.addEventListener('input', e => { if (e.target.closest('#checkout-form')) { draft[e.target.id] = e.target.value; marcarError(e.target.id, ''); if (e.target.id === 'dni') limpiarAyuda(); } });
panel.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'checkout-form') registrar(); });
$('#search').addEventListener('input', e => { term = e.target.value.trim(); selected = 'Todo'; $('#terms').hidden = true; $('#conditions').setAttribute('aria-expanded', 'false'); $('#cats').scrollLeft = 0; pintar(); });
$('#search').addEventListener('keydown', e => { if (e.key === 'Enter') { e.target.blur(); ir('catalog'); } });
$('#sort').addEventListener('change', e => { sort = e.target.value; pintar(); });
$('#cats').addEventListener('scroll', catsVisibility);
window.addEventListener('resize', () => { catsVisibility(); tamBuscador(); });
$('#categories').addEventListener('wheel', moverCategorias, { passive: false });
$('#cats').addEventListener('keydown', ev => { if (!['ArrowLeft', 'ArrowRight'].includes(ev.key)) return; const el = ev.key === 'ArrowRight' ? ev.target.nextElementSibling : ev.target.previousElementSibling; if (el) { ev.preventDefault(); el.focus(); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } });
document.addEventListener('focusin', ev => { if (ev.target.matches('.qty')) ev.target.select(); });
document.addEventListener('click', ev => { if (ev.target.matches('.qty')) ev.target.select(); });
document.addEventListener('keydown', ev => { if (!ev.target.matches('.qty')) return; if (ev.key === 'Enter') { ev.preventDefault(); ev.target.blur(); } if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); cambiarCantidad(ev.target, ev.key === 'ArrowUp' ? 1 : -1); ev.target.select(); } });
document.addEventListener('input', ev => { const el = ev.target; if (!el.matches('.qty')) return; const box = el.closest('.stepper'), id = box.dataset.product, raw = el.value.trim(); if (!raw || raw === '0') return;
  if (!/^\d+$/.test(raw) || +raw > LIMITE) { el.value = valorActual(box); el.select(); aviso('Ingresá una cantidad entera de 1 a ' + nf.format(LIMITE) + '.'); return; }
  if (+raw >= 1) ponerCantidad(box, +raw, el); });
document.addEventListener('focusout', ev => { if (ev.target.matches('.qty')) confirmarCantidad(ev.target); });
window.addEventListener('hashchange', () => { if (location.hash === '#sucursales') { abrir('branches'); sucCargar(); } });
document.addEventListener('focusin', e => { if (e.target.matches('#scroll input:not([type=radio]), #scroll textarea')) document.body.classList.add('teclado'); });
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('#scroll input:not([type=radio]), #scroll textarea')) document.body.classList.remove('teclado'); }, 50));
{ let tc; $('#hero').addEventListener('touchstart', e => tc = e.touches[0], { passive: true });
  $('#hero').addEventListener('touchend', e => { if (!tc) return; const dx = e.changedTouches[0].pageX - tc.pageX, dy = e.changedTouches[0].pageY - tc.pageY; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) moverSlide(dx > 0 ? -1 : 1); tc = null; }, { passive: true }); }

/* ---------- Diseño de Página: textos, colores y bloques que maneja el panel ---------- */
const pasos = () => ((DIS.how && DIS.how.items) || []).filter(x => x && x.label).map(x => [x.label, x.body || '']);
function fotosNosotros() {
  const fs = (DIS.gallery || []).filter(g => g && disFoto(g.photo));
  if (!fs.length) return '';
  if (fs.length === 1) return '<img class="store-photo" src="' + esc(disFoto(fs[0].photo)) + '" alt="' + esc(fs[0].caption || 'Pirotecnia Boom') + '">';
  return '<div class="branch-album about-album">' + fs.map((g, i) => '<figure><img src="' + esc(disFoto(g.photo)) + '" alt="' + esc(g.caption || 'Pirotecnia Boom') + '"' + (i ? ' loading="lazy"' : '') + '>' + (g.caption ? '<figcaption>' + esc(g.caption) + '</figcaption>' : '') + '</figure>').join('') + '</div>';
}
function redes() { const ig = instagram(); return (DIS.social || []).filter(r => r && r.label && disUrl(r.url) && disUrl(r.url) !== ig); }
const redesFilas = () => redes().map(r => filaLink(disUrl(r.url), /instagram/i.test(r.url) ? 'camera' : /wa\.me|whatsapp/i.test(r.url) ? 'wa' : 'external-link', esc(r.label))).join('');
function textoEn(el, viejo, nuevo) {
  if (!el || nuevo == null) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.nodeValue.trim(); if (t) { if (t !== nuevo) n.nodeValue = n.nodeValue.replace(t, nuevo); el.dataset.txt = nuevo; return; } }
}
const ponerTexto = (sel, campo) => { const el = typeof sel === 'string' ? $(sel) : sel; if (el) textoEn(el, null, campo); };
function cssDiseno() {
  const c = DIS.colors || {}, b = DIS_BASE.colors, l = DIS.look || {}, k = DIS.catalog || {}, r = [];
  const hex = v => /^#[0-9a-f]{6}$/i.test(String(v || ''));
  const vars = [];
  if (hex(c.red) && c.red !== b.red) vars.push('--red:' + c.red, '--ruby:' + c.red, '--hot:' + c.red);
  if (hex(c.burg) && c.burg !== b.burg) vars.push('--burg:' + c.burg, '--brandy:' + c.burg);
  if (hex(c.gold) && c.gold !== b.gold) vars.push('--gold:' + c.gold);
  if (hex(c.ink) && c.ink !== b.ink) vars.push('--ink:' + c.ink);
  if (hex(c.paper) && c.paper !== b.paper) vars.push('--paper:' + c.paper);
  if (vars.length) r.push(':root{' + vars.join(';') + '}');
  if (hex(c.paper) && c.paper !== b.paper) r.push('body,.app{background:' + c.paper + '}');
  const fuentes = { Inter: 'Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif', sistema: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif', Arial: 'Arial,Helvetica,sans-serif', Georgia: 'Georgia,"Times New Roman",serif' };
  if (l.font && l.font !== 'Inter' && fuentes[l.font]) r.push(':root,body,button,input,select,textarea{font-family:' + fuentes[l.font] + '}');
  const tam = Number(l.size); if (tam >= 14 && tam <= 19 && tam !== 16) r.push(':root{font-size:' + tam + 'px}');
  const red = Number(l.round); if (red > 0 && red <= 28) r.push('.product,.hero,.block,.bo-card,.branch-card,.btn,.chip,.mode,.conditions,.search{border-radius:' + red + 'px}');
  if (l.water === false) r.push('.ghostbrand{display:none!important}');
  if (l.sparks === false) r.push('.brand-pattern{display:none!important}');
  const luz = Number(l.light); if (l.sparks !== false && luz >= 20 && luz < 100) r.push('.brand-pattern{opacity:' + (luz / 100) + '}');
  const w = Number(k.wide), m = Number(k.small);
  if (w >= 3 && w <= 6 && w !== 6) r.push('@media (min-width:1101px){.grid{grid-template-columns:repeat(' + w + ',minmax(0,1fr))}}');
  if (m >= 1 && m <= 2 && m !== 2) r.push('@media (max-width:620px){.grid{grid-template-columns:repeat(' + m + ',minmax(0,1fr))}}');
  let st = $('#dis-css'); if (!r.length) { if (st) st.remove(); return; }
  if (!st) { st = document.createElement('style'); st.id = 'dis-css'; document.head.append(st); }
  st.textContent = r.join('\n');
}
function pintarAvisos() {
  const vs = (DIS.notices || []).map((n, i) => ({ n, i })).filter(x => disVigente(x.n, LISTA));
  const html = pos => vs.filter(x => (x.n.position || 'inicio') === pos).map(({ n, i }) => '<div class="aviso-dis" role="note">' + I('info') + '<div><b>' + esc(n.title || 'Aviso') + '</b>' + (n.body ? '<p>' + disRico(n.body) + '</p>' : '') + '</div></div>').join('');
  const f = $('#avisos-franja'), a = $('#avisos');
  if (f) { f.innerHTML = html('franja'); f.hidden = !f.innerHTML; }
  if (a) { a.innerHTML = html('inicio'); a.hidden = !a.innerHTML; }
}
let ordenInicial = false;
function aplicarDiseno(previa = false) {
  const d = DIS;
  document.title = d.seo.title || DIS_BASE.seo.title;
  const md = document.querySelector('meta[name=description]'); if (md && d.seo.description) md.content = d.seo.description;
  cssDiseno();
  // Encabezado
  all('.slogan').forEach(el => el.textContent = d.brand.slogan || DIS_BASE.brand.slogan);
  ponerTexto('.top .contact button', d.brand.city || DIS_BASE.brand.city);
  ponerTexto('.faq-home', d.brand.faq || DIS_BASE.brand.faq);
  $('.top').hidden = d.brand.top === false;
  const esc2 = Number(d.brand.scale); $('.brand img').style.height = esc2 && esc2 !== 100 && esc2 >= 70 && esc2 <= 140 ? 'calc(var(--logo-h, 64px) * ' + (esc2 / 100) + ')' : '';
  // Modalidades y catálogo
  ponerTexto('.mode[data-id=MAYORISTA] small', d.catalog.may); ponerTexto('.mode[data-id=MINORISTA] small', d.catalog.min);
  if ($('#conditions') && $('#conditions').getAttribute('aria-expanded') !== 'true') $('#conditions strong').innerHTML = esc(d.catalog.terms) + ' ' + I('chevron-down');
  $('.sort').hidden = d.catalog.sort === false;
  if (!ordenInicial && ['normal', 'cat', 'asc', 'desc', 'name'].includes(d.catalog.order)) { sort = d.catalog.order; $('#sort').value = sort; ordenInicial = true; }
  ponerTexto('#reset-filter', d.catalog.reset);
  // Opiniones
  ponerTexto('#op-titulo', d.reviews.title); ponerTexto('#review-form h2', d.reviews.form);
  $('#rv-nombre').placeholder = d.reviews.name; $('#rv-nombre').setAttribute('aria-label', d.reviews.name);
  $('#rv-texto').placeholder = d.reviews.message; $('#rv-texto').setAttribute('aria-label', d.reviews.message);
  ponerTexto('#rv-ok', d.reviews.send);
  // Dónde estamos
  ponerTexto('#ub-titulo', d.contact.title); ponerTexto('.branch-more', d.contact.branch); ponerTexto('#como-llegar', d.contact.route);
  ponerTexto('.location-about b', d.contact.about); ponerTexto('.location-about span', d.contact.aboutSub);
  const portada = (d.gallery || []).find(g => g && disFoto(g.photo));
  const la = $('.location-about'); if (la) { la.hidden = d.contact.cover === false; const im = la.querySelector('img'); if (portada && im && im.getAttribute('src') !== disFoto(portada.photo)) im.src = disFoto(portada.photo); }
  $('#mapa').hidden = $('#abrir-maps').hidden = d.contact.map === false;
  // Pedido
  all('[data-do=cart]').forEach(b => ponerTexto(b, d.order.label));
  $('#dock-wa').hidden = d.order.float === false; ponerTexto('#dock-wa', d.order.whats);
  // Pie
  ponerTexto('.foot-logo strong', d.footer.name); ponerTexto('.foot-logo p', d.footer.tag); ponerTexto('.foot-slogan', d.footer.slogan || d.brand.slogan);
  ponerTexto('.helpbtn', d.footer.help); $('.helpbtn').hidden = !d.footer.help;
  ponerTexto('.legal', d.footer.note); $('.legal').hidden = !d.footer.note;
  const nav = $('.foot nav'), ig = $('#foot-ig'), fw = $('#foot-wa');
  const links = (d.footer.links || []).filter(x => x && x.label).map(x => x.dest === 'link' ? (disUrl(x.url) ? '<a href="' + esc(disUrl(x.url)) + '" target="_blank" rel="noopener">' + esc(x.label) + '</a>' : '') : '<button data-do="' + esc(x.dest) + '">' + esc(x.label) + '</button>').join('') +
    (d.safety.active && d.safety.body ? '<button data-do="safety">' + esc(d.safety.title || 'Información preventiva') + '</button>' : '') +
    redes().map(r => '<a href="' + esc(disUrl(r.url)) + '" target="_blank" rel="noopener" class="red-dis">' + esc(r.label) + '</a>').join('');
  if (nav.dataset.links !== links) { nav.dataset.links = links; Array.from(nav.children).forEach(ch => { if (ch !== ig && ch !== fw) ch.remove(); }); ig.insertAdjacentHTML('beforebegin', links); }
  pintarAvisos();
  if (DIS_PREVIA && !$('#previa-dis')) document.body.insertAdjacentHTML('beforeend', '<div id="previa-dis" role="status">Vista previa del diseño · no se registran pedidos ni opiniones</div>');
  if (previa) {
    pintarAccesos(); tamBuscador(); pintarModo(); armarSlides(); pintar(); actualizarCarro(); pintarOpinionesGoogle(); if (OP) pintarOpiniones(); pintarContacto();
    if (overlay) refrescar(true);
  }
}

/* ---------- Inicio ---------- */
(async () => {
  all('[data-i]').forEach(el => { el.outerHTML = I(el.dataset.i); });
  await cargarDiseno(sb); aplicarDiseno(); prepararCarrusel();
  pintarAccesos(); pintarFondo(); tamBuscador();
  document.querySelector('.faq-home').insertAdjacentHTML('afterbegin', I('circle-help'));
  prepararOpiniones(); sucCargar();
  const qs = new URLSearchParams(location.search);
  if (qs.get('l') === 'min') LISTA = 'MINORISTA';
  await cambiarLista(LISTA, true);
  cargarOpiniones(); visita('pagina'); programarAnimLogo();
  const ct = qs.get('c');
  if (ct) { const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); const c = ct.toLowerCase() === 'ofertas' ? 'Ofertas' : categorias().find(x => slug(x) === slug(ct)); if (c) filtrar(c); }
  if (qs.has('ayuda')) abrir('how');
  const cod = qs.get('p'); if (cod) { const p = PROD.find(x => String(x.codigo).toLowerCase() === cod.toLowerCase()); if (p) abrir('product', p.producto_id); }
  if (location.hash === '#sucursales') { abrir('branches'); sucCargar(); }
})();
