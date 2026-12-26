'use strict';
/* Pirotecnia Boom · Diseño de Página.
   DIS_BASE es exactamente lo que la tienda muestra hoy. Si no hay un diseño publicado, o si no se puede leer,
   la tienda usa DIS_BASE y queda igual que siempre. El diseño solo cambia presentación y textos: nunca precios,
   productos, mínimos, descuentos ni el registro de pedidos (eso sigue saliendo del sistema). */
const DIS_BASE = {
  carousel: { active: true, auto: true, seconds: 7, effect: 'none', arrows: true, dots: true, progress: false, pin: false },
  banners: [
    { uid: 'logo', kind: 'logo', label: 'Logo animado', active: false, seconds: 12, slogan: 'FESTEJE SEGURO', alt: 'Pirotecnia Boom · Festeje seguro' },
    { uid: 'nosotros', kind: 'normal', label: 'Salta Capital', icon: 'store', title: 'Más de *40 años*\nde trayectoria', description: 'Conocé nuestro local y la historia de Boom.', cta: 'Conocé Boom', act: 'about', target: '', url: '', photo: '', mobile: '', alt: '', fit: false, align: 'center', art: false, active: true, seconds: 7 },
    { uid: 'guia', kind: 'normal', label: 'Guía de compra', icon: 'book-open', title: 'Tu pedido en\n*5 pasos*', description: 'Elegí tu lista, armá el pedido y confirmalo.', cta: 'Cómo comprar', act: 'how', target: '', url: '', photo: 'auto', mobile: '', alt: '', fit: false, align: 'center', art: false, active: true, seconds: 7 },
    { uid: 'pagos', kind: 'normal', label: 'Envíos y pagos', icon: 'truck', title: 'Pagos\n*y entregas*', description: 'Conocé las formas de pago, envío y retiro.', cta: 'Ver opciones', act: 'pay', target: '', url: '', photo: '', mobile: '', alt: '', fit: false, align: 'center', art: false, active: true, seconds: 7 },
    { uid: 'opiniones', kind: 'normal', label: 'Opiniones', icon: 'star', title: 'Opiniones de\n*clientes*', description: 'Leé sus experiencias y compartí la tuya.', cta: 'Ver opiniones', act: 'go', target: 'opiniones', url: '', photo: '', mobile: '', alt: '', fit: false, align: 'center', art: false, active: true, seconds: 7 },
    { uid: 'tortas', kind: 'normal', label: 'Tortas', icon: 'sparkles', title: 'Tortas para el *gran final*', description: 'Grandes y medianas, de muchos tiros y colores.', cta: 'Ver tortas', act: 'cat', target: 'Tortas grandes', cats: 'Tortas grandes, Tortas medianas', url: '', photo: 'auto', mobile: '', alt: '', fit: false, align: 'center', art: false, active: true, seconds: 7 },
    { uid: 'candelas', kind: 'normal', label: 'Candelas', icon: 'sparkles', title: 'Candelas y *luces de colores*', description: 'Para festejos, egresados y eventos.', cta: 'Ver candelas', act: 'cat', target: 'Candelas', cats: 'Candelas', url: '', photo: 'auto', mobile: '', alt: '', fit: false, align: 'center', art: false, active: true, seconds: 7 },
    { uid: 'infantil', kind: 'normal', label: 'Infantil', icon: 'sparkles', title: 'Para disfrutar *en familia*', description: 'Bengalitas, estrellitas y más.', cta: 'Ver infantil', act: 'cat', target: 'Infantil', cats: 'Infantil', url: '', photo: 'auto', mobile: '', alt: '', fit: false, align: 'center', art: false, active: true, seconds: 7 },
    { uid: 'volcanes', kind: 'normal', label: 'Volcanes', icon: 'sparkles', title: 'Volcanes *y fuentes*', description: 'Lluvias de chispas y colores desde el piso.', cta: 'Ver volcanes', act: 'cat', target: 'Volcanes', cats: 'Volcanes', url: '', photo: 'auto', mobile: '', alt: '', fit: false, align: 'center', art: false, active: true, seconds: 7 },
    { uid: 'misil', kind: 'normal', label: 'Bases de misil', icon: 'sparkles', title: 'Bases *de misil*', description: 'De muchos tiros, para cielos llenos de color.', cta: 'Ver bases de misil', act: 'cat', target: 'Bases de misil', cats: 'Bases de misil', url: '', photo: 'auto', mobile: '', alt: '', fit: false, align: 'center', art: false, active: true, seconds: 7 },
    { uid: 'giratorios', kind: 'normal', label: 'Giratorios', icon: 'sparkles', title: '*Giratorios*', description: 'Helicópteros, abejitas, drones y más.', cta: 'Ver giratorios', act: 'cat', target: 'Giratorios', cats: 'Giratorios', url: '', photo: 'auto', mobile: '', alt: '', fit: false, align: 'center', art: false, active: true, seconds: 7 }],
  brand: { slogan: 'FESTEJE SEGURO', city: 'Salta Capital', faq: 'Preguntas frecuentes', search: '', top: true, scale: 100 },
  menu: [
    { uid: 'how', dest: 'how', label: 'Cómo comprar', icon: 'book-open', target: '', url: '', active: true },
    { uid: 'pay', dest: 'pay', label: 'Envíos y pagos', icon: 'truck', target: '', url: '', active: true },
    { uid: 'about', dest: 'about', label: 'Nosotros', icon: 'store', target: '', url: '', active: true },
    { uid: 'op', dest: 'go', label: 'Opiniones', icon: 'star', target: 'opiniones', url: '', active: true },
    { uid: 'branches', dest: 'branches', label: 'Sucursales', icon: 'map-pin', target: '', url: '', active: true },
    { uid: 'contact', dest: 'contact', label: 'Contacto', icon: 'message-circle', target: '', url: '', active: true }],
  notices: [],
  colors: { red: '#aa1027', burg: '#570b1a', gold: '#ffce39', ink: '#2b1d21', paper: '#f8f6f5' },
  look: { font: 'Inter', size: 16, round: 0, water: true, sparks: true, light: 100 },
  catalog: { wide: 6, small: 2, title: 'Catálogo', sort: true, order: 'normal', count: true, may: 'Por display', min: 'Por unidad', terms: 'Ver condiciones', reset: 'Ver todo el catálogo' },
  cats: [],
  product: { detail: 'Detalles del producto', video: 'Ver video', sku: 'Código', share: 'Compartir producto', add: 'Agregar', cart: 'Agregar a mi pedido', category: true },
  order: { label: 'Mi pedido', float: true, whats: 'WhatsApp', note: 'Los importes finales los confirma el sistema al registrar el pedido. El envío y el pago se coordinan por WhatsApp.', data: 'Con estos datos registramos tu pedido y te contactamos por WhatsApp para confirmarlo.', reward: '¡Seguí sumando!', show: true },
  contact: { title: 'Dónde estamos', text: 'Consultá los horarios por WhatsApp', message: '¡Hola! 👋 Estoy visitando la página web de Pirotecnia BOOM y quisiera realizar una consulta. ¿Podrían ayudarme?', map: true, branch: 'Ver sucursales', route: 'Cómo llegar', about: 'Conocé Boom', aboutSub: 'Más de 40 años de trayectoria', cover: true },
  reviews: { title: 'Opiniones', form: 'Dejanos tu opinión acá', send: 'Enviar opinión', name: 'Tu nombre', message: 'Contanos cómo te fue (opcional)', google: true, local: true, write: true, view: 'Ver opiniones', post: 'Dejá tu reseña en Google' },
  how: { title: 'Tu pedido en {pasos} pasos', intro: 'No necesitás una cuenta. El pedido se registra en la web y se confirma por WhatsApp.', items: [
    { label: 'Elegí una modalidad', body: 'Mayorista por display o Minorista por unidad. Revisá el mínimo y la presentación de cada producto.' },
    { label: 'Buscá y agregá productos', body: 'Filtrá por categoría o escribí un nombre o código. Elegí la cantidad y tocá «Agregar».' },
    { label: 'Revisá tu pedido', body: 'Confirmá cantidades, mínimo de compra, ofertas y descuentos en «Mi pedido».' },
    { label: 'Completá tus datos', body: 'Nombre y apellido, celular con WhatsApp y DNI, que es obligatorio. Podés agregar un comentario.' },
    { label: 'Confirmá por WhatsApp', body: 'Registrar el pedido es el primer paso. Después enviás el mensaje y Boom confirma el stock, el pago y la entrega.' }] },
  pay: { title: 'Pagos y entregas', intro: 'Antes de pagar, esperá la confirmación de Boom por WhatsApp.', methods: 'Efectivo\nTransferencia\nTodas las tarjetas', note: 'La web no procesa pagos.', shipping: 'Envíos',
    coverage: '¿Hay cobertura en mi localidad?', coverageBody: 'La disponibilidad depende del destino y de las restricciones de cada lugar.', cost: '¿Cuánto cuesta y cuándo llega?', costBody: 'El costo y el plazo se confirman por WhatsApp según la localidad.', pickup: 'Retiro en Salta Capital', pickupBody: 'Coordiná el horario antes de acercarte.' },
  privacy: [
    { label: 'Datos de tu pedido', body: 'Usamos tu nombre, tu celular y tu DNI solo para registrar el pedido, identificarte como cliente y contactarte por WhatsApp. No los publicamos ni los compartimos con terceros.' },
    { label: 'Opiniones', body: 'Las opiniones que dejás en la página se publican con el nombre que escribas. Boom puede ocultar las que no respeten las reglas.' },
    { label: 'Estadísticas', body: 'El sitio cuenta visitas de forma anónima, sin datos personales, para saber qué productos interesan más.' },
    { label: 'Enlaces externos', body: 'Google Maps, Instagram y WhatsApp aplican sus propias condiciones.' }],
  seo: { title: 'Pirotecnia Boom · Catálogo', description: 'Catálogo de Pirotecnia Boom. Armá tu pedido y envialo por WhatsApp.' },
  about: { kicker: 'Pirotecnia Boom', title: 'Más de 40 años de trayectoria', subtitle: 'Un local para conocernos', body: 'Somos una empresa salteña con más de cuatro décadas en el rubro. Atendemos a clientes mayoristas y minoristas en Salta Capital.' },
  gallery: [{ photo: 'local', caption: 'Fachada del local de Pirotecnia Boom en Salta Capital' }],
  hours: { active: false, rows: [{ days: 'Lunes a viernes', hours: '' }, { days: 'Sábados', hours: '' }, { days: 'Domingos y feriados', hours: '' }], note: '' },
  social: [],
  faq: [
    { q: '¿Tengo que crear una cuenta?', a: 'No. Para ver el catálogo y armar un pedido no hace falta una cuenta.' },
    { q: '¿Cuál es la compra mínima?', a: '{minimos}' },
    { q: '¿Cómo funcionan los descuentos?', a: '{descuentos}' },
    { q: '¿Cómo pago?', a: 'Con efectivo, transferencia o todas las tarjetas. El pago se coordina por WhatsApp después de que Boom confirma el pedido. La web no procesa pagos.' },
    { q: '¿Cómo se coordina la entrega?', a: 'Podés retirar en Salta Capital o pedir envío. Indicalo en el comentario. La cobertura, el costo y el plazo se confirman por WhatsApp según el destino.' },
    { q: '¿Qué datos necesito?', a: 'Nombre y apellido, celular con WhatsApp y DNI, que es obligatorio. El CUIT no reemplaza al DNI.' },
    { q: '¿Cuánto dura la reserva de precio?', a: 'Al registrar el pedido, el precio queda reservado por {plazo} horas. Si no se confirma a tiempo, el pedido vence.' },
    { q: '¿Cómo corrijo mi pedido?', a: 'Antes de registrarlo, en «Mi pedido» podés cambiar cantidades o quitar productos. Si ya lo registraste, escribinos por WhatsApp con el número del pedido.' },
    { q: '¿Qué pasa si cambio de lista?', a: 'Cada lista guarda su propio pedido en este dispositivo. Al volver a la otra lista, recuperás lo que habías elegido.' },
    { q: '¿Cómo veo más información de un producto?', a: 'Tocá «Detalles del producto» para ver la foto, el código, la presentación y la disponibilidad.' },
    { q: '¿Qué significa «No disponible en Salta»?', a: 'Son productos que no se pueden vender en la provincia de Salta. Se pueden pedir para otros destinos según las restricciones de cada lugar.', auto: 'no_salta' }],
  safety: { active: false, title: 'Información preventiva', body: '' },
  footer: { name: 'Pirotecnia Boom', tag: 'Más de 40 años de trayectoria', slogan: 'FESTEJE SEGURO', help: '¿Cómo hago mi pedido?', note: 'Venta exclusiva a mayores de 18 años. Precios sujetos a stock.', links: [
    { label: 'Sucursales', dest: 'branches', url: '' }, { label: 'Nosotros', dest: 'about', url: '' }, { label: 'Envíos y pagos', dest: 'pay', url: '' },
    { label: 'Preguntas frecuentes', dest: 'faq', url: '' }, { label: 'Contacto', dest: 'contact', url: '' }, { label: 'Privacidad', dest: 'privacy', url: '' }] }
};

/* Diseño en uso: la base, con lo publicado encima. Cada sección que no venga o venga con otra forma queda como la base. */
let DIS = JSON.parse(JSON.stringify(DIS_BASE));
const DIS_FOTOS = 'https://ounzsqhxzdluqkcszkes.supabase.co/storage/v1/object/public/diseno/';
const DIS_PREVIA = (() => { try { return new URLSearchParams(location.search).get('vista') === 'diseno' && window.parent !== window; } catch (e) { return false; } })();
const DIS_PANEL = ['https://pirotecniaboom.online', 'http://localhost:4177', 'http://127.0.0.1:4177'];

function disMezclar(base, nuevo) {
  if (Array.isArray(base)) return Array.isArray(nuevo) ? nuevo : base;
  if (base && typeof base === 'object') {
    const r = {}; const n = nuevo && typeof nuevo === 'object' && !Array.isArray(nuevo) ? nuevo : {};
    for (const k of Object.keys(base)) r[k] = k in n ? disMezclar(base[k], n[k]) : base[k];
    return r;
  }
  if (nuevo === undefined || nuevo === null) return base;
  return typeof nuevo === typeof base ? nuevo : base;
}
function disAplicarDatos(c) { DIS = disMezclar(DIS_BASE, c || {}); }
/* Foto del diseño: nombres propios de la tienda o archivos subidos desde el panel (d/<id>.webp|jpg|png) */
function disFoto(k) {
  if (!k) return '';
  if (k === 'local') return 'img/local.webp';
  if (k === 'logo') return 'img/logo.png';
  if (/^d\/[0-9a-f-]{36}\.(webp|jpg|png)$/.test(k)) return DIS_FOTOS + k;
  return '';
}
/* Texto con *énfasis* y saltos de línea, siempre escapado */
function disRico(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
}
/* Enlaces externos permitidos: solo https (o wa.me / Google Maps, que también son https) */
function disUrl(u) { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } }
/* Avisos vigentes: fecha y hora de Salta (UTC−3), y modalidad */
function disVigente(n, lista) {
  if (!n || !n.active) return false;
  if (n.mode && n.mode !== 'todas' && n.mode !== lista) return false;
  const ahora = Date.now();
  const t = s => s ? Date.parse(s + (s.length === 10 ? 'T00:00:00' : '') + '-03:00') : NaN;
  if (n.from && !(t(n.from) <= ahora)) return false;
  if (n.to && !(ahora < t(n.to) + (String(n.to).length === 10 ? 86400000 : 0))) return false;
  return true;
}

/* Carga el diseño publicado. Si tarda más de 2,5 s o falla, se sigue con la base. */
async function cargarDiseno(sb) {
  if (DIS_PREVIA) return new Promise(res => {
    let listo = false;
    const fin = () => { if (!listo) { listo = true; res(); } };
    window.addEventListener('message', e => {
      if (!DIS_PANEL.includes(e.origin) || !e.data || e.data.tipo !== 'diseno') return;
      disAplicarDatos(e.data.contenido);
      if (listo && typeof aplicarDiseno === 'function') aplicarDiseno(true); else fin();
    });
    try { window.parent.postMessage({ tipo: 'diseno-listo' }, '*'); } catch (e) { }
    setTimeout(fin, 4000);
  });
  try {
    const r = await Promise.race([sb.rpc('diseno_publicado'), new Promise(res => setTimeout(() => res(null), 2500))]);
    if (r && !r.error && r.data && typeof r.data === 'object' && r.data.contenido) disAplicarDatos(r.data.contenido);
  } catch (e) { }
}
