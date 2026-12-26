// Guarda el atlas en el navegador para que se abra sin conexión. Cuándo se usa lo guardado lo decide sin-conexion.js.
// Solo se hace en GitHub Pages: allí todos los archivos llevan la fecha de la última subida, y así se sabe si son de la misma
// versión. En otro servidor habría que buscar otra manera de saberlo.
import { LAMINAS } from './laminas.js';
import { $ } from './interfaz.js';
import { enMarco } from './compartir.js';

const PREFIJO = 'atlas-anatomico ', // el de sin-conexion.js
  A_LA_VEZ = 6,
  // cómo nombra cada clase de archivo a los demás
  NOMBRA = {
    html: /<(?:link|script|img)\b[^>]*?\s(?:href|src)="([^":#]+)"/g,
    css: /url\("?([^":)]+)"?\)/g,
    js: /\b(?:from|import)\s*\(?['"](\.[^'"]+)['"]/g,
    json: /"src":\s*"([^"]+)"/g,
  };
const DE = location.origin + location.pathname.replace(/[^/]*$/, ''), // la carpeta del atlas
  sitio = (u, base = DE) => new URL(u, base).href,
  fecha = r => Date.parse(r.headers.get('last-modified'));

/** avisa(texto, botón, al): dice algo sobre la figura · masInfo(): abre la ventana donde se explica */
export function montarCopia({ avisa, masInfo }) {
  const E = { fase: 'espera', parte: 0 };
  let otraVez = false;

  const copias = async () => {
    const L = [];
    for (const nombre of await caches.keys()) {
      if (!nombre.startsWith(PREFIJO)) continue;
      const c = await caches.open(nombre),
        ficha = await c.match(sitio('completa'));
      L.push({ nombre, c, ficha: ficha && (await ficha.json()) });
    }
    return L;
  };
  async function pide(u) {
    // con «x-copia», sin-conexion.js lo deja pasar: tiene que venir de la web
    const r = await fetch(u, { cache: 'no-cache', headers: { 'x-copia': '1' } });
    if (!r.ok) throw Error(`${u}: ${r.status}`);
    return r;
  }
  /** guarda lo que falte de la versión que hay ahora en la web */
  async function copiar() {
    const indice = await pide(DE),
      cuando = fecha(indice);
    if (indice.headers.get('server') !== 'GitHub.com' || !cuando) return pon('no');
    try {
      await navigator.serviceWorker.register('sin-conexion.js');
    } catch {
      return pon('no');
    }
    const L = await copias(),
      igual = x => Math.abs(x.nombre.slice(PREFIJO.length) - cuando) < 10000,
      hecha = L.find(x => x.ficha && igual(x));
    if (!hecha) {
      pon('guardando');
      const c = L.find(igual)?.c || (await caches.open(PREFIJO + cuando)), // puede haberse quedado a medias
        vistos = new Set();
      let hechos = 0,
        total = 1;
      const guarda = async u => {
          if (!(await c.match(u))) {
            const r = u === DE ? indice : await pide(u);
            if (!(Math.abs(fecha(r) - cuando) < 10000)) throw Error('Se está subiendo otra versión');
            await c.put(u, r);
          }
          E.parte = ++hechos / total;
          pintar();
        },
        texto = async u => (await c.match(u)).text();
      // el programa se recorre de archivo en archivo, siguiendo a quién nombra cada uno
      let faltan = [DE];
      while (faltan.length) {
        faltan.forEach(u => vistos.add(u));
        total = vistos.size + LAMINAS.length + 14;
        const nombrados = await Promise.all(
          faltan.map(async u => {
            const busca = NOMBRA[u === DE ? 'html' : u.split('.').pop()];
            await guarda(u);
            return busca ? [...(await texto(u)).matchAll(busca)].map(m => sitio(m[1], u)) : [];
          }),
        );
        faltan = [...new Set(nombrados.flat())].filter(u => u.startsWith(DE) && !vistos.has(u));
      }
      const atlas = sitio('datos/atlas.json');
      await guarda(atlas);
      const cola = [
        'datos/contenido.json',
        ...JSON.parse(await texto(atlas)).capas.map(c => `datos/${c.f}.json`),
        ...LAMINAS.map(l => `laminas/${l.id}.webp`),
      ].map(u => sitio(u));
      total = hechos + cola.length;
      const obrero = async () => {
        while (cola.length) await guarda(cola.shift());
      };
      try {
        await Promise.all(Array.from({ length: A_LA_VEZ }, obrero));
      } finally {
        cola.length = 0; // si uno falla, que paren los demás
      }
      if (!(Math.abs(fecha(await pide(DE)) - cuando) < 10000)) throw Error('Se ha subido otra versión');
      await c.put(sitio('completa'), new Response(JSON.stringify({ fecha: cuando })));
    }
    for (const x of await copias()) if (!igual(x)) await caches.delete(x.nombre);
    // en la pantalla de inicio es una aplicación más: que no la borre para hacer sitio
    if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) navigator.storage?.persist?.().catch(() => {});
    pon('lista');
    if (!L.some(x => x.ficha)) avisa('El atlas ya se abre sin conexión.', 'Saber más', masInfo);
  }
  async function guardar() {
    otraVez = false;
    try {
      // con el atlas abierto en dos pestañas, solo lo guarda una
      if (navigator.locks) await navigator.locks.request(PREFIJO, copiar);
      else await copiar();
    } catch (error) {
      otraVez = true;
      const hay = await copias().catch(() => null);
      if (!hay) pon('no');
      else if (hay.some(x => x.ficha)) pon('lista');
      else pon(error.name === 'QuotaExceededError' ? 'lleno' : 'fallo');
    }
  }
  addEventListener('online', () => {
    if (otraVez) guardar();
  });

  function pon(fase) {
    E.fase = fase;
    pintar();
  }
  const DICE = {
    espera: () => 'Se guardará en este navegador cuando acabe de cargarse.',
    guardando: () =>
      `Guardando el atlas en este navegador: ${Math.floor(E.parte * 100)} %. Si cierras la página, seguirá la próxima vez.`,
    lista: () =>
      'Guardado. El atlas se abre en este navegador aunque no haya internet. Cuando hay conexión, se pone al día él solo.',
    fallo: () => 'No se ha podido guardar del todo. Seguirá la próxima vez que abras el atlas con conexión.',
    lleno: () => 'No queda sitio en este dispositivo para guardarlo. Ocupa unos 10 MB.',
  };
  function pintar() {
    const s = $('sin-conexion');
    s.hidden = !DICE[E.fase];
    if (s.hidden) return;
    $('sc-estado').textContent = DICE[E.fase]();
  }

  const puede = !enMarco && isSecureContext && 'serviceWorker' in navigator && 'caches' in window;
  if (puede) pintar();
  return {
    estado: E,
    /** la página ha arrancado: si ha salido de la copia, es que la copia está bien */
    arranca() {
      if (puede)
        copias()
          .then(L => L.forEach(x => x.c.delete(sitio('prueba'))))
          .catch(() => {});
    },
    /** guarda el atlas si aún no lo está, o si hay otra versión */
    empieza() {
      if (puede) guardar();
    },
  };
}
