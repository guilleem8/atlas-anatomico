// Enlaces que llevan lo que se está viendo. Ejemplo: #biceps--lamina-brazo-anterior--i-e-v0a9k…
//
// Son hasta tres partes, separadas por dos guiones:
//   1. lo que se abre: lo mismo que pone la página en la dirección (biceps, lamina-codo, nervio-radial-2, pieza-femur…)
//   2. con qué, si hace falta: la lámina o el grupo de debajo, la zona tocada, el músculo resaltado… (ver PARTES)
//   3. cómo se ve: un código con un campo por guion, cada uno con su letra y su valor (ver CAMPOS)
// Los números van en base 36 (cifras y letras) y con un largo fijo. Si algo no se entiende, se deja de lado y lo demás se abre.
import { llano } from './datos.js';

const lim = (x, a, b) => Math.min(b, Math.max(a, x)),
  cifra = (n, largo) =>
    lim(Math.round(n), 0, 36 ** largo - 1)
      .toString(36)
      .padStart(largo, '0'),
  numero = t => parseInt(t, 36),
  trozos = (t, largo) => t.match(new RegExp(`.{${largo}}`, 'g')) || [];

/** «Arteria braquial» → arteria-braquial */
export const slug = n =>
  llano(n)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// una medida repartida en los pasos que dan sus cifras: [desde, hasta, cifras]
const GIRO = 36 ** 2,
  ALTURA = [-90, 90, 2],
  LEJOS = [0, Math.log(700), 2],
  LADO = [-100, 100, 3],
  ALTO = [-60, 240, 3];
const mide = (x, [a, b, n]) => cifra(((x - a) / (b - a)) * (36 ** n - 1), n),
  desmide = (t, [a, b, n]) => a + (numero(t) / (36 ** n - 1)) * (b - a);
const angulos = c => cifra(Math.round(((((c.az % 360) + 360) % 360) / 360) * GIRO) % GIRO, 2) + mide(c.el, ALTURA),
  desangulos = t => {
    const az = (numero(t.slice(0, 2)) / GIRO) * 360;
    return { az: az > 180 ? az - 360 : az, el: desmide(t.slice(2, 4), ALTURA) };
  };

const si = { de: v => (v ? '' : null), a: () => true, forma: /^$/ };
const uno = { de: v => (v == null || v === false ? null : cifra(v, 1)), a: numero, forma: /^[0-9a-z]$/ };
const lista = largo => ({
  de: v => (v?.length ? v.map(n => cifra(n, largo)).join('') : null),
  a: t => trozos(t, largo).map(numero),
  forma: new RegExp(`^([0-9a-z]{${largo}})+$`),
});
/** campo → [letra, cómo se escribe (null si no hay nada que decir) y se lee] */
const CAMPOS = {
  otroLado: ['i', si], // el lado izquierdo del cuerpo; en lo que sale en el izquierdo si no se dice nada, el derecho
  ambos: ['a', si], // un movimiento con los dos lados
  // la cámara { az, el, dist, x, y, z }
  cam: [
    'v',
    {
      de: c => c && angulos(c) + mide(Math.log(c.dist), LEJOS) + mide(c.x, LADO) + mide(c.y, ALTO) + mide(c.z, LADO),
      a: t => ({
        ...desangulos(t),
        dist: Math.exp(desmide(t.slice(4, 6), LEJOS)),
        x: desmide(t.slice(6, 9), LADO),
        y: desmide(t.slice(9, 12), ALTO),
        z: desmide(t.slice(12, 15), LADO),
      }),
      forma: /^[0-9a-z]{15}$/,
    },
  ],
  desde: ['o', { de: c => c && angulos(c), a: desangulos, forma: /^[0-9a-z]{4}$/ }], // solo el lado desde el que se mira { az, el }
  junto: ['j', si], // con lo que acompaña a lo elegido
  cuerpo: ['e', si], // o en su sitio del cuerpo
  rayosX: ['r', uno], // lo de delante, translúcido: 1, menos los huesos; 2, también
  zonas: ['z', si], // el origen y la inserción señalados en los huesos
  porcion: ['p', uno], // la porción del músculo que está marcada
  sitio: ['h', lista(2)], // la parte del hueso que está señalada
  sinPiel: ['s', si], // un caso clínico sin la piel
  cerca: ['c', si], // el dolor de cerca, con los puntos gatillo en el músculo
  avance: ['t', { de: v => (v == null ? null : mide(v, [0, 1, 2])), a: t => desmide(t, [0, 1, 2]), forma: /^[0-9a-z]{2}$/ }], // un movimiento parado, de 0 a 1
  demas: ['d', si], // en un movimiento, los demás músculos
  sinNombres: ['n', si],
  entera: ['m', si], // la figura entera, con los músculos y lo de dentro a los dos lados
  nivel: ['u', uno], // cuántas capas de músculo se han quitado
  capas: ['l', lista(1)], // una por capa: 0 apagada, 1 encendida; 2 y 3, lo mismo en rayos X
  // lo que sigue nombra piezas por su número: la huella dice de qué lista son
  sistemas: ['y', lista(1)], // los que no están como al entrar
  grupos: ['g', lista(2)],
  quitado: ['q', lista(3)], // ver compartir.js
  huella: ['k', { de: v => v || null, a: t => t, forma: /^[0-9a-z]{5}$/ }],
};
const LETRAS = Object.fromEntries(Object.entries(CAMPOS).map(([campo, [letra, f]]) => [letra, { campo, f }]));
/** la segunda parte: lo que va con lo que se abre */
const PARTES = /^(lamina|grupo|sistema|zona|raiz|musculo)-(.+)$/;

/** lo que hay que poner tras la #. id: lo que se abre · con: { lamina: 'codo' }, { zona, raiz }… · v: cómo se ve, con los
 *  nombres de CAMPOS */
export function escribe(id, con = {}, v = {}) {
  const codigo = Object.entries(CAMPOS)
    .map(([campo, [letra, f]]) => {
      const t = f.de(v[campo]);
      return t === null || t === undefined ? null : letra + t;
    })
    .filter(Boolean)
    .join('-');
  return [
    id,
    ...Object.entries(con)
      .filter(([, x]) => x)
      .map(([k, x]) => `${k}-${x}`),
    ...(codigo ? [codigo] : []),
  ].join('--');
}
/** al revés: { id, con, v }. v es null si no trae ningún código */
export function lee(texto) {
  const [id, ...resto] = String(texto).split('--'),
    con = {};
  let v = null;
  for (const t of resto) {
    const [, k, x] = t.match(PARTES) || [];
    if (k) con[k] = x;
    else
      for (const c of t.split('-')) {
        const { campo, f } = LETRAS[c[0]] || {};
        if (campo && f.forma.test(c.slice(1))) (v ??= {})[campo] = f.a(c.slice(1));
      }
  }
  return { id, con, v };
}
/** resumen de una lista de nombres en cinco letras: cambia si cambia la lista o su orden */
export function huella(L) {
  let a = 0x811c9dc5;
  for (const c of L.join('\n')) a = Math.imul(a ^ c.codePointAt(0), 0x01000193) >>> 0;
  return (a % 36 ** 5).toString(36).padStart(5, '0');
}
