// Abre el atlas cuando no hay conexión. Los archivos los guarda js/copia.js con la página ya cargada; aquí solo se decide, cada
// vez que se abre, de dónde sale todo:
//
//   no hay conexión, o la web tarda     de la copia
//   hay conexión y es la misma versión  de la copia, que es igual y no gasta datos
//   hay conexión y es otra versión      de la web, y la página hace luego una copia nueva
//
// GitHub pone a todos los archivos la fecha de la última subida, así que la de index.html basta para saber si hay otra versión.
//
// Para quitarlo del todo, deja aquí solo la línea  registration.unregister();  y borra de js/app.js lo que use «copia».
const PREFIJO = 'atlas-anatomico ', // el de js/copia.js: en guilleem8.github.io puede haber otras webs con las suyas
  INDICE = registration.scope,
  PRUEBA = INDICE + 'prueba', // cuántas veces seguidas se ha usado la copia sin que la página llegara a arrancar
  ESPERA = 4000, // milésimas que se espera a la web antes de usar la copia
  paginas = new Map(); // páginas abiertas: la copia de la que salen sus archivos, o false si salen de la web

addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const q = e.request,
    ruta = q.url.split(/[?#]/)[0];
  if (q.method !== 'GET' || !ruta.startsWith(INDICE) || q.headers.has('range') || q.headers.has('x-copia')) return;
  if (q.mode !== 'navigate') e.respondWith(archivo(e));
  else if (ruta === INDICE || ruta === INDICE + 'index.html') e.respondWith(pagina(e));
});

/** la copia completa más nueva; null si no hay */
async function laCopia() {
  try {
    for (const nombre of (await caches.keys()).reverse()) {
      if (!nombre.startsWith(PREFIJO)) continue;
      const c = await caches.open(nombre),
        ficha = await c.match(INDICE + 'completa');
      if (ficha) return { c, nombre, ...(await ficha.json()) };
    }
  } catch {
    /* el navegador no deja guardar nada */
  }
  return null;
}
const guardado = (copia, q) => copia.c.match(q, { ignoreSearch: true, ignoreVary: true });

/** index.html tal como está en la web; nada si falla o tarda más de la cuenta */
function deLaWeb(url, espera) {
  const pide = async () => {
    const r = await fetch(url, { cache: 'no-cache' });
    await r.clone().arrayBuffer(); // que haya llegado entero
    return r;
  };
  return Promise.race([pide().catch(() => null), ...(espera ? [new Promise(si => setTimeout(si, espera))] : [])]);
}
async function pagina(e) {
  const copia = await laCopia(),
    r = await deLaWeb(e.request.url, copia && ESPERA);
  if (r?.redirected || (!copia && !r)) return fetch(e.request); // ha cambiado de sitio, o no hay nada que enseñar
  let usa = copia;
  if (copia && r?.ok) {
    const igual = Math.abs(Date.parse(r.headers.get('last-modified')) - copia.fecha) < 10000;
    if (!igual) usa = null;
    else if ((await cuenta(copia)) > 1) {
      usa = null;
      await caches.delete(copia.nombre); // algo tiene mal: se hará otra
    }
  }
  const hoja = usa && (await guardado(usa, INDICE).catch(() => null));
  if (paginas.size > 30) paginas.clear();
  if (e.resultingClientId) paginas.set(e.resultingClientId, hoja ? usa : false);
  if (!hoja) return r || fetch(e.request);
  await usa.c.put(PRUEBA, new Response((await cuenta(usa)) + 1)).catch(() => {});
  return hoja;
}
async function cuenta(copia) {
  try {
    return +(await (await copia.c.match(PRUEBA)).text());
  } catch {
    return 0; // no hay nada apuntado
  }
}

async function archivo(e) {
  const q = e.request,
    copia = paginas.get(e.clientId);
  if (copia === false) return fetch(q, { cache: 'no-cache' }); // todo de la misma versión que index.html
  const suyo = copia && (await guardado(copia, q).catch(() => null));
  if (suyo) return suyo;
  try {
    return await fetch(q);
  } catch (error) {
    const otra = await laCopia(),
      r = otra && (await guardado(otra, q));
    if (r) return r;
    throw error;
  }
}
