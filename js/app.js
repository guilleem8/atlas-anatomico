// Atlas anatómico 3D: estado de la página, capas, fichas y reproductor de movimientos.
import { Motor, OCULTO, OPACO, VELO } from './motor.js';
import { Esqueleto } from './esqueleto.js';
import * as MV from './movimientos.js';
import { abrir, CAPAS, SISTEMAS, capaDe, PAPELES } from './datos.js';
import { Camara, ENTERO } from './camara.js';
import { Rotulos } from './rotulos.js';
import { hex } from './pigmentos.js';
import { SECCIONES, LAMINAS, clavesDe, laminasCon, seccionDe } from './laminas.js';
import { PUNTOS, ZONAS, REGIONES as CUERPO } from './dolor.js';
import { Piel, origenes, enLado, normalDe, aLaVista, mirador } from './mapa.js';
import { montarAula } from './aula.js';
import { montarClinica } from './clinica.js';
import { montarCompartir } from './compartir.js';
import { montarCopia } from './copia.js';
import { escribe } from './enlace.js';
import { $, h, icono, interruptor } from './interfaz.js';

const app = $('app'),
  lienzo = $('lienzo'),
  quieto = matchMedia('(prefers-reduced-motion: reduce)');
const NEGRO = [0.05, 0.05, 0.06],
  MARFIL = [0.97, 0.9, 0.76];
const TONO = { ag: [0.93, 0.22, 0.12], si: [0.96, 0.62, 0.12], an: [0.36, 0.64, 1] };
const CORTE = [0.86, 0.17, 0.11],
  SACAR = 0.5; // color de lo que se va a quitar y segundos que tarda en salir
// la lámina: papel, tinta del contorno, sombra de contacto, borde de lo elegido, gris de lo que acompaña, rojo del dolor y azul de
// la piel dormida
const TEMAS = {
  claro: {
    fondo: '#ffffff',
    tinta: [0.2, 0.125, 0.075],
    sombra: [0.5, 0.37, 0.28],
    borde: [0.1, 0.09, 0.08],
    claro: 1,
    gris: [0.9, 0.895, 0.885],
    dolor: [0.8, 0.07, 0.13],
    dormido: [0.12, 0.36, 0.8],
  },
  oscuro: {
    fondo: '#1b1a19',
    tinta: [0.06, 0.045, 0.035],
    sombra: [0.4, 0.29, 0.23],
    borde: [1, 0.97, 0.9],
    claro: 0,
    gris: [0.4, 0.395, 0.39],
    dolor: [0.96, 0.2, 0.24],
    dormido: [0.3, 0.58, 1],
  },
};
const noche = matchMedia('(prefers-color-scheme: dark)');
let tema = TEMAS.claro;
function ponTema() {
  const d = document.documentElement.dataset.theme;
  tema = TEMAS[(d ? d === 'dark' : noche.matches) ? 'oscuro' : 'claro'];
  if (!M) return;
  const { fondo, tinta, sombra, borde, claro } = tema;
  Object.assign(M, { fondo: [hex(fondo), hex(fondo)], tinta, sombra, borde, claro, sucio: true });
  if (E.sel || E.dolor || E.escena) refrescar();
}
const lim = (x, a, b) => Math.min(b, Math.max(a, x)),
  suave = u => u * u * (3 - 2 * u);
let T, M, esq, camara, rotulos; // atlas, motor, esqueleto, cámara, rótulos
let aula, clinica, compartir; // el examen, los casos clínicos y los enlaces
const L = {},
  pedidas = {}; // capas del motor ya cargadas y promesas de carga, por archivo

// ───────────────────────── estado
const E = {
  capas: {},
  sis: {},
  grupos: [],
  ocultas: new Set(),
  historia: [], // lo que se ha ido quitando: { k: claves, n: nombre, lado }
  bisturi: false,
  sacando: [], // piezas que están saliendo: { t: 0 a 1, k: claves, R: referencias }
  aislado: null,
  media: true,
  nivel: 0,
  nombres: true,
  sel: null,
  foco: 'solo', // lo elegido se ve: 'solo', 'junto' a lo que lo acompaña o en el 'cuerpo'
  vuelta: null, // cámara a la que se regresa al soltarlo
  pila: [],
  contexto: 0,
  zonas: false,
  contrae: null,
  mov: null,
  dolor: null, // mapa de dolor abierto: { gatillo: músculo, j: punto, izq } o { duele: zona, izq }
  escena: null, // el examen o un caso clínico, cuando ocupa la ficha: ver ponEscena
  vel: 1,
  pestana: 'capas',
  parte: 'dolor', // lo que se ve en la pestaña de clínica
  region: 'codo',
};
CAPAS.forEach(c => {
  E.capas[c.id] = { on: ['huesos', 'musculos', 'sentidos'].includes(c.id), velo: c.id === 'piel' };
  c.sis.forEach(s => {
    E.sis[s] = s !== 'senos';
  });
});
const LAM = new Map(LAMINAS.map(l => [l.id, l]));
/** la lámina abierta, si la hay: sigue debajo mientras se mira una de sus piezas o un movimiento */
const lamina = () => E.aislado?.lam || null;
/** turno de una pieza entre las que su lámina nombra primero */
const turno = (l, gi) => {
  const i = l?.primero ? l.primero.findIndex(x => x.test(T.P[gi].q[2])) : -1;
  return i < 0 ? 99 : i;
};
/** ¿hay algo que lleve su propia escena en vez de una pieza elegida? */
const enEscena = () => !!(E.mov || E.dolor || E.escena);
const conFicha = () => !!(E.sel || enEscena() || lamina());
/** los cartílagos de la nariz no salen de entrada en ninguna vista: hay que encenderlos en Capas */
const esNariz = g => T.grupos[g][0] === 'cartilagos' && T.grupos[g][1] === 'Nariz';
/** ¿es una pieza de la nariz y sigue apagada? */
const sinNariz = gi => {
  const g = T.P[gi].q?.[3];
  return g !== undefined && esNariz(g) && !(E.sis.cartilagos && E.grupos[g]);
};
let deBase = new Set(),
  VELADAS = new Set(), // envolturas que siempre dejan ver lo que cubren: córnea, pleura y epiplón
  negra; // el cristalino, que visto por la pupila es negro

/** tendones que un músculo comparte con otros: sin ellos, a solas parecería cortado */
const tendones = s => {
  const en = MV.COMPANIA[s.musculo];
  return (s.tendones ??= en
    ? T.P.filter(p => p.sys === 'musculos' && en.includes(p.en)).flatMap(p => T.claves([p.gi], s.izq))
    : []);
};
const izqDe = d => !!d.izq;
const nombreDe = d => (d.musculo ? T.M[d.musculo].n : T.P[d.pieza].n);
const refs = claves =>
  claves
    .map(k => {
      const gi = k >> 1,
        p = T.P[gi],
        c = L[T.capas[p.k].f];
      return c && { c, i: p.i, l: k & 1 };
    })
    .filter(Boolean);

// ───────────────────────── qué se dibuja y cómo
/** la misma pieza en el otro lado del cuerpo, cuando está guardada aparte */
const gemela = gi => T.P.find(p => p.en === T.P[gi].en && p.sys === T.P[gi].sys && p.lado && p.lado !== T.P[gi].lado)?.gi;
/** claves de unas piezas en el lado de lo elegido; las del centro del cuerpo se acompañan de los dos lados */
function aSuLado(gis, s) {
  const propia = s.pieza != null && T.P[s.pieza],
    central = propia && !propia.par && !propia.lado,
    K = new Set();
  for (const gi of gis) {
    const p = T.P[gi];
    if (!p.par) {
      const otra = propia?.par && s.izq && p.lado === 1 ? gemela(gi) : gi;
      if (s.musculo && p.lado && (p.lado === 2) !== s.izq) K.add(2 * (gemela(gi) ?? gi));
      else K.add(2 * (otra ?? gi));
    } else if (central || gi === s.pieza) K.add(gi * 2).add(gi * 2 + 1);
    else K.add(gi * 2 + (s.izq ? 1 : 0));
  }
  return [...K];
}
/** con qué se acompaña lo elegido en la vista del medio: { n: nombre, claves, velo: en rayos X, zonas, f: archivos } */
function compania(s) {
  if (s.compania) return s.compania;
  const huesos = () =>
      T.en.huesos.filter(gi => T.P[gi].sys !== 'senos').flatMap(gi => (T.P[gi].par ? [gi * 2, gi * 2 + 1] : [gi * 2])),
    esqueleto = () => ({ n: 'Con el esqueleto', claves: huesos(), velo: true, f: [] });
  let c;
  if (s.musculo) {
    const m = T.M[s.musculo],
      h = [...new Set([...m.h.flat(), ...T.cerca[m.id].flatMap(x => (x < 0 ? T.porGrupo[-x - 1] : x))])];
    c = h.length
      ? {
          n: 'Con sus huesos',
          claves: aSuLado(h, s),
          zonas: T.claves(m.x.flat(), s.izq),
          f: m.x.flat().length ? ['inserciones'] : [],
        }
      : esqueleto();
  } else {
    const p = T.P[s.pieza],
      v = T.vecinos[p.gi],
      ne = T.nervios[p.gi];
    if (ne) c = { n: 'Con sus músculos', claves: ne.flatMap(i => T.claves(T.musculos[i].gis, s.izq)), f: ['musculos'] };
    else if (v) c = { n: p.sys === 'ligamentos' ? 'Con sus huesos' : 'Con sus vecinos', claves: aSuLado(v, s), f: [] };
    else c = esqueleto();
  }
  return (s.compania = c);
}
/** reparto de lo que se ve cuando la pieza no está en el cuerpo: clave → modo */
function reparto(s) {
  if (!s || E.foco === 'cuerpo' || !refs(s.claves).length) return null;
  const R = new Map();
  if (E.foco === 'junto') {
    const c = compania(s),
      suya = s.claves.some(k => sinNariz(k >> 1)); // un cartílago de la nariz sí va con los demás
    for (const k of c.claves) if (suya || !sinNariz(k >> 1)) R.set(k, c.velo ? VELO : OPACO);
    for (const k of c.zonas || []) R.set(k, OPACO);
  }
  for (const k of [...tendones(s), ...s.claves]) R.set(k, E.zonas ? VELO : OPACO);
  return R;
}
function modoDe(p, k, sel, juego) {
  if (juego) return juego.get(k) ?? OCULTO;
  if (!p.q) return OCULTO; // las zonas de origen e inserción solo salen con su músculo
  if (sel && sel.has(k)) return OPACO;
  const c = capaDe[p.sys],
    e = E.capas[c.id],
    izq = (k & 1) === 1 || p.lado === 2;
  if (E.ocultas.has(k)) return OCULTO;
  const velada = VELADAS.has(p.gi) || (E.contexto && (c.id !== 'huesos' || E.contexto > 1));
  if (E.aislado) return E.aislado.claves.has(k) ? (velada || E.aislado.velo?.has(k) ? VELO : OPACO) : OCULTO;
  if (!e.on || !E.sis[p.sys] || !E.grupos[p.q[3]]) return OCULTO;
  if (E.media && izq && c.id !== 'huesos' && c.id !== 'sentidos') return OCULTO;
  if (c.id === 'musculos' && p.q[6] < E.nivel) return OCULTO;
  return e.velo || velada ? VELO : OPACO;
}
const cadaPieza = f => {
  for (const c of M.capas) {
    c.piezas.forEach((p, i) => {
      for (let l = 0; l <= (p.par ? 1 : 0); l++) f(c, i, l, p);
    });
  }
};
function limpiarTintes() {
  cadaPieza((c, i, l, p) => {
    M.tinte(c, i, l, null, 0);
    M.accion(c, i, l, 0, 0);
  });
}
const PORCIONES = [
  [0.85, 0.2, 0.14],
  [0.95, 0.5, 0.2],
  [0.72, 0.13, 0.28],
  [0.9, 0.36, 0.36],
];

function refrescar() {
  if (!M) return;
  acabarFundido();
  const apunta = mira;
  mira = [];
  for (const { R } of E.sacando) for (const { c, i, l } of R) M.accion(c, i, l, 0, 0);
  E.sacando = E.sel || enEscena() ? [] : E.sacando.filter(q => q.k.every(x => E.ocultas.has(x)));
  if (E.mov) {
    pintarPapeles();
    return;
  }
  if (E.dolor) {
    pintarDolor();
    return;
  }
  if (E.escena?.esc) {
    pintarEscena(E.escena.esc);
    return;
  }
  const s = E.sel,
    sel = s && new Set(s.claves),
    juego = reparto(s),
    suyos = new Set(juego ? tendones(s) : []);
  cadaPieza((c, i, l, p) => {
    const k = p.gi * 2 + l,
      m = modoDe(p, k, sel, juego),
      gris = s && m === OPACO && p.q && !sel.has(k) && !suyos.has(k); // lo que acompaña queda en gris, como en segundo plano
    M.modo(c, i, l, m);
    if (p.gi === negra && !s) M.tinte(c, i, l, NEGRO, 1);
    else M.tinte(c, i, l, gris ? tema.gris : null, gris ? 0.66 : 0);
  });
  // tras un velo de músculo o de piel, la línea de contorno también se suaviza
  M.tandas = 0;
  M.trazo = !juego && ['musculos', 'piel'].some(k => E.capas[k].on && E.capas[k].velo) ? 0.45 : 1;
  const parte = s?.parte != null && s.musculo ? T.claves(T.M[s.musculo].p[s.parte][2], s.izq) : null;
  M.elegidas = s && (parte || !juego) ? refs(parte || s.claves) : [];
  // las porciones de un músculo elegido se distinguen con tonos distintos
  if (s?.musculo && T.M[s.musculo].p.length > 1)
    T.M[s.musculo].p.forEach((x, j) => {
      for (const { c, i, l } of refs(T.claves(x[2], s.izq))) M.tinte(c, i, l, PORCIONES[j % 4], 0.42);
    });
  E.sacando.forEach(sacar);
  if (E.bisturi && !apunta.some(x => E.ocultas.has(x))) apuntar(apunta); // se repinta lo que sigue bajo el cursor
  M.sucio = true;
  pedirRotulos();
  pintarPildora();
}
/** Dibuja una escena preparada: sale solo lo que dice, y como lo dice.
 *  modos: clave → modo · tintes: clave → [color, o su nombre en el tema, fuerza] · marco: claves que llevan el borde de lo elegido
 *  piel: lo que va pintado sobre la piel, { trazos, n: cuántos son lisos, color } */
function pintarEscena({ modos, tintes, marco = [], trazo = 1, tandas = 0, piel = null }) {
  cadaPieza((c, i, l, p) => {
    const k = p.gi * 2 + l,
      m = (!deBase.has(k) && modos.get(k)) || OCULTO,
      t = tintes?.get(k);
    M.modo(c, i, l, m === OPACO && VELADAS.has(p.gi) ? VELO : m);
    if (p.gi === negra) M.tinte(c, i, l, NEGRO, 1);
    else M.tinte(c, i, l, t ? tema[t[0]] || t[0] : null, t ? t[1] : 0);
  });
  M.ponDolor(piel?.trazos || null, piel ? { n: piel.n, color: tema[piel.color], grano: 7.5 } : {});
  M.trazo = trazo;
  M.tandas = tandas;
  M.elegidas = refs(marco);
  M.sucio = true;
  pedirRotulos();
}
/** Mira cómo se vería otra escena sin que llegue a salir en la pantalla: la pinta, pone la cámara y los márgenes, lee lo que
 *  haga falta con leer() y lo deja todo como estaba, también el cuerpo si se estaba moviendo. */
function deProbatura(pinta, camara, libre, leer) {
  const antes = [M.cam, M.margen, M.aire];
  if (E.mov) {
    M.aire = 0;
    M.postura({});
  }
  pinta();
  M.margen = libre;
  M.cam = camara();
  M.matrices(M.cw, M.ch);
  const r = leer();
  [M.cam, M.margen, M.aire] = antes;
  M.matrices(M.cw, M.ch);
  refrescar();
  if (E.mov) posar();
  return r;
}
/** como refrescar, pero lo que deja de verse se apaga poco a poco */
function desvanecer() {
  if (quieto.matches) return refrescar();
  const antes = M.capas.map(c => c.modo.map(m => m.slice()));
  refrescar();
  if (M.capas.some(c => c.modo.some(m => m.includes(VELO)))) return;
  const F = [];
  M.capas.forEach((c, j) => {
    antes[j].forEach((A, l) =>
      A.forEach((m, i) => {
        if (m !== OPACO || c.modo[l][i] !== OCULTO) return;
        M.modo(c, i, l, VELO);
        F.push([c, i, l]);
      }),
    );
  });
  if (F.length) E.fundido = { t: 0, F };
}
function acabarFundido() {
  if (!E.fundido) return;
  for (const [c, i, l] of E.fundido.F) M.modo(c, i, l, OCULTO);
  E.fundido = null;
  M.velo = 1;
}

// ───────────────────────── encuadre
function esferaDe(claves) {
  const B = claves.map(k => {
    const [x, y, z, r] = T.P[k >> 1].bs;
    return [k & 1 ? -x : x, y, z, r];
  });
  let c = [0, 0, 0],
    w = 0;
  const a = [1e9, 1e9, 1e9],
    b = [-1e9, -1e9, -1e9];
  for (const q of B)
    for (let i = 0; i < 3; i++) {
      a[i] = Math.min(a[i], q[i] - q[3]);
      b[i] = Math.max(b[i], q[i] + q[3]);
    }
  c = a.map((v, i) => (v + b[i]) / 2);
  for (const q of B) w = Math.max(w, Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) + q[3]);
  return [...c, w];
}
// perfil con el que se reconocen algunas piezas (lado derecho): el de más superficie no es el que enseñan los atlas
const PERFILES = [
  [/^Occipital bone/, 180, -8],
  [/^Hip bone/, -90, 4],
  [/^Stapes/, 0, 78],
  [/^Atlas/, 180, 62],
  [/^Axis/, 150, 26],
  [/^Vertebra [CTL]\d/, 152, 38],
  [/^Ethmoid/, -40, 12],
  [/meniscus/, 180, 74],
  [/phalanx of .* of foot$|metatarsal bone$/, 0, 62],
];
// los músculos de la mano y del pie se enseñan por la palma, por la planta o por el dorso
const CARAS = [
  [
    /^(abductor-corto|flexor-corto|oponente|aductor)-pulgar$|^(abductor|flexor|oponente)-menique$|^lumbricales-mano$|^interoseos-palmares$/,
    0,
    0,
  ],
  [/^interoseos-dorsales-mano$/, 180, 4],
  [/^(abductor|flexor-corto|aductor)-gordo$|^flexor-corto-dedos-pie$|^cuadrado-plantar$|-quinto-pie$/, 0, -74],
  [/^lumbricales-pie$|^interoseos-plantares$/, 0, -74],
  [/^interoseos-dorsales-pie$|^extensor-corto-(dedos-pie|gordo)$/, 0, 62],
];
/** busca el ángulo desde el que mejor se ve lo elegido; { az, el, razon: parte visible, llena: parte de su mejor perfil } */
function mejorAngulo(claves, esf, giros = [0, 45, -45, 90, -90, 135, -135, 180], alturas = [4]) {
  const R = refs(claves),
    libre = !!E.sel && E.foco === 'solo';
  if (!R.length) return { az: camara.cam.az, el: camara.cam.el, razon: 1, llena: 1 };
  const [x, y, z, r] = esf,
    dist = lim(r * 5.7, 2, 400);
  let m = null;
  const V = [];
  for (const el of alturas) for (const az of giros) V.push({ az, el, ...M.medir({ az, el, dist, x, y, z }, R, 96, libre) });
  const mayor = Math.max(1, ...V.map(v => v.sola));
  for (const v of V) {
    const d = Math.abs(((((v.az - camara.cam.az + 540) % 360) + 360) % 360) - 180);
    v.nota = v.vista / mayor - (0.1 * d) / 180 - Math.abs(v.el) / 450 + (v.az === 0 ? 0.14 : Math.abs(v.az) === 45 ? 0.06 : 0);
    v.razon = v.vista / Math.max(1, v.sola);
    v.llena = v.sola / mayor;
    if (!m || v.nota > m.nota) m = v;
  }
  m.todos = V;
  return m;
}
/** puntos repartidos por la superficie de unas piezas */
function muestra(claves, n = 260) {
  const R = refs(claves),
    total = R.reduce((t, { c, i }) => t + c.piezas[i].nv, 0),
    paso = Math.max(1, Math.ceil(total / n)),
    P = [];
  for (const { c, i, l } of R) {
    const q = c.piezas[i];
    for (let v = q.v0; v < q.v0 + q.nv; v += paso) P.push(M.vertice(c, v, l));
  }
  return P;
}
/** parte del ancho libre que ocupa la figura, para que los nombres quepan a los lados */
const anchoFigura = () => {
  const libre = M.cw - margen.l - margen.r;
  return !E.nombres ? 0.86 : libre < 520 ? 0.5 : lim(1 - 290 / libre, 0.5, 0.7);
};
/** lo más cerca que se puede llegar a unas piezas */
const loMasCerca = claves => Math.min(7, Math.max(1.2, esferaDe(claves)[3] * 2));
/** cámara que llena la zona libre con unas piezas, y lo más cerca que se podrá llegar; null si aún no se han bajado */
function camaraPara(claves, vista, aire = 1, ancho = anchoFigura(), libre = margen) {
  const P = muestra(claves).map(p => [...p, ancho]),
    minimo = loMasCerca(claves);
  if (!P.length) return null;
  const v = M.encuadrar(P, vista, libre, minimo * 1.6, 22);
  return { ...v, dist: lim(v.dist * aire, minimo, 400), minimo };
}
/** acerca la cámara a unas piezas hasta llenar la zona libre */
function encuadrar(claves, vista, aire) {
  const v = camaraPara(claves, vista, aire);
  camara.minimo = loMasCerca(claves);
  if (v) camara.ir(v);
  else camara.esfera(esferaDe(claves), vista.az, vista.el);
}
/** el lado desde el que mejor se reconoce una estructura: el que enseñan los atlas o, si no, donde más superficie enseña */
function vistaBuena(s, claves, esf) {
  const p = s.pieza != null && T.P[s.pieza],
    perfil = p ? PERFILES.find(([n]) => n.test(p.en)) : CARAS.find(([n]) => n.test(s.musculo)),
    signo = p && T.izq(p.gi, claves[0] & 1) ? -1 : 1,
    m = mejorAngulo(claves, esf, undefined, [4, 38, 68]);
  return perfil ? { ...m, ...mejorAngulo(claves, esf, [perfil[1] * signo], [perfil[2]]), todos: m.todos } : m;
}
/** desde dónde se vería lo elegido si se abriera ahora, con el cuerpo de frente */
function vistaInicial() {
  const antes = camara.cam,
    claves = [...E.sel.claves, ...tendones(E.sel)];
  camara.cam = { ...ENTERO };
  const v = vistaBuena(E.sel, claves, esferaDe(claves));
  camara.cam = antes;
  return v;
}
/** Vuela hasta lo elegido. toque: se ha tocado en la figura, así que se respeta el lado desde el que se mira ·
 *  desde: { az, el }, si ya se sabe desde dónde hay que mirarlo */
function enfocar({ toque = false, desde = null } = {}) {
  const claves = E.foco === 'cuerpo' ? E.sel.claves : [...E.sel.claves, ...tendones(E.sel)],
    esf = esferaDe(claves),
    { az, el } = camara.meta;
  let m;
  if (E.foco !== 'cuerpo') {
    // sin nada delante, basta con que la pieza no quede de canto
    m = desde || vistaBuena(E.sel, claves, esf);
    if (toque) {
      const aqui = mejorAngulo(claves, esf, [az], [lim(el, -35, 60)]),
        tope = Math.max(...m.todos.map(v => v.sola));
      if (aqui.sola > tope * 0.62 && (E.foco === 'solo' || aqui.razon > 0.5)) m = aqui;
    }
    return encuadrar(claves, m, E.foco === 'solo' ? 1 : 1.3);
  }
  for (const k of [0, 1, 2]) {
    if (k !== E.contexto) {
      E.contexto = k;
      refrescar();
    }
    if (toque && k === 0) {
      m = mejorAngulo(claves, esf, [az], [el]);
      if (m.razon >= 0.3) break;
    }
    m = mejorAngulo(claves, esf);
    if (m.razon < 0.3) {
      const o = mejorAngulo(claves, esf, [0, 90, -90, 180], [-48, 52]);
      if (o.nota > m.nota + 0.06) m = o;
    }
    if (m.razon >= 0.3) break;
  }
  encuadrar(claves, m, 1.55);
}

// ───────────────────────── selección
const actual = () =>
  E.escena
    ? E.escena.datos()
    : E.mov
      ? { movimiento: E.mov.v.id, lado: E.mov.lado }
      : E.dolor
        ? { gatillo: E.dolor.gatillo, j: E.dolor.j, duele: E.dolor.duele, izq: E.dolor.izq }
        : E.sel
          ? { musculo: E.sel.musculo, pieza: E.sel.pieza, izq: E.sel.izq }
          : lamina()
            ? { lamina: lamina().id }
            : null;
const volverA = d =>
  d.examen
    ? 'Volver al examen'
    : 'Volver a ' +
      (d.caso
        ? clinica.nombre(d)
        : d.lamina
          ? LAM.get(d.lamina).n
          : d.movimiento
            ? T.V[d.movimiento].n
            : d.gatillo
              ? 'los puntos gatillo: ' + T.M[d.gatillo].n
              : d.duele !== undefined
                ? ZONAS[d.duele]?.n || '¿Dónde duele?'
                : nombreDe(d));
/** guarda la ficha abierta para poder volver a ella */
function apilar(d) {
  const a = actual();
  if (!a || ['examen', 'caso', 'lamina', 'movimiento', 'gatillo', 'duele', 'musculo', 'pieza'].every(k => a[k] === d[k])) return;
  E.pila.push(a);
  if (E.pila.length > 30) E.pila.shift();
}
/** abre la ficha de una estructura, la deja a solas (o como diga E.foco) y vuela hasta ella (toque y desde: ver enfocar) */
function elegir(d, { volar = true, toque = false, desde = null, atras = false, parte = null } = {}) {
  tomarBisturi(false);
  if (!atras) apilar(d);
  if (enEscena()) {
    cerrarEscena(true);
    E.vuelta = lamina() ? null : { ...ENTERO };
  } else if (!E.sel) E.vuelta = { ...camara.meta };
  quitarSel();
  rotulos.ocultar();
  const gis = d.musculo ? T.M[d.musculo].gis : [d.pieza],
    s = (E.sel = { ...d, izq: izqDe(d), parte, claves: T.claves(gis, izqDe(d)) }),
    f = T.capas[T.P[gis[0]].k].f,
    ir = () => {
      desvanecer();
      if (volar) enfocar({ toque, desde });
    };
  if (!volar) camara.minimo = loMasCerca(s.claves);
  if (E.aislado && !lamina() && !s.claves.some(k => E.aislado.claves.has(k))) E.aislado = null;
  Promise.all([f, ...(E.foco === 'junto' ? compania(s).f : [])].map(x => L[x] || cargar(x, true))).then(() => {
    if (E.sel === s) ir();
  });
  pintarFicha();
  pintarModo();
  pintarSalientes();
  ponHash(compartir.deEleccion(s));
}
/** cambia la compañía de lo elegido: 'solo', 'junto' o 'cuerpo' */
function ponFoco(k) {
  const s = E.sel;
  if (!s) return;
  E.foco = k;
  E.zonas = false;
  E.contexto = 0;
  rotulos.ponePunto(null);
  pintarModo();
  Promise.all((k === 'junto' ? compania(s).f : []).map(x => L[x] || cargar(x, true))).then(() => {
    if (E.sel !== s || E.foco !== k) return;
    desvanecer();
    enfocar({ toque: true });
    pintarFicha();
  });
}
function quitarSel() {
  E.sel = null;
  E.contexto = 0;
  E.zonas = false;
  E.contrae = null;
  rotulos.ponePunto(null);
  limpiarTintes();
}
/** cierra la ficha de lo elegido y, si no se pide otra cosa, vuelve a donde se estaba antes de abrirla */
function soltar(volver = true) {
  if (!E.sel) return;
  quitarSel();
  E.pila = [];
  rotulos.ocultar();
  refrescar();
  pintarFicha();
  pintarModo();
  camara.minimo = E.aislado?.minimo || 7;
  if (volver) {
    if (E.vuelta) camara.ir(E.vuelta);
    else if (lamina()) encuadrarLamina();
  }
  E.vuelta = null;
  ponHash(hashBase());
}
function atras() {
  const d = E.pila.pop(),
    P = E.pila;
  if (d && !d.lamina && !E.sel && !enEscena()) dejarAislado(); // de una lámina se vuelve a lo que había antes de abrirla
  E.pila = P;
  if (!d) cerrarFicha();
  else if (d.examen) aula.seguir();
  else if (d.caso) clinica.abrir(d, { atras: true });
  else if (d.lamina) abrirLamina(d.lamina, { atras: true });
  else if (d.movimiento) abrirMovimiento(d.movimiento, { lado: d.lado, atras: true });
  else if (d.gatillo || d.duele !== undefined) abrirDolor(d, { atras: true });
  else elegir(d, { atras: true });
}
function cerrarFicha() {
  if (enEscena()) cerrarEscena();
  else if (E.sel) soltar();
  else if (lamina()) verTodo();
}
/** cierra el examen, el caso, el movimiento o el mapa de dolor que haya abierto; callado: lo que viene después ya mueve la cámara */
function cerrarEscena(callado) {
  if (E.escena) quitarEscena(callado);
  if (E.mov) cerrarMovimiento(callado);
  if (E.dolor) cerrarDolor(callado);
}
/** Deja la ficha y la figura en manos de otra parte de la página. Lo que se le pide a x:
 *  monta(): prepara esc, lo que se dibuja (ver pintarEscena), o null para dejar el cuerpo como estaba · justa: la hoja del
 *  móvil se ajusta a lo que lleva, hasta esa parte de la pantalla · datos(): para volver a ella · hash() · donde(): qué ficha
 *  es · ficha() · alSalir(callado) · y, mientras haya esc: camara(), girar(vista), rotular(), calla(), tecla(e) y
 *  tocar(x, y, doble, con ratón). Si quiere, también pista(x, y), lo que se dice al pasar por encima (null, nada; undefined, el
 *  nombre de la pieza), y compania(), los botones de debajo de la figura: [[nombre, puesto, al tocarlo]] */
function ponEscena(x) {
  const ocupada = E.mov || E.dolor || E.escena?.esc; // la figura la tenía otra
  tomarBisturi(false);
  if (E.escena !== x) cerrarEscena(true);
  if (E.sel) quitarSel();
  E.vuelta = null;
  E.escena = x;
  montarEscena();
  if (ocupada && !x.esc) encuadrarFigura();
  pintarModo();
  pintarPildora();
  pintarSalientes();
  ponHash(escribe(x.hash(), {}, { otroLado: x.otroLado?.() }));
  subirHoja();
}
/** pone al día la figura, los mandos y la ficha tras un cambio en la escena */
function montarEscena() {
  const x = E.escena,
    ocupaba = x.esc;
  pasar(null);
  rotulos.ocultar();
  x.monta();
  const deja = ocupaba && !x.esc;
  if (x.esc) app.dataset.modo = x.tipo;
  else if (deja) dejarFigura();
  refrescar();
  pintarFicha();
  if (deja) encuadrarFigura();
}
/** la figura vuelve a ser el cuerpo, o la lámina que haya abierta */
function dejarFigura() {
  if (E.mov) quitarMovimiento();
  app.dataset.modo = 'explorar';
  rotulos.ponePunto(null);
  rotulos.vaciar();
  limpiarTintes();
  camara.minimo = E.aislado?.minimo || 7;
}
/** la cámara, a la lámina o al cuerpo entero; con la ficha ya puesta, que es la que dice cuánto sitio queda */
function encuadrarFigura() {
  if (lamina()) encuadrarLamina();
  else camara.ir(ENTERO);
}
function quitarEscena(callado) {
  const x = E.escena,
    ocupaba = x.esc;
  E.escena = null;
  pasar(null);
  x.alSalir(callado);
  if (ocupaba) dejarFigura();
  x.esc = null;
  refrescar();
  if (!callado) {
    E.pila = [];
    ponHash(hashBase());
  }
  pintarFicha();
  pintarSalientes();
  if (callado) return;
  pintarModo();
  if (ocupaba) encuadrarFigura();
}
/** deja de enseñar solo unas piezas; al salir de una lámina vuelven a estar ocultas las que ya lo estaban */
function dejarAislado() {
  const a = E.aislado;
  E.aislado = null;
  if (a && !a.lam && !E.sel && !enEscena()) ponHash('');
  if (!a?.lam) return;
  [E.ocultas, E.historia] = a.antes;
  camara.minimo = 7;
  if (E.sel) pintarModo();
  if (E.sel || enEscena()) return;
  E.pila = [];
  rotulos.ocultar();
  pintarFicha();
  pintarSalientes();
  ponHash('');
}
function verTodo() {
  dejarAislado();
  soltar();
  refrescar();
  sincronizar();
  camara.ir(ENTERO);
}
/** deja a la vista solo unas piezas. id: cómo se llaman en la dirección */
function aislar(claves, nombre, id) {
  dejarAislado();
  E.aislado = { claves: new Set(claves), nombre, id };
  E.contexto = 0;
  refrescar();
  sincronizar();
  ponHash(id);
}

// ───────────────────────── quitar y reponer
/** quita de la vista, de una vez, todo lo que lleva un nombre; devuelve si quedaba algo por quitar */
function ocultar(claves, n, lado = '') {
  const k = claves.filter(x => !E.ocultas.has(x));
  if (!k.length) return false;
  k.forEach(x => E.ocultas.add(x));
  E.historia.push({ k, n, lado });
  refrescar();
  sincronizar();
  return true;
}
function reponer(claves) {
  claves.forEach(x => E.ocultas.delete(x));
  E.historia = E.historia.map(q => ({ ...q, k: q.k.filter(x => E.ocultas.has(x)) })).filter(q => q.k.length);
  refrescar();
  sincronizar();
}
function deshacer() {
  if (E.historia.length) reponer(E.historia.at(-1).k);
}
/** vuelve a poner todo lo quitado; fuera de las láminas, también lo que no se veía por estar algo a solas */
const mostrarTodo = () => reponerTodo(true);
function reponerTodo(yLoDemas) {
  const antes = [E.ocultas, E.historia, E.aislado];
  if (yLoDemas && !lamina()) E.aislado = null;
  const ahora = E.aislado;
  if (antes[1].length > 1)
    decir('Todo vuelve a estar en su sitio', 'Deshacer', () => {
      if (E.aislado !== ahora || E.historia.length) return;
      [E.ocultas, E.historia, E.aislado] = antes;
      refrescar();
      sincronizar();
      if (!E.sel && !enEscena()) ponHash(hashBase());
    });
  E.ocultas = new Set(deBase);
  E.historia = [];
  E.contexto = 0;
  refrescar();
  sincronizar();
  if (E.sel) pintarFicha();
  else if (!enEscena()) ponHash(hashBase());
}
/** toma el bisturí o lo deja: con él en la mano, cada toque quita lo que se toca y deja ver lo de debajo */
function tomarBisturi(si) {
  if (si === E.bisturi) return;
  if (si) {
    const { piel, huesos, musculos } = E.capas;
    quitarGuia();
    cerrarVistas();
    if (enEscena()) cerrarEscena();
    else soltar(E.foco !== 'cuerpo'); // si se estaba mirando en el cuerpo, se sigue en el mismo sitio
    if (piel.on && !piel.velo && !musculos.on) huesos.on = musculos.on = true; // bajo la piel tiene que haber algo
  }
  E.bisturi = si;
  pasar(null);
  app.classList.toggle('bisturi', si);
  $('b-bisturi').setAttribute('aria-pressed', String(si));
  if (hojas()) {
    // en el móvil, el panel se aparta mientras se corta
    if (si) E.hoja = app.dataset.hoja;
    if (si || app.dataset.hoja === 'bajo') ponHoja(si ? 'bajo' : E.hoja || 'medio');
  }
  refrescar();
  sincronizar();
}
/** lo que se lleva el bisturí al tocar una pieza: el músculo entero de ese lado o, si no es un músculo, solo ella */
function queCorta(gi, izq) {
  const d = T.deMusculo.get(gi),
    gis = d ? d.m.gis : [gi];
  return {
    k: T.claves(gis, izq),
    n: T.nombre(gi),
    lado: gis.some(x => T.P[x].par || T.P[x].lado) ? (izq ? 'lado izquierdo' : 'lado derecho') : '',
  };
}
function cortar({ k, n, lado }) {
  const R = refs(k).filter(({ c, i, l }) => c.modo[l][i]);
  if (!ocultar(k, n, lado) || quieto.matches) return;
  const q = { t: 0, k, R };
  E.sacando.push(q);
  sacar(q);
}
/** un momento de la salida de lo cortado: viene hacia quien mira y se desvanece; devuelve si aún le queda camino */
function sacar({ t, R }) {
  const sale = t < 1;
  for (const { c, i, l } of R) {
    M.modo(c, i, l, sale ? VELO : OCULTO);
    M.tinte(c, i, l, sale ? CORTE : null, 0.75);
    M.accion(c, i, l, sale ? Math.max(0.004, suave(t)) : 0, 0);
  }
  return sale;
}
let mira = []; // lo que está bajo el bisturí y se iría con el siguiente clic
function apuntar(k) {
  if (String(k) === String(mira)) return;
  for (const { c, i, l } of refs(mira)) {
    const lente = T.en[c.nombre][i] === negra;
    M.tinte(c, i, l, lente ? NEGRO : null, lente ? 1 : 0);
  }
  mira = k;
  for (const { c, i, l } of refs(mira)) M.tinte(c, i, l, CORTE, 0.55);
}

// ───────────────────────── láminas
const hashBase = () => (lamina() ? 'lamina-' + lamina().id : E.aislado?.id || '');
function encuadrarLamina() {
  const { lam, foco } = E.aislado;
  encuadrar(foco, { az: lam.v[0], el: lam.v[1] }, lam.aire);
  E.aislado.minimo = camara.minimo;
}
/** abre una lámina: deja a la vista solo lo suyo, desde su punto de vista. pasar: viene de otra lámina */
function abrirLamina(id, { atras = false, pasar = false } = {}) {
  const l = LAM.get(id),
    misma = lamina() === l;
  if (!l) return;
  if (!atras && !pasar) apilar({ lamina: id });
  if (enEscena()) {
    cerrarEscena(true);
    E.vuelta = null;
  }
  quitarSel();
  pintarModo();
  rotulos.ocultar();
  const vuelta = misma && E.vuelta;
  E.vuelta = null;
  if (!misma) {
    const c = clavesDe(l, T.P),
      [ver, con, velo, foco] = [c.ver, c.con, c.velo, c.foco].map(S => new Set([...S].filter(k => !sinNariz(k >> 1)))),
      antes = E.aislado?.antes || [E.ocultas, E.historia];
    E.aislado = { lam: l, nombre: l.n, claves: new Set([...ver, ...con, ...velo]), ver, velo, foco: [...foco], antes };
    E.ocultas = new Set(deBase);
    E.historia = [];
  }
  const a = E.aislado,
    faltan = [...new Set([...a.claves].map(k => T.capas[T.P[k >> 1].k].f))].filter(f => !L[f]);
  pintarFicha(); // antes de encuadrar: la ficha ocupa parte de la pantalla
  desvanecer();
  if (vuelta) camara.ir(vuelta);
  else encuadrarLamina();
  if (faltan.length) {
    decir('Descargando la lámina…');
    Promise.all(faltan.map(f => cargar(f, true))).then(
      () => {
        if (E.aislado === a && !E.sel && !enEscena() && !camara.suelta) encuadrarLamina(); // ahora ya se conoce su forma exacta
      },
      () => {},
    );
  }
  sincronizar();
  pintarSalientes();
  ponHash(hashBase());
  subirHoja();
}

function quitarGuia() {
  if (E.guia) {
    E.guia = false;
    $('estado').querySelector('.leyenda')?.remove();
    acomodar();
  }
}
function tocar(x, y, doble, fino) {
  quitarGuia();
  $('pista').hidden = true;
  if (!M) return;
  if (E.escena?.esc) {
    cerrarVistas();
    E.escena.tocar(x, y, doble, fino);
    return;
  }
  if (E.dolor) {
    cerrarVistas();
    if (doble) return;
    const z = zonaBajo(x, y);
    if (z?.duele) abrirDolor(z, { toque: true });
    else if (z) decir('Ningún patrón clásico marca justo ahí');
    return;
  }
  const r = M.senalar(x, y);
  cerrarVistas();
  if (!r) {
    if (E.mov) resaltar(null);
    else if (!doble) soltar();
    return;
  }
  const gi = T.en[r.c.nombre][r.i],
    p = T.P[gi],
    izq = T.izq(gi, r.l),
    d = T.deMusculo.get(gi);
  if (E.bisturi) {
    if (p.q) cortar(queCorta(gi, izq));
    return;
  }
  if (E.mov) {
    if (d && E.mov.lista.some(q => q.id === d.m.id)) resaltar(d.m.id);
    else decir(T.nombre(gi));
    return;
  }
  const s = E.sel;
  if (doble) {
    if (s) enfocar({ toque: true });
    return;
  }
  if (!p.q) {
    if (s?.musculo !== p.en) elegir({ musculo: p.en, izq }, { toque: true });
    return;
  }
  if (d && s?.musculo === d.m.id && s.izq === izq) {
    // ya está elegido: el toque señala una de sus porciones
    if (d.m.p.length < 2) return;
    s.parte = s.parte === d.parte ? null : d.parte;
    refrescar();
    pintarFicha();
    return;
  }
  if (s?.pieza === gi && s.claves.includes(gi * 2 + r.l)) {
    // en un hueso ya elegido, el toque dice qué parte es
    if (T.accidentes.puntos[gi] && r.p) {
      const D = partesHueso(s).map(a => Math.hypot(...a.p.map((x, i) => x - r.p[i]))),
        j = D.indexOf(Math.min(...D));
      if (D[j] < Math.max(1.2, p.bs[3] * 0.3)) marcarAccidente(j, false);
    }
    return;
  }
  elegir(d ? { musculo: d.m.id, izq } : { pieza: gi, izq }, { toque: true });
  subirHoja();
}
let hecho = null,
  tPista = 0,
  costePista = 0;
function pasar(x, y) {
  const cartel = $('pista');
  if (x === null || !M) {
    if (M) apuntar([]);
    if (hecho) {
      M.senal(hecho.c, hecho.i, hecho.l, false);
      hecho = null;
    }
    cartel.hidden = true;
    lienzo.style.cursor = '';
    return;
  }
  const t = performance.now(),
    junto = () => {
      cartel.style.transform = `translate(${Math.min(x + 16, app.clientWidth - cartel.offsetWidth - 8)}px,${Math.max(8, y - 38)}px)`;
    };
  if (t - tPista < Math.max(45, costePista * 5)) return;
  tPista = t;
  const z = E.dolor ? zonaBajo(x, y)?.duele : null,
    dice = E.dolor ? z && nombreZona(z) : E.escena?.esc ? E.escena.pista?.(x, y) : undefined;
  if (dice !== undefined) {
    costePista = performance.now() - t;
    cartel.hidden = !dice;
    lienzo.style.cursor = dice ? 'pointer' : '';
    if (dice) {
      cartel.textContent = dice;
      junto();
    }
    return;
  }
  const calla = E.escena?.esc && E.escena.calla(); // antes de contestar, ni una pista: 'todo', o solo el 'nombre'
  if (calla === 'todo') return pasar(null);
  const r = M.senalar(x, y);
  costePista = performance.now() - t;
  if (hecho && (!r || r.c !== hecho.c || r.i !== hecho.i || r.l !== hecho.l)) M.senal(hecho.c, hecho.i, hecho.l, false);
  hecho = r;
  lienzo.style.cursor = r && !E.bisturi ? 'pointer' : '';
  cartel.hidden = !r || !!calla;
  if (!r) return apuntar([]);
  M.senal(r.c, r.i, r.l, true);
  if (calla) return;
  const gi = T.en[r.c.nombre][r.i],
    p = T.P[gi];
  if (E.bisturi) apuntar(queCorta(gi, T.izq(gi, r.l)).k);
  cartel.textContent = p.q ? T.nombre(gi) : (p.sys === 'origen' ? 'Origen: ' : 'Inserción: ') + T.M[p.en].n;
  const parte = p.q && !E.bisturi && T.parte(gi); // el bisturí se lleva el músculo entero
  if (parte) cartel.append(h('small', {}, parte));
  junto();
}

// ───────────────────────── rótulos
const rot = { sucio: true, quieto: 0, vista: null };
function pedirRotulos() {
  rot.sucio = true;
  rot.quieto = 0;
}
function zona() {
  const m = M.margen,
    a = $('barra').getBoundingClientRect(),
    o = app.getBoundingClientRect().top,
    b = $('abajo');
  return { x0: m.l + 12, x1: M.cw - m.r - 12, y0: a.bottom - o + 6, y1: M.ch - m.b - Math.max(10, b.offsetHeight ? 4 : 0) };
}
function rotular() {
  rot.sucio = false;
  rot.vista = { ...camara.cam };
  if (E.escena?.esc) {
    E.escena.rotular();
    return;
  }
  if (!E.nombres && !E.mov) {
    rotulos.ocultar();
    rotulos.vaciar();
    return;
  }
  if (E.mov) {
    rotularMovimiento();
    return;
  }
  if (E.dolor) {
    rotularDolor();
    return;
  }
  const V = M.visibles(lim(Math.round(M.cw * 0.4), 240, 480)),
    z = zona(),
    alto = z.y1 - z.y0,
    hueco = z.x1 - z.x0,
    max = lim(Math.floor(alto / 42), 3, hueco < 520 ? 6 : 11) * 2,
    s = E.sel,
    lam = !s && lamina();
  let it = [];
  const hues = s?.pieza != null && E.foco !== 'junto' && T.accidentes.puntos[s.pieza];
  if (hues) {
    // partes del hueso elegido
    it = partesHueso(s)
      .map((a, j) => ({ clave: 'a' + j, texto: a.n, p: a.p, accidente: j, a }))
      .filter(q => q.a.p !== rotulos.punto?.p && parteALaVista(q.a, s.claves[0], -0.35));
    const n = hueco < 520 ? 8 : max;
    if (it.length > n) {
      const paso = it.length / n;
      it = Array.from({ length: n }, (_, i) => it[Math.floor(i * paso)]);
    }
  } else {
    const G = new Map();
    for (const v of V) {
      const gi = T.en[v.c.nombre][v.i],
        p = T.P[gi];
      if (!p.q) continue;
      const d = T.deMusculo.get(gi),
        izq = T.izq(gi, v.l),
        mio = s && (d ? s.musculo === d.m.id && s.izq === izq : s.pieza === gi);
      const k = d && !(mio && d.m.p.length > 1) ? d.m.id + izq : 'p' + gi;
      let g = G.get(k);
      if (!g || (mio && !g.elegido && !d))
        G.set(
          k,
          (g = {
            n: 0,
            clave: k,
            gi,
            izq,
            p: v.p,
            pieza: v,
            elegido: mio,
            aparte: lam && !E.aislado.ver.has(gi * 2 + v.l), // en una lámina, lo que solo acompaña
            fuerte: !!lam?.partes,
            texto: mio && d && d.m.p.length > 1 ? d.m.p[d.parte][1] : T.nombre(gi),
            parte: mio && d ? d.parte : null,
          }),
        );
      g.n += v.n;
    }
    let otras = 4;
    const muda = ({ gi }) => lam?.mudas?.some(x => (typeof x === 'number' ? T.P[gi].q[3] === x : x.test(T.P[gi].q[2]))),
      menor = g => (turno(lam, g.gi) < 99 ? 0 : g.aparte ? 0.003 : 0.00012); // lo diminuto no se rotula, salvo que la lámina lo pida
    it = [...G.values()]
      .filter(g => g.elegido || (g.n > menor(g) && !muda(g)))
      .sort((a, b) => !!b.elegido - !!a.elegido || turno(lam, a.gi) - turno(lam, b.gi) || !!a.aparte - !!b.aparte || b.n - a.n)
      .filter((g, i, A) => A.findIndex(o => o.texto === g.texto) === i && (!g.aparte || otras-- > 0))
      .slice(0, lam?.partes ? Math.round(max * 0.45) : max);
    if (lam?.partes) it.push(...partesDeLamina(lam.partes, max - it.length));
    if (s?.musculo && E.foco === 'solo') it.push(...extremos(s));
  }
  rotulos.poner(it, z, M.silueta(z.y0, z.y1) || undefined);
}
/** partes de los huesos de una lámina, en el orden en que las da; de las que hay a los dos lados, una a cada lado por turno.
 *  a: la lámina, con lo que sale en ella; guarda ahí todas las partes de esos huesos */
function partesDeLamina(nombres, n, a = E.aislado) {
  const R = [];
  a.partes ??= [...a.ver]
    .filter(k => T.accidentes.puntos[k >> 1])
    .flatMap(k => {
      const d = { pieza: k >> 1, izq: T.izq(k >> 1, k & 1) };
      return partesHueso(d).map((q, j) => ({ ...q, ...d, j, k }));
    });
  let lado = 0; // hacia dónde se han ido acumulando
  for (const parte of nombres) {
    if (R.length >= n) break;
    const [nombre, hueso] = [parte].flat(),
      V = a.partes
        .filter(q => q.n.startsWith(nombre) && (!hueso || hueso.test(T.P[q.pieza].q[2])) && parteALaVista(q, q.k, -0.2))
        .map(q => ({ q, x: M.proyectar(q.p)[0] * M.cw }));
    if (!V.length) continue;
    const { q, x } = V.sort((b, c) => (b.x - c.x) * (lado > 0 ? 1 : -1))[0];
    lado += Math.sign(x - M.margen.l - (M.cw - M.margen.l - M.margen.r) / 2);
    R.push({
      nombre,
      clave: 'l' + q.pieza + '-' + q.izq + q.j,
      texto: q.n.replace(/ \(.*\)$/, ''),
      p: q.p,
      accidente: q.j,
      gi: q.pieza,
      izq: q.izq,
    });
  }
  return R;
}
/** de dónde nace y dónde se inserta un músculo, para rotular sus dos puntas cuando se ve solo */
function extremos(s) {
  if (s.extremos) return s.extremos;
  const m = T.M[s.musculo],
    R = [],
    cola = tendones(s).filter(k => /^(Calcaneal tendon|Iliotibial tract)$/.test(T.P[k >> 1].en)); // el músculo acaba donde acaba su tendón
  const cerca = (p, gis) => {
    // de los huesos en los que se sujeta, el que tiene más a mano esa punta
    if (gis.length < 2) return gis[0];
    let mejor = null,
      d = 1e9;
    for (const { c, i, l } of refs(aSuLado(gis, s))) {
      const q = c.piezas[i];
      for (let v = q.v0; v < q.v0 + q.nv; v += 1 + (q.nv >> 9)) {
        const x = M.vertice(c, v, l),
          e = Math.hypot(x[0] - p[0], x[1] - p[1], x[2] - p[2]);
        if (e < d) {
          d = e;
          mejor = T.en[c.nombre][i];
        }
      }
    }
    return mejor;
  };
  for (const [, , gis] of m.p) {
    const piezas = refs(T.claves(gis, s.izq));
    if (piezas.length > 3) continue;
    [
      ['Origen', 'origen', v => v < 0.07],
      ['Inserción', 'insercion', v => v > 0.93],
    ].forEach(([texto, tono, vale], j) => {
      let P = [];
      if (j && cola.length) {
        P = muestra(cola, 3000);
        const suelo = Math.min(...P.map(q => q[1]));
        P = P.filter(q => q[1] < suelo + 0.8);
      } else
        for (const { c, i, l } of piezas) {
          const q = c.piezas[i],
            b = (c.u8 ??= new Uint8Array(c.geo.vtx));
          for (let v = q.v0; v < q.v0 + q.nv; v++) if (vale(b[v * c.geo.paso + 21] / 255)) P.push(M.vertice(c, v, l));
        }
      if (!P.length) return;
      const g = [0, 1, 2].map(k => P.reduce((t, q) => t + q[k], 0) / P.length),
        e = q => Math.hypot(q[0] - g[0], q[1] - g[1], q[2] - g[2]),
        p = P.reduce((a, q) => (e(q) < e(a) ? q : a)),
        hueso = cerca(p, m.h[j]),
        sub = hueso != null ? T.P[hueso].n : '';
      if (R.some(o => o.texto === texto && (o.sub === sub || Math.hypot(...o.p.map((x, k) => x - p[k])) < 2.5))) return;
      R.push({ clave: tono + R.length, texto, sub, tono, p, extremo: true });
    });
  }
  return (s.extremos = R);
}
function tocarRotulo(it) {
  if (E.bisturi) {
    cortar(queCorta(it.gi, it.izq));
    return;
  }
  if (E.mov && !E.escena) {
    resaltar(it.id);
    return;
  }
  if (E.dolor || E.escena?.esc) {
    if (it.ir) irA(it.ir);
    return;
  }
  if (it.accidente !== undefined) {
    if (E.sel) marcarAccidente(it.accidente);
    else irA({ pieza: it.gi, izq: it.izq, accidente: it.accidente });
    return;
  }
  if (it.extremo) {
    if (compania(E.sel).zonas) ponFoco('junto');
    return;
  }
  if (it.elegido) {
    if (it.parte != null && T.M[E.sel.musculo]?.p.length > 1) {
      E.sel.parte = E.sel.parte === it.parte ? null : it.parte;
      refrescar();
      pintarFicha();
    }
    return;
  }
  const d = T.deMusculo.get(it.gi);
  elegir(d ? { musculo: d.m.id, izq: it.izq } : { pieza: it.gi, izq: it.izq });
  subirHoja();
}
/** partes con nombre del hueso elegido: { n: nombre, p: punto, u: dirección a la que mira la superficie } */
function partesHueso(s) {
  const k = s.izq ? -1 : 1;
  return (s.partes ??= T.accidentes.puntos[s.pieza].map(([i, x, y, z, a, b, c]) => {
    const m = Math.hypot(a, b, c);
    return { n: T.accidentes.nombres[i][0], p: [x * k, y, z], u: m ? [(a * k) / m, b / m, c / m] : null };
  }));
}
/** ¿esa parte mira hacia la cámara y no tiene nada delante? Con mínimo negativo valen también las del contorno. (tras M.visibles) */
function seVe({ p, u }, minimo = 0, fondo = 0.6) {
  const d = M.ojo.map((x, i) => x - p[i]);
  return (!u || (u[0] * d[0] + u[1] * d[1] + u[2] * d[2]) / Math.hypot(...d) > minimo) && !M.tapado(p, u ? fondo : 0.6);
}
/** ¿se ve esa parte de un hueso? El cuerpo, la cabeza y el cuello se reconocen desde cualquier lado, y los agujeros
 *  no miran a ninguno: basta con que no tengan nada delante */
function parteALaVista(q, clave, minimo) {
  if (/^(Cuerpo|Cabeza|Cuello) /.test(q.n)) {
    const r = refs([clave])[0];
    if (r && M.asoma(q.p, r)) return true;
  }
  return seVe(/^(Agujeros?|Canal|Conducto) /.test(q.n) ? { p: q.p } : q, minimo, 1.1);
}
/** señala una parte de un hueso y, si hace falta, gira la cámara hasta que se vea */
function marcarAccidente(j, volar = true) {
  const s = E.sel,
    a = partesHueso(s)[j];
  if (!a || !L.huesos) return;
  if (volar) girarHasta(s, a);
  rotulos.ponePunto(a.p, a.n);
  M.sucio = true;
  pedirRotulos();
  for (const b of $('ficha').querySelectorAll('[data-acc]')) {
    const si = +b.dataset.acc === j;
    b.setAttribute('aria-pressed', String(si));
    if (si && !volar) b.scrollIntoView({ block: 'nearest' });
  }
}
function girarHasta(s, a) {
  const { p, u } = a,
    [cx, cy, cz, r] = esferaDe(s.claves),
    foco = { x: (p[0] + cx) / 2, y: (p[1] + cy) / 2, z: (p[2] + cz) / 2, dist: lim(r * 4.2, camara.minimo * 1.6, 170) };
  // direcciones posibles, de la más frontal a esa superficie a la más oblicua, sin girar más de lo necesario
  const V = [];
  for (let az = -180; az < 180; az += 30)
    for (const el of [0, 28, -28, 58, -58]) {
      const A = az / 57.3,
        B = el / 57.3,
        f = u ? u[0] * Math.sin(A) * Math.cos(B) + u[1] * Math.sin(B) + u[2] * Math.cos(A) * Math.cos(B) : 0.8,
        giro = Math.abs(((((az - camara.cam.az + 540) % 360) + 360) % 360) - 180);
      V.push({ f, az, el, nota: f - giro / 700 - Math.abs(el) / 260 });
    }
  V.sort((x, y) => y.nota - x.nota);
  const [pieza] = refs(s.claves),
    libre = minimo => {
      const antes = M.cam,
        q = V.filter(v => v.f > minimo)
          .slice(0, 10)
          .find(v => {
            M.cam = { ...foco, az: v.az, el: v.el };
            M.matrices(M.cw, M.ch);
            M.visibles(128);
            return seVe(a, minimo * 0.6) && M.despejado(p, pieza) > 0.75;
          });
      M.cam = antes;
      return q;
    };
  let v;
  for (const minimo of [0.62, 0.2]) {
    for (let c = E.contexto; !v && c < (E.foco === 'cuerpo' ? 3 : E.contexto + 1); c++) {
      if (c !== E.contexto) {
        E.contexto = c;
        refrescar();
      }
      v = libre(minimo);
    }
    if (v) break;
  }
  v ||= V[0];
  camara.ir({ ...foco, az: v.az, el: v.el });
}

// ───────────────────────── movimientos
function abrirMovimiento(id, { lado, resalta = null, resto = E.mov?.resto || false, atras = false } = {}) {
  const v = T.V[id];
  if (!v) return;
  tomarBisturi(false);
  const nuevo = E.mov?.v !== v;
  if (nuevo && !atras) apilar({ movimiento: id });
  if (E.escena) quitarEscena(true);
  if (E.dolor) cerrarDolor(true);
  if (E.sel) {
    quitarSel();
    pintarModo();
  }
  E.vuelta = null;
  camara.minimo = 7;
  lado = v.lado ? lado || (nuevo ? 'der' : E.mov.lado) : 'der';
  if (lado === 'ambos' && !MV.admiteAmbos(v)) lado = 'der';
  E.mov = {
    v,
    lado,
    lista: MV.papeles(v, lado),
    f: nuevo ? 0 : E.mov.f,
    u: nuevo ? 0 : E.mov.u,
    dir: 1,
    espera: nuevo ? 0.5 : 0,
    play: nuevo ? !quieto.matches : E.mov.play,
    resalta,
    resto,
    velaHuesos: false,
    activos: [],
  };
  if (nuevo && quieto.matches) {
    E.mov.f = E.mov.u = 1;
  }
  pestana('movs');
  app.dataset.modo = 'mover';
  $('player').hidden = false;
  M.elegidas = [];
  rotulos.vaciar(); // los nombres de la vista anterior ya no valen
  const seguir = () => {
    if (E.mov?.v !== v) return;
    refrescar();
    trazarGuia();
    E.mov.cuadro = puntosMovimiento();
    posar();
    camaraMovimiento();
    pedirRotulos();
  };
  if (L.musculos && L.huesos) seguir();
  else Promise.all(['huesos', 'musculos', 'sentidos'].map(f => cargar(f, true))).then(seguir);
  pintarFicha();
  pintarPlayer();
  pintarPildora();
  pintarSalientes();
  acomodar();
  ponHash(escribe(id, {}, { otroLado: lado === 'izq', ambos: lado === 'ambos' }));
  if (nuevo) subirHoja();
}
/** mueve el cuerpo para otra escena, sin ficha ni mandos. mudo(r): ¿se enseña ese músculo de la lista de los que actúan? */
function moverPara(v, mudo) {
  if (E.mov?.v === v) {
    E.mov.mudo = mudo;
    pintarPapeles();
    return;
  }
  if (E.mov) quitarMovimiento();
  const f = quieto.matches ? 1 : 0;
  E.mov = {
    v,
    lado: 'der',
    lista: MV.papeles(v, 'der'),
    f,
    u: f,
    dir: 1,
    espera: 0.5,
    play: !f,
    resalta: null,
    activos: [],
    mudo,
  };
  pintarPapeles();
  trazarGuia();
  E.mov.cuadro = puntosMovimiento();
  posar();
}
/** el cuerpo vuelve a estar quieto y de pie */
function quitarMovimiento() {
  E.mov = null;
  rotulos.poneRuta(null);
  M.aire = 0;
  M.postura({});
  limpiarTintes();
}
function cerrarMovimiento(callado) {
  if (!E.mov) return;
  quitarMovimiento();
  app.dataset.modo = 'explorar';
  $('player').hidden = true;
  rotulos.vaciar();
  refrescar();
  if (!callado) {
    E.pila = [];
    if (lamina()) encuadrarLamina();
    else camara.ir(ENTERO);
    ponHash(hashBase());
  }
  pintarFicha();
  pintarSalientes();
}
/** región del esqueleto a la que acompaña una pieza: los discos van con la columna y los meniscos con la pierna */
const grupoOseo = p =>
  p.sys !== 'discos'
    ? T.grupos[p.q[3]][1]
    : /menisc/i.test(p.en)
      ? 'Muslo y pierna'
      : /ubic/.test(p.en)
        ? 'Pelvis'
        : 'Columna vertebral';
function trazarGuia() {
  const { v, lado } = E.mov,
    R = (lado === 'ambos' ? ['der', 'izq'] : [lado]).map(l => MV.recorrido(v, l, esq)).filter(Boolean);
  rotulos.poneRuta(R);
}
/** Lo que tiene que verse de principio a fin: el recorrido, los huesos que más se desplazan y los músculos que actúan. */
function puntosMovimiento() {
  const { v, lado, lista } = E.mov,
    H = L.huesos,
    S = [],
    toma = (c, i, l, n, papel) => {
      const q = c.piezas[i],
        paso = Math.max(1, Math.floor(q.nv / n));
      for (let a = q.v0; a < q.v0 + q.nv; a += paso) S.push({ c, a, l, papel, p: [] });
    };
  H.piezas.forEach((q, i) => {
    const grupo = grupoOseo(q);
    if (!MV.sobra(v, grupo)) for (let l = 0; l <= (q.par ? 1 : 0); l++) if (H.modo[l][i]) toma(H, i, l, 8, null);
  });
  for (const r of lista)
    if (r.papel !== 'an')
      for (const [clave, , I] of T.M[r.id].p)
        if (!r.parte || clave === r.parte)
          for (const gi of I)
            for (let l = 0; l <= (T.P[gi].par ? 1 : 0); l++) {
              const izq = T.izq(gi, l);
              if ((T.P[gi].lado === 0 || (izq ? r.izq : r.der)) && !MV.velado(v, lado, r.id, clave, izq))
                toma(L.musculos, T.P[gi].i, l, 14, r.papel);
            }
  for (const f of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    M.postura(MV.posturaFija(v, v.de + (v.a - v.de) * f, lado, esq));
    for (const s of S) s.p.push(M.vertice(s.c, s.a, s.l));
  }
  let tope = 0;
  for (const s of S) {
    s.d = Math.max(...s.p.map(q => Math.hypot(q[0] - s.p[0][0], q[1] - s.p[0][1], q[2] - s.p[0][2])));
    if (!s.papel) tope = Math.max(tope, s.d);
  }
  const P = (rotulos.ruta || []).flatMap(r => r.L.map(p => [...p, 'ruta']));
  for (const s of S) {
    if (s.papel) for (const p of s.p) P.push([...p, s.papel]);
    else if (tope > 10 && s.d > tope * 0.4) for (const p of s.p.slice(2)) P.push([...p, 'hueso']); // al arrancar basta con ver el recorrido
  }
  return P;
}
function camaraMovimiento() {
  const { v, lado, cuadro, vista } = E.mov,
    k = v.cam,
    at = Math.abs(k.az) > 90;
  if (!cuadro) return;
  const az =
    lado === 'izq' ? -k.az : lado === 'der' ? k.az : at ? Math.sign(k.az) * (180 - (180 - Math.abs(k.az)) * 0.45) : k.az * 0.45;
  // los músculos, hacia el centro: a los lados van los nombres
  const libre = M.cw - margen.l - margen.r,
    ancho = { ag: libre < 520 ? 0.5 : 0.6, si: libre < 520 ? 0.62 : 0.7, ruta: 0.94, hueso: 1 };
  camara.ir(
    M.encuadrar(
      cuadro.map(p => [p[0], p[1], p[2], ancho[p[3]]]),
      vista || { az, el: k.el },
      margen,
      k.dist * 0.8,
    ),
  );
}
function pintarPapeles() {
  const m = E.mov,
    { v, lado, resalta } = m;
  if (!L.musculos) return;
  const c = L.musculos,
    izq1 = lado === 'izq';
  M.trazo = 1;
  M.tandas = v.r === 'mandibula' ? 0.44 : 0.16;
  m.activos = [];
  cadaPieza((q, i, l, p) => {
    if (q === c) {
      M.modo(c, i, l, m.resto ? VELO : OCULTO);
      M.tinte(c, i, l, null, 0);
      M.accion(c, i, l, 0, 0);
      return;
    }
    let x = 0;
    const g = p.q && T.grupos[p.q[3]],
      izq = T.izq(p.gi, l);
    if (q.nombre === 'huesos')
      x = p.sys === 'senos' || sinNariz(p.gi) ? 0 : MV.modoHueso(v, lado, p.en, grupoOseo(p), izq, p.lado === 0);
    else if (q.nombre === 'sentidos' && g[1] === 'Globo ocular' && !deBase.has(p.gi * 2))
      x = MV.modoHueso(v, lado, p.en, 'Cara', izq, true) && (VELADAS.has(p.gi) ? 2 : 1);
    if (x === OPACO && m.velaHuesos) x = VELO;
    M.modo(q, i, l, x);
    if (p.gi === negra) M.tinte(q, i, l, NEGRO, 1);
    else if (q.nombre === 'huesos') M.tinte(q, i, l, x === VELO ? MARFIL : null, x === VELO ? 0.65 : 0);
  });
  const pon = (gi, r, parte, modo, k) => {
    const p = T.P[gi],
      i = p.i;
    for (let l = 0; l <= (p.par ? 1 : 0); l++) {
      const izq = T.izq(gi, l),
        medio = p.lado === 0;
      if (!medio && !(izq ? r.izq : r.der)) continue;
      let q = modo;
      if (MV.velado(v, lado, r.id, parte, izq)) q = VELO;
      if (resalta) q = r.id === resalta ? OPACO : VELO;
      if (parte === null && c.modo[l][i] && !m.resto) continue; // un tendón compartido ya está dibujado
      M.modo(c, i, l, q);
      M.tinte(c, i, l, TONO[r.papel], k);
      if (r.papel !== 'an' && parte !== null) m.activos.push({ i, l, k: r.papel === 'ag' ? 1 : 0.55 });
    }
  };
  const salen = m.mudo ? m.lista.filter(m.mudo) : m.lista;
  for (const r of salen)
    for (const [clave, , I] of T.M[r.id].p)
      if (!r.parte || clave === r.parte)
        for (const gi of I) pon(gi, r, clave, r.papel === 'an' ? VELO : OPACO, r.papel === 'an' ? 0.75 : 0.72);
  for (const r of salen)
    for (const en of MV.COMPANIA[r.id] || [])
      c.piezas.forEach((p, i) => {
        if (p.en === en) pon(p.gi, r, null, r.papel === 'an' || en === 'Iliotibial tract' ? VELO : OPACO, 0.6);
      });
  M.elegidas = resalta ? refs(T.claves(T.M[resalta].gis, izq1)).filter(({ i, l }) => c.modo[l][i] === OPACO) : [];
  activar();
  M.sucio = true;
}
function activar() {
  const m = E.mov,
    a = 0.1 + 0.9 * m.f;
  for (const { i, l, k } of m.activos) M.accion(L.musculos, i, l, k * a, 1);
}
function posar() {
  const m = E.mov,
    { v, lado, f } = m,
    P = MV.posturaFija(v, v.de + (v.a - v.de) * f, lado, esq);
  M.aire = P.aire || 0;
  M.postura(P);
  activar();
  rotulos.avance = f;
  const r = $('recorrido');
  r.value = Math.round(f * 1000);
  r.style.setProperty('--f', (f * 100).toFixed(1) + '%');
  $('grados').textContent = valor(v, v.de + (v.a - v.de) * f);
  r.setAttribute('aria-valuetext', $('grados').textContent);
}
const valor = (v, x) => {
  x = Math.round(x);
  return (x < 0 ? '−' : '') + Math.abs(x) + (v.u === 'mm' ? ' mm' : v.u === '%' ? ' %' : '°');
};
function avanzar(dt) {
  const m = E.mov,
    d = 1.9 / E.vel;
  if (m.espera > 0) {
    m.espera -= dt;
    M.sucio = true;
    return;
  }
  m.u += (m.dir * dt) / d;
  if (m.u >= 1) {
    m.u = 1;
    m.dir = -1;
    m.espera = 0.75 / E.vel;
  } else if (m.u <= 0) {
    m.u = 0;
    m.dir = 1;
    m.espera = 0.45 / E.vel;
  }
  m.f = suave(m.u);
  posar();
}
function reproducir(si) {
  const m = E.mov;
  if (!m) return;
  m.play = si;
  if (si) m.espera = 0;
  else pedirRotulos();
  pintarPlayer();
}
/** para el movimiento en un momento, de 0 a 1 */
function parar(f) {
  const m = E.mov;
  m.play = false;
  m.f = f;
  let a = 0,
    b = 1;
  for (let i = 0; i < 18; i++) {
    const c = (a + b) / 2;
    suave(c) < f ? (a = c) : (b = c);
  }
  m.u = a;
  posar();
  pintarPlayer();
}
/** deja a un músculo solo ante la vista y vuelve translúcidos a los demás */
function resaltar(id) {
  const m = E.mov;
  if (!m) return;
  const antes = m.resalta;
  m.resalta = id === antes ? null : id;
  m.velaHuesos = false;
  pintarPapeles();
  if (m.resalta) {
    const k = T.claves(T.M[m.resalta].gis, m.lado === 'izq').filter(k =>
        refs([k]).every(({ c, i, l }) => c.modo[l][i] === OPACO),
      ),
      e = camara.meta,
      foco = [e.x, e.y, e.z, e.dist / 5.7],
      R = refs(k);
    const ve = () => {
      const q = M.medir({ ...e }, R, 120);
      return q.vista / Math.max(1, q.sola);
    };
    if (R.length && ve() < 0.3) {
      let a = mejorAngulo(k, foco);
      if (a.razon < 0.3) {
        m.velaHuesos = true;
        pintarPapeles();
        if (ve() < 0.3) a = mejorAngulo(k, foco);
        else a = null;
      }
      if (a) {
        m.vista = { az: a.az, el: a.el };
        camaraMovimiento();
      }
    }
  } else if (antes) {
    m.vista = null;
    camaraMovimiento();
  }
  pintarRoles();
  pedirRotulos();
}
function rotularMovimiento() {
  const m = E.mov,
    z = zona(),
    max = z.x1 - z.x0 < 520 ? 7 : 12;
  if (!(E.nombres || m.mudo) || !L.musculos) {
    rotulos.ocultar();
    rotulos.vaciar();
    return;
  }
  // los nombres se enganchan a un vértice del músculo en mitad del recorrido y lo siguen
  const c = L.musculos,
    f = m.f,
    P = MV.posturaFija(m.v, m.v.de + (m.v.a - m.v.de) * 0.5, m.lado, esq);
  M.postura(P);
  const V = M.visibles(240),
    G = new Map();
  for (const r of m.lista) {
    if (r.papel === 'an' && m.resalta !== r.id) continue;
    if (m.resalta && r.id !== m.resalta) continue;
    if (m.mudo && !m.mudo(r)) continue;
    const mu = T.M[r.id];
    for (const izq of [false, true]) {
      // con los dos lados en marcha basta rotular uno
      if (!(izq ? r.izq : r.der) || (izq && r.der)) continue;
      let g = null,
        n = 0;
      for (const [clave, , I] of mu.p)
        if (!r.parte || clave === r.parte)
          for (const gi of I) {
            const e = V.find(v => v.c === c && v.i === T.P[gi].i && T.izq(gi, v.l) === izq);
            if (e) {
              n += e.n;
              if (!g || e.n > g.n) g = e;
            } else if (!g && r.papel === 'ag') {
              const k = T.clave(gi, izq);
              if (k !== null) g = { i: T.P[gi].i, l: k & 1, n: 0, p: null };
            }
          }
      if (!g || (r.papel === 'si' && n < 0.0004)) continue;
      const q = c.piezas[g.i];
      let v;
      if (g.p) v = M.vecino(c, g.i, g.l, g.p);
      else {
        const s = [0, 0, 0];
        let w = 0;
        for (let a = q.v0; a < q.v0 + q.nv; a += 1 + (q.nv >> 6)) {
          M.vertice(c, a, g.l).forEach((x, i) => {
            s[i] += x;
          });
          w++;
        }
        v = M.vecino(
          c,
          g.i,
          g.l,
          s.map(x => x / w),
        );
      }
      const k = r.id + (r.parte || '') + izq;
      if (!G.has(k))
        G.set(k, {
          clave: k,
          id: r.id,
          texto: mu.n,
          sub: r.parte ? mu.p.find(x => x[0] === r.parte)?.[1] : '',
          tono: r.papel,
          fondo: true,
          n,
          peso: { ag: 2, an: 1.5, si: 0 }[r.papel] + n,
          elegido: m.resalta === r.id,
          punto: () => M.vertice(c, v, g.l),
        });
    }
  }
  const s = M.silueta(z.y0, z.y1);
  m.f = f;
  posar();
  const it = [...G.values()].sort((a, b) => b.peso - a.peso).slice(0, max);
  rotulos.poner(it, z, s ? [s[0] - 14, s[1] + 14] : undefined);
}

// ───────────────────────── dolor referido
let piel = null; // la piel del modelo, para saber qué zona hay en cada sitio
const miras = new Map(); // desde dónde se ve mejor cada mapa o cada caso, en el lado derecho: el izquierdo es su reflejo
const PECHO = new Set(['pecho', 'pecho-franjas', 'mama', 'esternon', 'esternon-alto', 'infraclavicular']); // su ficha avisa del corazón
const nombreZona = z => ZONAS[z].n;
/** Abre un mapa de dolor. d: { gatillo: músculo, j, izq } enseña a qué zonas manda el dolor uno de sus puntos,
 *  { duele: zona, izq }, qué puntos lo mandan a esa zona, y { duele: '' }, el cuerpo entero para tocar dónde duele */
function abrirDolor(d, { atras = false, toque = false } = {}) {
  const Q = PUNTOS[d.gatillo],
    v = E.dolor;
  if (d.gatillo ? !Q : d.duele && !ZONAS[d.duele]) return;
  tomarBisturi(false);
  const nuevo = !v || v.gatillo !== d.gatillo || v.duele !== d.duele;
  if (nuevo && !atras) apilar(d);
  if (E.escena) quitarEscena(true);
  if (E.mov) cerrarMovimiento(true);
  if (E.sel) quitarSel();
  E.vuelta = null;
  camara.minimo = 7;
  camara.suelta = false;
  const s = (E.dolor = Q
    ? { gatillo: d.gatillo, j: lim(d.j || 0, 0, Q.length - 1), izq: !!d.izq, cerca: nuevo ? !!d.cerca : v.cerca }
    : { duele: d.duele, izq: !!d.izq });
  if (toque) s.desde = { az: camara.meta.az, el: camara.meta.el }; // si se ha tocado en la figura, mejor no girarla
  app.dataset.modo = 'dolor';
  M.elegidas = [];
  rotulos.vaciar();
  rotulos.ponePuntos([]);
  pestana('clinica', 'dolor');
  deDolor.filter(f => !L[f]).forEach(f => cargar(f, true));
  refrescar();
  pintarFicha();
  pintarModo();
  pintarPildora();
  pintarSalientes();
  ponHash(escribe(direccionDolor(), {}, { otroLado: s.izq }));
  if (nuevo) subirHoja();
}
const deDolor = ['huesos', 'musculos', 'sentidos', 'piel']; // lo que hace falta tener bajado
const hashDolor = s => (s.gatillo ? 'dolor-' + s.gatillo : 'duele' + (s.duele && '-' + s.duele)),
  direccionDolor = (s = E.dolor) => hashDolor(s) + (PUNTOS[s.gatillo]?.length > 1 ? '-' + (s.j + 1) : '');
function cerrarDolor(callado) {
  if (!E.dolor) return;
  E.dolor = null;
  app.dataset.modo = 'explorar';
  M.ponDolor(null);
  rotulos.ponePuntos([]);
  rotulos.vaciar();
  limpiarTintes();
  refrescar();
  if (!callado) {
    E.pila = [];
    if (lamina()) encuadrarLamina();
    else camara.ir(ENTERO);
    ponHash(hashBase());
  }
  pintarFicha();
  pintarModo();
  pintarSalientes();
}
/** lo que enseña un mapa: los trazos y la piel de cada zona, y los puntos gatillo que se marcan */
function prepararDolor(s) {
  piel ??= new Piel(L.piel);
  const zona = principal => id => {
      const trazos = piel.trazos(id, s.izq);
      return { id, principal, trazos, piel: piel.dentro(trazos) };
    },
    punto = ({ musculo, j }) => {
      const p = enLado(PUNTOS[musculo][j].p, s.izq);
      return { musculo, j, p, n: piel.cara(p) };
    };
  if (s.gatillo) {
    const q = PUNTOS[s.gatillo][s.j];
    s.zonas = [...q.principal.map(zona(true)), ...q.posible.map(zona(false))];
    s.puntos = PUNTOS[s.gatillo].map((_, j) => punto({ musculo: s.gatillo, j }));
  } else {
    const O = s.duele ? origenes(s.duele) : [],
      A = O.filter(o => o.principal);
    s.zonas = s.duele ? [zona(true)(s.duele)] : [];
    s.puntos = (A.length ? A : O).map(punto);
  }
  // el dolor sale del punto y va llegando a sus zonas
  const sale = s.gatillo && s.puntos[s.j].p,
    lejos = (m, q) => Math.max(m, Math.hypot(...q.p.map((x, i) => x - sale[i])));
  if (sale && !quieto.matches) s.onda = { t: 0, p: sale, fin: 6 + s.zonas.flatMap(z => z.piel).reduce(lejos, 0) };
}
/** músculos que se ven en un mapa: el del punto o, si se parte de la zona, los que la tienen de zona principal */
const suyosDolor = s => (s.gatillo ? [s.gatillo] : [...new Set((s.puntos || []).map(q => q.musculo))]);
function pintarDolor() {
  const s = E.dolor,
    nuevo = !s.zonas && deDolor.every(f => L[f]);
  if (nuevo) prepararDolor(s);
  const suyo = new Set(suyosDolor(s).flatMap(id => T.claves(T.M[id].gis, s.izq))),
    huesos = s.cerca && new Set(compania({ musculo: s.gatillo, izq: s.izq }).claves);
  M.tandas = 0.1; // algo de cuerpo para la piel
  M.trazo = s.cerca ? 1 : 0.45;
  cadaPieza((c, i, l, p) => {
    const k = p.gi * 2 + l,
      f = c.nombre;
    let m = OCULTO;
    if (f === 'piel') m = s.cerca ? OCULTO : VELO;
    else if (suyo.has(k)) m = OPACO;
    else if (f === 'huesos') m = p.sys === 'senos' || sinNariz(p.gi) || (huesos && !huesos.has(k)) ? OCULTO : OPACO;
    else if (f === 'sentidos' && !s.cerca && p.q && T.grupos[p.q[3]][1] === 'Globo ocular' && !deBase.has(p.gi * 2))
      m = VELADAS.has(p.gi) ? VELO : OPACO;
    M.modo(c, i, l, m);
    if (p.gi === negra) M.tinte(c, i, l, NEGRO, 1);
    else M.tinte(c, i, l, f === 'huesos' ? tema.gris : null, f === 'huesos' ? 0.66 : 0);
  });
  const Z = s.zonas || [],
    trazos = Z.flatMap(z => z.trazos);
  M.ponDolor(trazos.length ? trazos : null, {
    n: Z.filter(z => z.principal).flatMap(z => z.trazos).length,
    color: tema.dolor,
    grano: 7.5,
    onda: s.onda ? [...s.onda.p, 0] : undefined,
  });
  const nombre = q => `${T.M[q.musculo].n}: ${PUNTOS[q.musculo][q.j].n}`;
  rotulos.ponePuntos(
    (s.puntos || []).map(q => ({
      p: q.p,
      n: s.cerca ? normalMusculo(q, s.izq) : q.n,
      texto: s.gatillo && s.puntos.length > 1 ? String(q.j + 1) : '',
      activo: !!s.gatillo && q.j === s.j,
      titulo: nombre(q),
      al: () => irA({ gatillo: q.musculo, j: q.j, izq: s.izq }),
    })),
  );
  M.sucio = true;
  pedirRotulos();
  if (nuevo && !camara.suelta) camaraDolor(); // si la piel ha tardado, puede que ya la hayan movido
}
/** hacia dónde mira la superficie del músculo donde está el punto */
function normalMusculo(q, izq) {
  if (q.m) return q.m;
  let d = 1e9;
  for (const { c, i, l } of refs(T.claves(T.M[q.musculo].gis, izq))) {
    const v = M.vecino(c, i, l, q.p),
      e = Math.hypot(...M.vertice(c, v, l).map((x, k) => x - q.p[k]));
    if (e < d) {
      d = e;
      q.m = normalDe(c, v, l === 1);
    }
  }
  return q.m || q.n;
}
/** encuadra el mapa. s.vista: desde dónde, si se ha pedido una en concreto · s.entero: con el cuerpo entero */
function camaraDolor() {
  const s = E.dolor;
  if (!s?.zonas) return; // la piel aún está por llegar
  if (!s.zonas.length || s.entero) {
    camara.ir({ ...ENTERO, ...s.vista });
    return;
  }
  const superficie = z => z.piel.reduce((t, q) => t + q.s, 0),
    suma = s.zonas.filter(z => z.principal).reduce((t, z) => t + superficie(z), 0) || 1;
  let P, Q, minimo;
  if (s.cerca) {
    P = muestra(T.claves(T.M[s.gatillo].gis, s.izq));
    Q = s.puntos.map(q => ({ p: q.p, n: normalMusculo(q, s.izq), s: q.j === s.j ? 1 : 0.15 }));
    minimo = 26;
  } else {
    const deZona = s.zonas.flatMap(z => z.piel.map(q => ({ ...q, s: z.principal ? q.s : q.s * 0.25 }))),
      paso = Math.ceil(deZona.length / 300),
      centro = [0, 1, 2].map(i => deZona.reduce((t, q) => t + q.p[i], 0) / deZona.length),
      puntos = s.gatillo ? [s.puntos[s.j]] : s.puntos.filter(q => Math.hypot(...q.p.map((x, i) => x - centro[i])) < 45);
    P = [...deZona.filter((_, i) => i % paso === 0), ...puntos].map(q => q.p);
    for (const { p } of puntos) P.push([p[0], p[1] + 5, p[2]], [p[0], p[1] - 5, p[2]]); // con algo de su músculo
    Q = [...deZona, ...puntos.map(q => ({ ...q, s: ((s.gatillo ? 0.35 : 0.15) * suma) / Math.sqrt(puntos.length) }))];
    minimo = 62;
  }
  camaraMapa(s, [hashDolor(s), s.j, !!s.cerca].join(), { P, Q, minimo, velos: !s.cerca });
}
/** Encuadra un mapa de la piel desde donde mejor se vea. s: el mapa, con su lado y, si se han pedido, la vista o desde cuál se parte
 *  k: con qué nombre se recuerda la vista · P: los puntos que han de caber · Q: lo que ha de quedar de cara, { p, n, s }
 *  minimo: lo más cerca que se pone · velos: ver mirador · vista: la del lado derecho, si no hay que buscarla */
function camaraMapa(s, k, { P, Q, minimo, velos = true, vista }) {
  const libre = M.cw - margen.l - margen.r,
    ancho = !E.nombres ? 0.86 : libre < 520 ? 0.56 : lim(1 - 290 / libre, 0.5, 0.7),
    marco = v =>
      M.encuadrar(
        P.map(p => [...p, ancho]),
        v,
        margen,
        minimo,
        22,
      ),
    reflejo = v => ({ az: s.izq ? -v.az : v.az, el: v.el });
  if (s.desde) s.vista ??= mirador(M, Q, marco, true, s.desde);
  else if (!s.vista && !miras.has(k)) miras.set(k, vista || reflejo(mirador(M, Q, marco, velos)));
  camara.ir(marco(s.vista || reflejo(miras.get(k))));
}
function centrarDolor() {
  E.dolor.vista = null;
  E.dolor.entero = false;
  camaraDolor();
}
/** el sitio de la piel que hay bajo un punto de la pantalla, o null */
function pielBajo(x, y) {
  const r = piel && M.senalar(x, y, VELO);
  if (r?.c.nombre !== 'piel') return null;
  const v = r.p.map((q, i) => q - M.ojo[i]),
    l = Math.hypot(...v);
  return r.p.map((q, i) => q + (v[i] / l) * 0.6); // la piel se dibuja un poco adelantada
}
/** la zona de dolor a la que pertenece ese sitio, si pertenece a alguna, y su lado */
function zonaBajo(x, y) {
  const p = !E.dolor.cerca && pielBajo(x, y);
  return p ? { duele: piel.zonaEn(p), izq: p[0] > 0 } : null;
}
function rotularDolor() {
  const s = E.dolor,
    z = zona();
  if (!s.zonas) return;
  M.visibles(lim(Math.round(M.cw * 0.4), 240, 480), true);
  let it;
  if (s.cerca)
    it = s.puntos.map(q => ({
      clave: 'g' + q.j,
      texto: PUNTOS[s.gatillo][q.j].n,
      p: q.p,
      fuerte: q.j === s.j,
      ir: { gatillo: s.gatillo, j: q.j, izq: s.izq },
    }));
  else if (s.gatillo)
    it = s.zonas.map(q => {
      const V = q.piel.filter(x => aLaVista(M, x)),
        total = q.piel.reduce((t, x) => t + x.s, 0),
        ve = V.reduce((t, x) => t + x.s, 0);
      if (ve < Math.min(1.5, total * 0.12)) return null;
      const c = [0, 1, 2].map(i => V.reduce((t, x) => t + x.p[i] * x.s, 0) / ve),
        e = x => Math.hypot(...x.p.map((y, i) => y - c[i])),
        [texto, ...sub] = nombreZona(q.id).split(/, | \(/);
      return {
        clave: q.id,
        texto,
        sub: sub.join(', ').replace(')', ''),
        tono: 'dolor',
        fuerte: q.principal,
        p: V.reduce((a, x) => (e(x) < e(a) ? x : a)).p,
        ir: { duele: q.id, izq: s.izq },
      };
    });
  else
    it = s.puntos
      .filter((q, i, A) => A.findIndex(o => o.musculo === q.musculo) === i)
      .map(q => ({ clave: q.musculo, texto: T.M[q.musculo].n, p: q.p, ir: { gatillo: q.musculo, j: q.j, izq: s.izq } }));
  rotulos.poner(it.filter(Boolean), z, M.silueta(z.y0, z.y1) || undefined);
}

// ───────────────────────── panel: capas
const gruposDe = f => T.grupos.map((g, i) => i).filter(i => f(T.grupos[i][0]));
const visibleGrupo = g => {
  const s = T.grupos[g][0];
  return E.capas[capaDe[s].id].on && E.sis[s] && E.grupos[g];
};
const rehacer = c => {
  c.sis.forEach(s => {
    E.sis[s] = s !== 'senos';
  });
  gruposDe(s => capaDe[s] === c).forEach(g => {
    E.grupos[g] = !esNariz(g);
  });
};
function salirDeAislado() {
  dejarAislado();
  cerrarEscena();
  if (E.sel && E.foco !== 'cuerpo') soltar();
}
function ponCapa(id, on) {
  const c = CAPAS.find(x => x.id === id),
    e = E.capas[id],
    m = E.capas.musculos,
    dentro = ['nervios', 'vasos', 'organos', 'ligamentos'];
  salirDeAislado();
  e.on = on;
  if (on) {
    if (!gruposDe(s => capaDe[s] === c).some(visibleGrupo)) rehacer(c);
    traer(c);
    if (dentro.includes(id) && m.on && !m.velo && !E.bisturi) {
      m.velo = E.autoVelo = true;
      decir('Músculos en rayos X', 'Deshacer', () => {
        m.velo = E.autoVelo = false;
        refrescar();
        sincronizar();
      });
    }
  } else if (E.autoVelo && !dentro.some(x => E.capas[x].on)) m.velo = E.autoVelo = false;
  refrescar();
  sincronizar();
}
function ponSis(s, on) {
  const c = capaDe[s],
    e = E.capas[c.id];
  salirDeAislado();
  if (on && !e.on) {
    c.sis.forEach(x => {
      E.sis[x] = false;
    });
    ponCapa(c.id, true);
    c.sis.forEach(x => {
      E.sis[x] = false;
    });
  }
  E.sis[s] = on;
  if (on)
    gruposDe(x => x === s).forEach(g => {
      E.grupos[g] = !esNariz(g);
    });
  if (!c.sis.some(x => E.sis[x])) {
    e.on = false;
    rehacer(c);
  }
  refrescar();
  sincronizar();
}
function ponGrupo(g, on) {
  const s = T.grupos[g][0],
    c = capaDe[s],
    e = E.capas[c.id];
  salirDeAislado();
  if (on) {
    if (!e.on) {
      ponCapa(c.id, true);
      c.sis.forEach(x => {
        E.sis[x] = false;
      });
    }
    if (!E.sis[s]) {
      gruposDe(x => x === s).forEach(x => {
        E.grupos[x] = false;
      });
      E.sis[s] = true;
    }
    E.grupos[g] = true;
  } else {
    E.grupos[g] = false;
    if (!gruposDe(x => capaDe[x] === c).some(visibleGrupo)) {
      e.on = false;
      rehacer(c);
    }
  }
  refrescar();
  sincronizar();
}
const VISTAS = [
  // 1: se ve · 2: en rayos X · lista: solo esos sistemas · media: solo un lado del cuerpo · bisturi: con él en la mano
  ['Esqueleto', { huesos: 1 }],
  ['Músculos', { huesos: 1, musculos: 1, sentidos: 1, media: 1 }],
  ['Nervios', { huesos: 2, nervios: 1, sentidos: 1 }],
  ['Circulación', { huesos: 2, vasos: 1, organos: ['corazon'] }],
  ['Órganos', { huesos: 2, organos: 1, nervios: ['encefalo'] }],
  ['Piel', { piel: 1, sentidos: 1 }],
  ['Disección', { huesos: 1, musculos: 1, nervios: 1, vasos: 1, organos: 1, ligamentos: 1, sentidos: 1, piel: 1, bisturi: 1 }],
  [
    'Todo',
    {
      huesos: 1,
      musculos: 2,
      nervios: 1,
      vasos: 1,
      organos: 1,
      ligamentos: 1,
      envolturas: 0,
      sentidos: 1,
      linfatico: 1,
      piel: 2,
    },
  ],
];
function ponVista(v) {
  dejarAislado();
  cerrarEscena();
  soltar();
  E.autoVelo = false;
  E.nivel = 0;
  E.media = !!v.media;
  for (const c of CAPAS) {
    const k = v[c.id] || 0,
      e = E.capas[c.id];
    e.on = !!k;
    e.velo = k === 2;
    rehacer(c);
    if (k.length)
      c.sis.forEach(s => {
        E.sis[s] = k.includes(s);
      });
    if (e.on) traer(c);
  }
  refrescar();
  sincronizar();
  camara.ir(ENTERO);
  if (v.bisturi) tomarBisturi(true);
}

const UI = { sis: {}, grupos: {}, ojos: [] };
function pintarCapas() {
  const lista = CAPAS.map(c => {
    const sub = h('div', { class: 'sub', id: 'sub-' + c.id, hidden: true });
    const abre = h(
      'button',
      {
        class: 'abre',
        'aria-expanded': 'false',
        'aria-controls': sub.id,
        onclick: () => despliega(abre, sub, () => contenidoCapa(c)),
      },
      icono('abre'),
      h('i', { class: 'muestra', style: `--c1:${c.color[0]};--c2:${c.color[1] || c.color[0]}` }),
      h('span', {}, c.n),
    );
    const rx = h(
      'button',
      {
        class: 'rx',
        title: 'Rayos X',
        'aria-label': `${c.n} en rayos X`,
        'aria-pressed': 'false',
        onclick: () => {
          E.autoVelo = false;
          E.capas[c.id].velo = !E.capas[c.id].velo;
          if (!E.capas[c.id].on) ponCapa(c.id, true);
          salirDeAislado();
          refrescar();
          sincronizar();
        },
      },
      icono('velo'),
    );
    const int = interruptor(c.n, false, () => ponCapa(c.id, !E.capas[c.id].on));
    c.ui = { abre, sub, rx, int };
    return h('li', {}, h('div', { class: 'fila' }, abre, rx, int), sub);
  });
  $('p-capas').replaceChildren(
    h('ul', { class: 'arbol' }, lista),
    h('h2', { class: 'titulillo' }, 'Vistas preparadas'),
    h(
      'div',
      { class: 'fichas' },
      VISTAS.map(([n, v]) => h('button', { onclick: () => ponVista(v) }, n)),
    ),
    h('p', { id: 'resto', class: 'nota' }),
  );
  sincronizar();
}
function despliega(b, sub, llenar) {
  const si = b.getAttribute('aria-expanded') !== 'true';
  b.setAttribute('aria-expanded', String(si));
  if (si && !sub.firstChild) {
    sub.append(...[llenar()].flat());
    sincronizar();
  }
  sub.hidden = !si;
}
function contenidoCapa(c) {
  const R = [];
  if (c.id === 'musculos') {
    // pelado por planos de profundidad
    const i = h('input', {
      type: 'range',
      min: 0,
      max: 4,
      step: 1,
      value: E.nivel,
      id: 'nivel',
      'aria-label': 'Quitar músculos superficiales',
      oninput: () => {
        salirDeAislado();
        E.nivel = +i.value;
        if (!E.capas.musculos.on) E.capas.musculos.on = true;
        refrescar();
        sincronizar();
      },
    });
    UI.nivel = i;
    R.push(h('div', { class: 'nivel' }, h('label', { for: 'nivel' }, 'Quitar los de fuera'), i, h('p', { id: 'nivel-t' })));
  }
  for (const s of c.sis) {
    const G = gruposDe(x => x === s);
    if (c.sis.length > 1) {
      const int = interruptor(SISTEMAS[s], false, () => ponSis(s, !(E.capas[c.id].on && E.sis[s])), { class: 'int chico' });
      UI.sis[s] = int;
      R.push(h('div', { class: 'fila sis' }, h('span', { class: 'rotulo-sis' }, SISTEMAS[s]), int));
    }
    for (const g of G) {
      const sub = h('ul', { class: 'hojas', id: 'g-' + g, hidden: true }),
        abre = h(
          'button',
          {
            class: 'abre',
            'aria-expanded': 'false',
            'aria-controls': sub.id,
            onclick: () => despliega(abre, sub, () => contenidoGrupo(g)),
          },
          icono('abre'),
          h('span', {}, T.grupos[g][1]),
        );
      const int = interruptor(T.grupos[g][1], false, () => ponGrupo(g, !visibleGrupo(g)), { class: 'int chico' });
      UI.grupos[g] = { int, abre, sub };
      R.push(h('div', { class: 'fila grupo' }, abre, int), sub);
    }
  }
  return R;
}
function contenidoGrupo(g) {
  const gis = T.porGrupo[g],
    R = [
      h(
        'li',
        { class: 'texto-grupo' },
        h('p', {}, T.textos[T.grupos[g][2]]),
        h('button', { class: 'enlace', onclick: () => verSolo({ grupo: g }) }, 'Ver solo este grupo'),
      ),
    ],
    vistos = new Set();
  const fila = (n, gis, ir, nota) => {
    const k = gis.flatMap(gi => (T.P[gi].par ? [gi * 2, gi * 2 + 1] : [gi * 2])),
      ojo = h('button', {
        class: 'ojo',
        'aria-label': 'Ocultar o mostrar: ' + n,
        onclick: () => {
          if (k.every(x => E.ocultas.has(x))) reponer(k);
          else ocultar(k, n, nota);
        },
      });
    UI.ojos.push({ ojo, k });
    return h('li', { class: 'hoja' }, h('button', { class: 'nombre', onclick: ir }, n, nota && h('small', {}, nota)), ojo);
  };
  for (const gi of gis) {
    const d = T.deMusculo.get(gi);
    if (d) {
      if (vistos.has(d.m.id)) continue;
      vistos.add(d.m.id);
      R.push(fila(d.m.n, d.m.gis, () => irA({ musculo: d.m.id })));
      continue;
    }
    const p = T.P[gi],
      doble = gis.some(x => x !== gi && T.P[x].n === p.n);
    R.push(fila(p.n, [gi], () => irA({ pieza: gi, izq: p.lado === 2 }), doble ? (p.lado === 2 ? 'izquierda' : 'derecha') : ''));
  }
  return R;
}
function sincronizar() {
  for (const c of CAPAS) {
    const e = E.capas[c.id],
      u = c.ui;
    if (!u) continue;
    u.int.setAttribute('aria-checked', String(e.on));
    u.rx.setAttribute('aria-pressed', String(e.on && e.velo));
    u.abre.classList.toggle('esperando', e.on && archivos(c).some(f => !L[f]));
  }
  for (const s in UI.sis) UI.sis[s].setAttribute('aria-checked', String(E.capas[capaDe[s].id].on && E.sis[s]));
  for (const g in UI.grupos) UI.grupos[g].int.setAttribute('aria-checked', String(visibleGrupo(+g)));
  for (const { ojo, k } of UI.ojos) {
    const no = k.every(x => E.ocultas.has(x));
    if (ojo.dataset.no !== String(no)) {
      ojo.dataset.no = no;
      ojo.replaceChildren(icono(no ? 'ojono' : 'ojo'));
      ojo.setAttribute('aria-pressed', String(!no));
    }
  }
  if (UI.nivel) {
    UI.nivel.value = E.nivel;
    UI.nivel.style.setProperty('--f', E.nivel * 25 + '%');
    $('nivel-t').textContent = [
      'Se ven todos los músculos',
      'Sin la primera capa',
      'Sin las dos primeras capas',
      'Solo los profundos',
      'Solo los más profundos',
    ][E.nivel];
  }
  $('b-nombres').setAttribute('aria-pressed', String(E.nombres));
  $('b-media').setAttribute('aria-pressed', String(E.media));
  pintarPildora();
}
const archivos = c => c.f,
  traer = c => Promise.all(c.f.map(f => cargar(f, true)));
/** deja a la vista solo un grupo o un sistema entero y, si no se dice otra cosa, vuela hasta él cuando está bajado */
function verSolo({ grupo: g, sistema: s }, volar = true) {
  const deGrupo = g !== undefined,
    baja = traer(capaDe[deGrupo ? T.grupos[g][0] : s]),
    pon = () => {
      const k = (deGrupo ? T.porGrupo[g] : gruposDe(x => x === s).flatMap(x => T.porGrupo[x]))
        .flatMap(gi => (T.P[gi].par && !(deGrupo && E.media) ? [gi * 2, gi * 2 + 1] : [gi * 2]))
        .filter(x => !E.ocultas.has(x));
      if (deGrupo) aislar(k, T.grupos[g][1], compartir.idGrupo(g));
      else aislar(k, SISTEMAS[s], compartir.idSistema(s));
      return k;
    };
  dejarAislado();
  cerrarEscena(true);
  soltar();
  if (!volar) {
    pon();
    return null;
  }
  return baja.then(() => {
    const k = pon(),
      e = esferaDe(k),
      a = deGrupo ? mejorAngulo(k, e) : {};
    camara.esfera(e, a.az, a.el);
  });
}

// ───────────────────────── panel: movimientos, dolor y buscador
function pintarMovs() {
  $('p-movs').replaceChildren(
    h(
      'ul',
      { class: 'arbol' },
      MV.REGIONES.map(([id, n]) => {
        const V = MV.MOVIMIENTOS.filter(v => v.r === id),
          sub = h(
            'ul',
            { class: 'hojas', id: 'r-' + id, hidden: true },
            V.map(v =>
              h(
                'li',
                {},
                h(
                  'button',
                  { class: 'mov', 'data-mov': v.id, onclick: () => abrirMovimiento(v.id) },
                  icono('play'),
                  h('span', {}, v.n),
                ),
              ),
            ),
          ),
          si = id === E.region;
        sub.hidden = !si;
        const abre = h(
          'button',
          { class: 'abre', 'aria-expanded': String(si), 'aria-controls': sub.id, onclick: () => despliega(abre, sub, () => []) },
          icono('abre'),
          h('span', {}, n),
          h('small', {}, V.length),
        );
        return h('li', { 'data-region': id }, h('div', { class: 'fila' }, abre), sub);
      }),
    ),
  );
}
/** apartados que se despliegan: [[nombre, botones]]; los vacíos no salen. id: principio del identificador de cada uno */
const arbol = (grupos, id) =>
  h(
    'ul',
    { class: 'arbol' },
    grupos.map(([n, B], i) => {
      if (!B.length) return null;
      const sub = h(
          'ul',
          { class: 'hojas', id: id + i, hidden: true },
          B.map(b => h('li', {}, b)),
        ),
        abre = h(
          'button',
          { class: 'abre', 'aria-expanded': 'false', 'aria-controls': sub.id, onclick: () => despliega(abre, sub, () => []) },
          icono('abre'),
          h('span', {}, n),
          h('small', {}, B.length),
        );
      return h('li', {}, h('div', { class: 'fila' }, abre), sub);
    }),
  );
function pintarDolores() {
  $('p-dolor').replaceChildren(
    h('p', { class: 'nota' }, 'Elige un músculo y verás a qué zonas suele mandar el dolor cada uno de sus puntos gatillo.'),
    h('button', { class: 'secundario senala', onclick: () => irA({ duele: '' }) }, icono('dolor'), 'Buscar por dónde duele'),
    arbol(
      T.regiones.map((n, r) => [
        n,
        T.musculos
          .filter(m => m.r === r && PUNTOS[m.id])
          .map(m =>
            h(
              'button',
              { class: 'mov', 'data-gatillo': m.id, onclick: () => irA({ gatillo: m.id }) },
              icono('dolor'),
              h('span', {}, m.n),
              h('small', { class: 'cuantos' }, cuantos(m.id)),
            ),
          ),
      ]),
      'd-',
    ),
  );
}
const cuantos = id => PUNTOS[id].length + (PUNTOS[id].length > 1 ? ' puntos' : ' punto');
function pintarLaminas() {
  $('p-lams').replaceChildren(
    h('p', { class: 'nota' }, 'Vistas ya preparadas, en el orden de las secciones del atlas de Netter. Los dibujos son propios.'),
    h(
      'ul',
      { class: 'arbol' },
      SECCIONES.map((s, i) => {
        const sub = h('div', { id: 's-' + s.id, hidden: i > 0 }, miniaturas(s.laminas)),
          abre = h(
            'button',
            {
              class: 'abre',
              'aria-expanded': String(!i),
              'aria-controls': sub.id,
              onclick: () => despliega(abre, sub, () => []),
            },
            icono('abre'),
            h('span', {}, s.n),
            h('small', {}, s.laminas.length),
          );
        return h('li', {}, h('div', { class: 'fila' }, abre), sub);
      }),
    ),
  );
}
/** láminas en pequeño, para abrirlas; nueva: se abre sin guardar la ficha de la que se viene */
const miniaturas = (LL, nueva = true) =>
  h(
    'ul',
    { class: 'laminas' },
    LL.map(l =>
      h(
        'li',
        {},
        h(
          'button',
          {
            'data-lam': l.id,
            onclick: () => {
              if (nueva && hojas()) ponHoja('medio');
              abrirLamina(l.id, { pasar: nueva && !!lamina() && !E.sel && !enEscena() });
            },
          },
          h('img', { src: `laminas/${l.id}.webp`, alt: '', loading: 'lazy', width: 240, height: 288 }),
          l.n,
        ),
      ),
    ),
  );
/** señala en las listas del panel lo que está abierto y despliega su apartado */
function pintarSalientes() {
  for (const [p, dato, id] of [
    ['lams', 'lam', lamina()?.id],
    ['movs', 'mov', !E.escena && E.mov?.v.id], // en un examen, la lista no puede dar la respuesta
    ['dolor', 'gatillo', E.dolor?.gatillo],
    ['nervios', 'caso', clinica?.abierto],
    ['explora', 'caso', clinica?.abierto],
    ['lesiones', 'caso', clinica?.abierto],
  ])
    for (const b of $('p-' + p).querySelectorAll(`[data-${dato}]`)) {
      const si = id === b.dataset[dato];
      if (si) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
      const u = si && b.closest('.arbol > li').lastElementChild;
      if (u && u.hidden) u.previousElementSibling.firstChild.click();
    }
}
const PESTANAS = ['capas', 'lams', 'movs', 'clinica'],
  PARTES = [
    ['dolor', 'Dolor'],
    ['nervios', 'Nervios'],
    ['explora', 'Exploración'],
    ['lesiones', 'Lesiones'],
  ];
/** abre una pestaña del panel y, en la de clínica, una de sus partes */
function pestana(p, parte = E.parte) {
  E.pestana = p;
  E.parte = parte;
  for (const [x] of PARTES) {
    $('p-' + x).hidden = x !== parte;
    $('k-' + x).setAttribute('aria-pressed', String(x === parte));
  }
  const q = $('busqueda').value.trim().length > 1;
  for (const x of PESTANAS) {
    $('t-' + x).setAttribute('aria-selected', String(p === x));
    $('p-' + x).hidden = q || p !== x;
  }
  $('p-busca').hidden = !q;
}
function buscar() {
  const q = $('busqueda').value;
  pestana(E.pestana);
  if (q.trim().length < 2) return;
  const R = T.buscar(q);
  $('p-busca').replaceChildren(
    R.length
      ? h(
          'ul',
          { class: 'hojas suelta' },
          R.map(e =>
            h(
              'li',
              {},
              h(
                'button',
                {
                  class: 'hallado',
                  onclick: () => {
                    document.activeElement?.blur();
                    if (hojas()) ponHoja('medio');
                    irA(e.dato);
                  },
                },
                e.dato.movimiento
                  ? icono('play')
                  : e.dato.lamina
                    ? icono('lamina')
                    : e.dato.gatillo || e.dato.duele !== undefined
                      ? icono('dolor')
                      : e.dato.caso
                        ? icono(clinica.icono(e.dato.caso))
                        : null,
                h('span', {}, e.n, h('small', {}, e.sub)),
              ),
            ),
          ),
        )
      : h('p', { class: 'nota' }, `Nada con «${q.trim()}». Prueba con otra palabra, por ejemplo «rodilla» o «femoral».`),
  );
}
/** abre lo que haya elegido el usuario en una lista, un enlace o el buscador */
function irA(d) {
  if (d.examen) return aula.seguir();
  if (d.caso) return clinica.abrir(d);
  if (d.movimiento) return abrirMovimiento(d.movimiento, { lado: d.lado });
  if (d.lamina) return abrirLamina(d.lamina);
  if (d.gatillo || d.duele !== undefined) return abrirDolor(d);
  if (d.grupo !== undefined || d.sistema) {
    limpiarBusqueda();
    pestana('capas');
    const c = capaDe[d.sistema || T.grupos[d.grupo][0]];
    if (c.ui.sub.hidden) c.ui.abre.click();
    if (d.sistema) UI.sis[d.sistema]?.scrollIntoView({ block: 'center' });
    else {
      const u = UI.grupos[d.grupo];
      if (u.sub.hidden) u.abre.click();
      u.abre.scrollIntoView({ block: 'start' });
    }
    verSolo(d);
    return;
  }
  elegir(d);
  if (d.accidente !== undefined) {
    const f = T.capas[T.P[d.pieza].k].f;
    cargar(f, true).then(() => marcarAccidente(d.accidente));
  }
  subirHoja();
}
function limpiarBusqueda() {
  $('busqueda').value = '';
  pestana(E.pestana);
}

// ───────────────────────── ficha
const seccion = (t, ...x) => h('section', {}, h('h3', {}, t), ...x),
  siHay = (x, t) => x && seccion(t, x);
const enlaces = (gis, izq) =>
  h(
    'div',
    { class: 'fichas' },
    gis.map(gi => h('button', { onclick: () => irA({ pieza: gi, izq: izq && T.clave(gi, true) !== null }) }, T.P[gi].n)),
  );
const musculos = (idx, izq) =>
  h(
    'div',
    { class: 'fichas' },
    idx.map(i => h('button', { onclick: () => irA({ musculo: T.musculos[i].id, izq }) }, T.musculos[i].n)),
  );
function cabecera(ruta, nombre, latin, ingles, debajo) {
  const v = E.pila.at(-1),
    vuelta = v && volverA(v);
  return h(
    'header',
    {},
    h(
      'div',
      { class: v ? 'mando con-vuelta' : 'mando' },
      v && h('button', { class: 'redondo', 'aria-label': vuelta, title: vuelta, onclick: atras }, icono('atras')),
      h('p', { class: 'ruta' }, ruta.filter(Boolean).join(' · ')),
      h(
        'button',
        { class: 'redondo comparte', 'aria-label': 'Compartir lo que ves', title: 'Compartir', onclick: compartirEsto },
        icono('compartir'),
      ),
      h('button', { class: 'redondo', 'aria-label': 'Cerrar la ficha', onclick: cerrarFicha }, icono('cerrar')),
    ),
    h('h2', {}, nombre),
    latin && h('p', { class: 'latin', lang: 'la' }, latin),
    ingles && h('p', { class: 'ingles' }, 'En inglés: ', h('span', { lang: 'en' }, ingles)),
    debajo && h('p', { class: 'ingles' }, debajo),
  );
}
const herramienta = (n, ic, al, on) =>
  h('button', { onclick: al, ...(on === undefined ? {} : { 'aria-pressed': String(!!on) }) }, icono(ic), n);
function herramientas(s) {
  const g = T.P[s.claves[0] >> 1].q[3],
    puesta = E.aislado?.claves.has(s.claves[0]) || visibleGrupo(g);
  return h(
    'div',
    { class: 'herramientas' },
    s.claves.every(x => E.ocultas.has(x))
      ? herramienta('Reponer', 'deshacer', () => {
          reponer(s.claves);
          pintarFicha();
        })
      : !puesta // su capa o su grupo están apagados
        ? herramienta('Poner', 'ojo', () => {
            ponGrupo(g, true);
            if (E.sel) return pintarFicha();
            // vuelve al cuerpo, pero de cerca: que se vea cómo queda en su sitio
            const [x, y, z, r] = esferaDe(s.claves),
              a = mejorAngulo(s.claves, [x, y, z, r]);
            camara.esfera([x, y, z, Math.max(r * 1.3, 11)], a.az, a.el);
          })
        : herramienta('Quitar', 'bisturi', () => {
            const { k, n, lado } = queCorta(s.claves[0] >> 1, s.izq);
            soltar();
            ocultar(k, n, lado);
          }),
    herramienta('Centrar', 'centrar', () => enfocar()),
    E.foco === 'cuerpo' &&
      herramienta(
        'Rayos X',
        'velo',
        () => {
          E.contexto = E.contexto ? 0 : 2;
          refrescar();
          pintarFicha();
        },
        E.contexto,
      ),
  );
}
function pintarFicha() {
  const f = $('ficha'),
    s = E.sel,
    va = conFicha(),
    de = E.escena
      ? E.escena.donde()
      : E.dolor
        ? hashDolor(E.dolor)
        : String(s ? s.musculo || s.pieza : E.mov?.v.id || 'lamina-' + lamina()?.id),
    arriba = f.dataset.de === de ? f.querySelector('.cuerpo')?.scrollTop : 0;
  f.hidden = !va;
  app.classList.toggle('con-ficha', va);
  if (va) {
    f.dataset.de = de;
    const [cab, ...resto] = E.escena
        ? E.escena.ficha()
        : E.mov
          ? fichaMovimiento()
          : E.dolor
            ? fichaDolor(E.dolor)
            : !s
              ? fichaLamina(lamina())
              : s.musculo
                ? fichaMusculo(s)
                : fichaPieza(s),
      pie = resto.at(-1)?.matches?.('.pie') ? [resto.pop()] : [],
      c = h('div', { class: 'cuerpo' }, resto);
    f.replaceChildren(asa(), cab, c, ...pie);
    c.scrollTop = arriba || 0;
  }
  acomodar();
}
/** láminas en las que sale lo elegido y parte del libro en la que se estudia */
function referencias(s) {
  const gis = s.claves.map(k => k >> 1),
    LL = sinNariz(gis[0]) ? [] : laminasCon(gis, T.P),
    sec = seccionDe(T.P[gis[0]]);
  return [LL.length > 0 && seccion(LL.length > 1 ? 'En las láminas' : 'En la lámina', miniaturas(LL, false)), enElLibro(sec)];
}
const enElLibro = sec =>
  h(
    'p',
    { class: 'nota libro' },
    `En el atlas de Netter (8.ª ed.): sección ${sec.netter}, ${sec.libro || sec.n.toLowerCase()}. `,
    h('button', { class: 'enlace', onclick: () => abrirCreditos('cr-libros') }, 'Bibliografía'),
  );
function fichaLamina(l) {
  const i = LAMINAS.indexOf(l),
    cosas = new Map();
  for (const k of E.aislado.ver) {
    const gi = k >> 1,
      m = T.deMusculo.get(gi)?.m,
      n = m ? m.n : T.P[gi].n;
    if (!cosas.has(n))
      cosas.set(n, {
        n,
        t: turno(l, gi),
        r: T.P[gi].bs[3],
        d: { ...(m ? { musculo: m.id } : { pieza: gi }), izq: T.izq(gi, k & 1) },
      });
  }
  const boton = c => h('button', { onclick: () => irA(c.d) }, c.n),
    todas = [...cosas.values()].sort((a, b) => a.t - b.t || b.r - a.r), // lo principal y luego de mayor a menor
    unas = todas.splice(0, todas.length > 30 ? 20 : 30),
    paso = (d, t, ic) => {
      const o = LAMINAS[(i + d + LAMINAS.length) % LAMINAS.length];
      return h(
        'button',
        { class: ic, onclick: () => abrirLamina(o.id, { pasar: true }) },
        icono(ic === 'antes' ? 'atras' : 'abre'),
        h('span', {}, h('small', {}, t), o.n),
      );
    };
  return [
    cabecera(['Lámina', l.s.n], l.n),
    h('section', {}, h('p', { class: 'grande' }, l.d)),
    h('nav', { class: 'paso', 'aria-label': 'Otras láminas' }, paso(-1, 'Anterior', 'antes'), paso(1, 'Siguiente', 'despues')),
    aula.admite(l) &&
      h('button', { class: 'secundario examinar', onclick: () => aula.deLamina(l.id) }, 'Examinarme de esta lámina'),
    seccion('Qué se ve', h('div', { class: 'fichas' }, unas.map(boton))),
    todas.length > 0 &&
      h('details', {}, h('summary', {}, `Y ${todas.length} más`), h('div', { class: 'fichas' }, todas.map(boton))),
    enElLibro(l.s),
    h('div', { class: 'herramientas' }, herramienta('Centrar', 'centrar', encuadrarLamina)),
  ];
}
function fichaMusculo(s) {
  const m = T.M[s.musculo],
    movs = T.movs[m.id] || [],
    orden = ['ag', 'si', 'an'].flatMap(p => movs.filter(x => x.papel === p)),
    lado = m.gis.some(gi => T.P[gi].lado) ? (s.izq ? 'lado izquierdo' : 'lado derecho') : '';
  const boton = x =>
    h(
      'button',
      { class: 'mov', onclick: () => abrirMovimiento(x.v.id, { lado: s.izq && x.v.lado ? 'izq' : undefined, resalta: null }) },
      icono('play'),
      h(
        'span',
        {},
        x.v.n,
        h(
          'small',
          {},
          h('i', { class: 'punto', 'data-tono': x.papel }),
          PAPELES[x.papel][2] +
            (x.partes.length && x.partes.length < m.p.length
              ? ': ' + x.partes.map(k => m.p.find(q => q[0] === k)?.[1].toLowerCase()).join(', ')
              : ''),
        ),
      ),
    );
  const actua = orden.filter(x => x.papel !== 'an'),
    frena = orden.filter(x => x.papel === 'an');
  return [
    cabecera(['Músculos', T.regiones[m.r], lado], m.n, m.la, m.gis.length === 1 ? T.P[m.gis[0]].en : ''),
    seccion('Qué hace', h('p', { class: 'grande' }, m.a)),
    actua.length
      ? seccion('Míralo en movimiento', h('div', { class: 'lista-mov' }, actua.map(boton)))
      : seccion(
          'Míralo en acción',
          h(
            'button',
            {
              class: 'principal',
              'aria-pressed': String(!!E.contrae),
              onclick: () => {
                contraer();
                pintarFicha();
              },
            },
            icono(E.contrae ? 'pausa' : 'play'),
            E.contrae ? 'Parar la contracción' : 'Ver cómo se contrae',
          ),
        ),
    frena.length
      ? h('details', {}, h('summary', {}, 'Movimientos a los que se opone'), h('div', { class: 'lista-mov' }, frena.map(boton)))
      : null,
    m.p.length > 1 &&
      seccion(
        'Partes',
        h(
          'div',
          { class: 'partes' },
          m.p.map((x, j) =>
            h(
              'button',
              {
                'aria-pressed': String(s.parte === j),
                onclick: () => {
                  s.parte = s.parte === j ? null : j;
                  refrescar();
                  pintarFicha();
                },
              },
              h('i', { class: 'punto', style: `background:${['#d93324', '#f28033', '#b82147', '#e65c5c'][j % 4]}` }),
              x[1],
            ),
          ),
        ),
      ),
    seccion(
      'Dónde se sujeta',
      h(
        'dl',
        {},
        h('dt', {}, h('i', { class: 'cuadro origen' }), 'Origen'),
        h('dd', {}, m.o, m.h[0].length ? enlaces(m.h[0], s.izq) : null),
        h('dt', {}, h('i', { class: 'cuadro insercion' }), 'Inserción'),
        h('dd', {}, m.i, m.h[1].length ? enlaces(m.h[1], s.izq) : null),
      ),
      m.x.flat().length
        ? h(
            'button',
            {
              class: 'secundario',
              'aria-pressed': String(E.zonas),
              onclick: () =>
                cargar('inserciones', true).then(() => {
                  E.zonas = !E.zonas;
                  E.foco = 'junto';
                  refrescar();
                  if (E.zonas) enfocarZonas();
                  pintarFicha();
                  pintarModo();
                }),
            },
            E.zonas ? 'Volver al músculo' : 'Señalar las zonas en los huesos',
          )
        : null,
    ),
    PUNTOS[m.id] &&
      seccion(
        'Dolor referido',
        h('p', {}, `Adónde suele mandar el dolor ${PUNTOS[m.id].length > 1 ? 'cada punto gatillo' : 'su punto gatillo'}:`),
        h(
          'div',
          { class: 'lista-mov' },
          PUNTOS[m.id].map((q, j) => botonGatillo({ musculo: m.id, j }, s.izq, q.n, enFrase(q))),
        ),
      ),
    m.v !== '—' &&
      seccion(
        'Nervio que lo mueve',
        m.nv.length === 1 && T.P[m.nv[0]].n === m.v ? null : h('p', {}, m.v),
        m.nv.length ? enlaces(m.nv, s.izq) : null,
      ),
    siHay(clinica.deMusculo(m.id, s.izq), 'Lesiones que lo dejan sin fuerza'),
    siHay(clinica.exploraMusculo(m.id, s.izq), 'Cómo se explora'),
    siHay(clinica.lesionaMusculo(m.id, s.izq), 'Lesiones frecuentes'),
    ...referencias(s),
    herramientas(s),
  ];
}
function enfocarZonas() {
  const k = T.claves(T.M[E.sel.musculo].x.flat(), E.sel.izq),
    e = esferaDe(k),
    a = mejorAngulo(k, e);
  camara.esfera(e, a.az, a.el);
}
function contraer() {
  E.contrae = E.contrae ? null : { t: 0 };
  if (!E.contrae) limpiarTintes();
  refrescar();
}
function fichaPieza(s) {
  const p = T.P[s.pieza],
    q = p.q,
    g = T.grupos[q[3]],
    c = capaDe[p.sys],
    propio = T.texto(p.gi),
    acc = T.accidentes.puntos[p.gi],
    hu = T.huesos[p.gi],
    ne = T.nervios[p.gi],
    lado = p.par || p.lado ? (T.izq(p.gi, s.claves[0] & 1) ? 'lado izquierdo' : 'lado derecho') : '',
    otros = T.porGrupo[q[3]].filter(gi => gi !== p.gi);
  return [
    cabecera([c.sis.length > 1 ? SISTEMAS[p.sys] : c.n, g[1] !== SISTEMAS[p.sys] ? g[1] : '', lado], p.n, q[1], q[2]),
    h('section', {}, h('p', { class: 'grande' }, propio || T.textos[g[2]])),
    ne &&
      seccion(
        'Músculos que mueve',
        musculos(ne, s.izq),
        h(
          'button',
          {
            class: 'secundario',
            onclick: () => ponFoco('junto'),
          },
          'Verlos junto al nervio',
        ),
      ),
    siHay(p.sys === 'nervios' && clinica.dePieza(q[2], s.izq), 'Si se lesiona'),
    acc &&
      seccion(
        `Partes (${acc.length})`,
        h(
          'div',
          { class: 'partes' },
          acc
            .map((a, j) => [a, j])
            .sort((a, b) => b[0][2] - a[0][2])
            .map(([[k], j]) =>
              h(
                'button',
                { 'data-acc': j, 'aria-pressed': 'false', title: T.accidentes.nombres[k][1], onclick: () => marcarAccidente(j) },
                h('i', { class: 'punto' }),
                T.accidentes.nombres[k][0],
              ),
            ),
        ),
      ),
    hu?.[0].length && seccion('Músculos que nacen aquí', musculos(hu[0], s.izq)),
    hu?.[1].length && seccion('Músculos que se insertan aquí', musculos(hu[1], s.izq)),
    siHay(clinica.exploraPieza(q[2], s.izq), 'Cómo se explora'),
    siHay(clinica.lesionaPieza(q[2], s.izq), 'Lesiones frecuentes'),
    otros.length > 0 &&
      h('details', {}, h('summary', {}, `Más en ${g[1].toLowerCase()} (${otros.length})`), enlaces(otros, s.izq)),
    ...referencias(s),
    herramientas(s),
  ];
}
const minuscula = t => t[0].toLowerCase() + t.slice(1);
/** las zonas principales de un punto, seguidas: «sien, detrás de la oreja» */
const enFrase = q => {
  const t = q.principal.map(nombreZona).map(n => minuscula(n.split(/, | \(/)[0]));
  return t.join(', ')[0].toUpperCase() + t.join(', ').slice(1);
};
const botonGatillo = ({ musculo, j }, izq, texto, sub) =>
  h(
    'button',
    { class: 'mov', onclick: () => irA({ gatillo: musculo, j, izq }) },
    icono('dolor'),
    h('span', {}, texto, h('small', {}, sub)),
  );
const ladoDolor = s =>
  h(
    'div',
    { class: 'segmentos', role: 'group', 'aria-label': 'Lado del cuerpo' },
    [
      [false, 'Derecho'],
      [true, 'Izquierdo'],
    ].map(([izq, n]) => h('button', { 'aria-pressed': String(s.izq === izq), onclick: () => irA({ ...actual(), izq }) }, n)),
  );
const notaDolor = zonas => [
  zonas.some(z => PECHO.has(z)) &&
    h(
      'p',
      { class: 'aviso-pecho' },
      'Un dolor en el pecho que aparece de golpe, oprime o va al brazo, al cuello o a la mandíbula puede ser del corazón. No lo achaques a un músculo: llama a emergencias.',
    ),
  h(
    'p',
    { class: 'nota libro' },
    'Son los patrones clásicos de Travell y Simons. Cambian de una persona a otra y no bastan para un diagnóstico. ',
    h('button', { class: 'enlace', onclick: () => abrirCreditos('cr-libros') }, 'Bibliografía'),
  ),
];
function fichaDolor(s) {
  const lado = s.izq ? 'lado izquierdo' : 'lado derecho',
    zonas = L =>
      h(
        'div',
        { class: 'fichas' },
        L.map(z => h('button', { onclick: () => irA({ duele: z, izq: s.izq }) }, nombreZona(z))),
      );
  if (s.gatillo) {
    const m = T.M[s.gatillo],
      LL = PUNTOS[s.gatillo],
      q = LL[s.j];
    return [
      cabecera(['Dolor referido', T.regiones[m.r], lado], m.n),
      h(
        'section',
        {},
        LL.length > 1 &&
          h(
            'div',
            { class: 'gatillos', role: 'group', 'aria-label': 'Puntos gatillo' },
            LL.map((x, j) =>
              h(
                'button',
                {
                  'aria-pressed': String(j === s.j),
                  'aria-label': `${j + 1}: ${x.n}`,
                  title: x.n,
                  onclick: () => irA({ gatillo: s.gatillo, j, izq: s.izq }),
                },
                j + 1,
              ),
            ),
          ),
        h('p', { class: 'grande' }, (LL.length > 1 ? `Punto ${s.j + 1}: ` : 'Punto gatillo: ') + minuscula(q.n)),
      ),
      h('section', {}, h('h3', {}, h('i', { class: 'mancha' }), 'Duele sobre todo en'), zonas(q.principal)),
      q.posible.length > 0 &&
        h('section', {}, h('h3', {}, h('i', { class: 'mancha a-puntos' }), 'A veces llega a'), zonas(q.posible)),
      h(
        'section',
        {},
        ladoDolor(s),
        h(
          'button',
          { class: 'secundario', onclick: () => irA({ musculo: s.gatillo, izq: s.izq }) },
          'Abrir la ficha del músculo',
        ),
      ),
      ...notaDolor([...q.principal, ...q.posible]),
      h('div', { class: 'herramientas' }, herramienta('Centrar', 'centrar', centrarDolor)),
    ];
  }
  if (!s.duele)
    return [
      cabecera(['Dolor referido'], '¿Dónde duele?'),
      h(
        'section',
        {},
        h('p', { class: 'grande' }, 'Toca la zona en el cuerpo, o elígela aquí, y verás de qué músculos puede venir.'),
      ),
      h(
        'section',
        { class: 'regiones' },
        CUERPO.map(([r, n]) => h('details', {}, h('summary', {}, n), zonas(Object.keys(ZONAS).filter(z => ZONAS[z].r === r)))),
      ),
    ];
  const O = origenes(s.duele),
    lista = (t, clase, L) =>
      L.length > 0 &&
      h(
        'section',
        {},
        h('h3', {}, h('i', { class: 'mancha' + clase }), t),
        h(
          'div',
          { class: 'lista-mov' },
          L.map(o => botonGatillo(o, s.izq, T.M[o.musculo].n, PUNTOS[o.musculo][o.j].n)),
        ),
      ),
    central = ZONAS[s.duele].t.every(t => t.some((x, i) => i % 3 === 1 && x >= 0)); // cruza la línea media: no tiene lados
  return [
    cabecera(['Dónde duele', CUERPO.find(c => c[0] === ZONAS[s.duele].r)[1], central ? '' : lado], nombreZona(s.duele)),
    h('section', {}, h('p', { class: 'grande' }, 'Puntos gatillo que mandan dolor aquí.')),
    lista(
      'Sobre todo',
      '',
      O.filter(o => o.principal),
    ),
    lista(
      'A veces',
      ' a-puntos',
      O.filter(o => !o.principal),
    ),
    h('section', {}, ladoDolor(s), h('button', { class: 'secundario', onclick: () => irA({ duele: '' }) }, 'Elegir otra zona')),
    ...notaDolor([s.duele]),
    h('div', { class: 'herramientas' }, herramienta('Centrar', 'centrar', centrarDolor)),
  ];
}
function fichaMovimiento() {
  const m = E.mov,
    v = m.v,
    reg = MV.REGIONES.find(r => r[0] === v.r)[1],
    ambos = MV.admiteAmbos(v),
    datos = [
      ['Recorrido', `de ${valor(v, v.de)} a ${valor(v, v.a)}`],
      v.plano !== '—' && ['Plano', v.plano],
      v.eje !== '—' && ['Eje', v.eje],
    ].filter(Boolean);
  const lado =
    v.lado &&
    h(
      'div',
      { class: 'segmentos', role: 'group', 'aria-label': 'Lado que se mueve' },
      [['der', 'Derecho'], ['izq', 'Izquierdo'], ...(ambos ? [['ambos', 'Ambos']] : [])].map(([k, n]) =>
        h(
          'button',
          { 'aria-pressed': String(m.lado === k), onclick: () => abrirMovimiento(v.id, { lado: k, resalta: m.resalta }) },
          n,
        ),
      ),
    );
  return [
    cabecera(['Movimiento', reg], v.n),
    h(
      'section',
      {},
      h('p', { class: 'grande' }, v.d),
      v.ej && h('p', { class: 'nota' }, 'Ejemplo: ' + v.ej[0].toLowerCase() + v.ej.slice(1)),
      lado,
    ),
    h('div', { id: 'roles' }, roles()),
    h(
      'section',
      {},
      h(
        'label',
        { class: 'casilla' },
        h('input', {
          type: 'checkbox',
          id: 'c-resto',
          ...(m.resto ? { checked: true } : {}),
          onchange: e => {
            m.resto = e.target.checked;
            pintarPapeles();
          },
        }),
        'Ver también los demás músculos',
      ),
    ),
    h(
      'dl',
      { class: 'datos' },
      datos.flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]),
    ),
  ];
}
function roles() {
  const m = E.mov;
  return ['ag', 'si', 'an'].map(k => {
    const R = [...new Map(m.lista.filter(r => r.papel === k).map(r => [r.id + '.' + (r.parte || ''), r])).values()];
    if (!R.length) return null;
    return h(
      'section',
      { class: 'rol' },
      h('h3', {}, h('i', { class: 'punto', 'data-tono': k }), PAPELES[k][0], h('small', {}, PAPELES[k][1])),
      h(
        'ul',
        {},
        R.map(r => {
          const mu = T.M[r.id],
            si = m.resalta === r.id;
          return h(
            'li',
            {},
            h(
              'button',
              { class: 'musculo', 'aria-pressed': String(si), onclick: () => resaltar(r.id) },
              h('span', {}, mu.n, r.parte && h('small', {}, mu.p.find(x => x[0] === r.parte)?.[1])),
            ),
            si &&
              h(
                'div',
                { class: 'detalle' },
                h('p', {}, mu.a),
                h(
                  'button',
                  {
                    class: 'enlace',
                    onclick: () => {
                      const izq = r.izq && !r.der;
                      irA({ musculo: r.id, izq });
                    },
                  },
                  'Abrir su ficha',
                ),
              ),
          );
        }),
      ),
    );
  });
}
function pintarRoles() {
  const c = $('roles');
  if (c) c.replaceChildren(...roles().filter(Boolean));
}

// ───────────────────────── barra, avisos y reproductor
function pintarPlayer() {
  const m = E.mov;
  if (!m) return;
  const b = $('b-play');
  b.replaceChildren(icono(m.play ? 'pausa' : 'play'));
  b.setAttribute('aria-label', m.play ? 'Pausar' : 'Reproducir');
  $('b-vel').textContent = String(E.vel).replace('.', ',') + '×';
  $('b-vel').setAttribute('aria-label', 'Velocidad: ' + $('b-vel').textContent);
}
/** mando sobre la figura: lo elegido solo, con lo que lo acompaña o en el cuerpo; en un mapa de dolor, las zonas o el punto */
function pintarModo() {
  const caja = $('modo'),
    s = E.sel,
    d = E.dolor,
    x = E.escena?.esc && E.escena.compania?.();
  caja.hidden = !s && !d?.gatillo && !x;
  if (x) caja.replaceChildren(...x.map(([n, si, al]) => h('button', { 'aria-pressed': String(si), onclick: al }, n)));
  else if (d?.gatillo)
    caja.replaceChildren(
      ...[
        [false, 'Adónde va el dolor'],
        [true, 'Dónde está el punto'],
      ].map(([cerca, n]) =>
        h(
          'button',
          {
            'aria-pressed': String(d.cerca === cerca),
            onclick: () => {
              if (d.cerca !== cerca) {
                d.cerca = cerca;
                d.onda = null;
                rotulos.ocultar();
                refrescar();
                pintarModo();
              }
              centrarDolor();
            },
          },
          n,
        ),
      ),
    );
  else if (s)
    caja.replaceChildren(
      ...[
        ['solo', 'Solo'],
        ['junto', compania(s).n],
        ['cuerpo', lamina() ? 'En la lámina' : 'En el cuerpo'],
      ].map(([k, n]) => h('button', { 'aria-pressed': String(E.foco === k), onclick: () => ponFoco(k) }, n)),
    );
  acomodar();
}
/** aviso fijo bajo la figura: lo que se ha quitado, o que solo se ve una parte */
function pintarPildora() {
  const e = $('estado'),
    viejo = e.querySelector('.pildora'),
    H = E.historia,
    n = H.length,
    solo = !lamina() && E.aislado,
    boton = (texto, al) => h('button', { onclick: al }, texto),
    todas = () => h('button', { class: 'todo', onclick: () => reponerTodo() }, 'Reponer todo'),
    otra = h('button', { onclick: deshacer }, icono('deshacer'), 'Deshacer');
  let p = null;
  if (E.sel || enEscena()) p = null;
  else if (solo)
    p = [h('p', {}, `Solo se ve: ${solo.nombre}${n ? `, menos ${n}` : ''}`), n > 0 && otra, boton('Mostrar todo', mostrarTodo)];
  else if (n === 1) p = [h('p', {}, 'Fuera: ' + H[0].n), otra];
  else if (n) {
    E.lista &&= n > 1;
    p = [
      h(
        'button',
        {
          class: 'cuales',
          'aria-expanded': String(!!E.lista),
          onclick: () => {
            E.lista = !E.lista;
            pintarPildora();
          },
        },
        h('span', {}, `Fuera: ${H.at(-1).n} y ${n - 1} más`),
        icono('abre'),
      ),
      otra,
      todas(),
      E.lista &&
        h(
          'div',
          { class: 'fichas' },
          [...H]
            .reverse()
            .map(q => h('button', { onclick: () => reponer(q.k) }, q.n, !E.media && q.lado && h('small', {}, q.lado))),
          todas(), // en el móvil, el botón de reponer todo va con la lista
        ),
    ];
  } else if (E.bisturi) p = [h('p', {}, 'Toca lo que quieras quitar')];
  const clave = JSON.stringify([p && [solo?.nombre, H.map(q => q.n + q.lado), E.media, !!E.lista, E.bisturi]]);
  if (e.dataset.clave === clave) return;
  e.dataset.clave = clave;
  // si el foco estaba en uno de sus botones, sigue ahí
  const foco = viejo ? [...viejo.querySelectorAll('button')].indexOf(document.activeElement) : -1;
  viejo?.remove();
  if (p) {
    p = h('div', { class: 'pildora' }, p);
    e.append(p);
    if (foco >= 0)
      [...p.querySelectorAll('button')]
        .slice(0, foco + 1)
        .at(-1)
        ?.focus();
  }
  if (!p !== !viejo) acomodar(); // la figura le hace sitio
}
let tAviso;
function decir(texto, accion, al) {
  const e = $('estado');
  e.querySelector('.aviso')?.remove();
  clearTimeout(tAviso);
  const a = h(
    'div',
    { class: 'aviso' },
    h('span', {}, texto),
    accion &&
      h(
        'button',
        {
          onclick: () => {
            a.remove();
            al();
          },
        },
        accion,
      ),
  );
  e.prepend(a);
  tAviso = setTimeout(() => a.remove(), accion ? 7000 : 2600);
}
const GIROS = [
  ['Frente', 0, 2],
  ['Espalda', 180, 2],
  ['Lado derecho', -90, 2],
  ['Lado izquierdo', 90, 2],
  ['Desde arriba', 0, 88],
  ['Desde abajo', 0, -88],
];
function cerrarVistas() {
  $('vistas').hidden = true;
  $('b-vistas').setAttribute('aria-expanded', 'false');
}

// ───────────────────────── disposición: panel lateral, hoja inferior en el móvil y zona libre para la figura
const hojas = () => app.clientWidth < 640,
  ALTOS = { bajo: () => 76, medio: () => Math.round(app.clientHeight * 0.44), alto: () => Math.round(app.clientHeight * 0.86) };
const margen = { l: 0, r: 0, t: 0, b: 0 };
/** alto con el que la ficha se ve entera en el móvil, sin pasar de una parte de la pantalla */
function altoJusto(parte) {
  const f = $('ficha'),
    c = f.querySelector('.cuerpo'),
    abajo = parseFloat(getComputedStyle(c).paddingBottom),
    dentro = c.lastElementChild
      ? c.lastElementChild.getBoundingClientRect().bottom - c.getBoundingClientRect().top + c.scrollTop
      : 0;
  let alto = c.offsetTop + dentro + abajo;
  for (let e = c.nextElementSibling; e; e = e.nextElementSibling) alto += e.offsetHeight;
  return Math.round(Math.min(alto + 1, app.clientHeight * parte));
}
function acomodar() {
  const m = hojas(),
    W = app.clientWidth,
    plegado = app.classList.contains('plegado'),
    ancho = W >= 1200,
    ficha = conFicha();
  const justa = app.dataset.hoja === 'medio' && E.escena?.justa,
    hoja = !m ? 0 : justa ? altoJusto(justa) : ALTOS[app.dataset.hoja]();
  if (!app.classList.contains('arrastrando')) app.style.setProperty('--hoja', hoja + 'px');
  app.classList.toggle('tapada', hoja > app.clientHeight * 0.7); // de la figura no queda sitio ni para la barra
  const p = m || (plegado && !(ficha && !ancho)) ? 0 : $('panel').offsetWidth || $('ficha').offsetWidth,
    r = ancho && ficha ? $('ficha').offsetWidth : 0;
  app.style.setProperty('--izq', p + 'px');
  app.style.setProperty('--der', r + 'px');
  const b = $('abajo').offsetHeight;
  Object.assign(margen, {
    l: p,
    r,
    t: $('barra').offsetTop + $('barra').offsetHeight + 4,
    b: hoja + (E.mov && !E.escena ? $('player').offsetHeight + 22 : Math.min(b, 110) + 14),
  });
  if (M) {
    M.sucio = true;
    pedirRotulos();
    if (camara.suelta) return;
    if (E.mov) camaraMovimiento();
    else if (E.dolor) camaraDolor();
    else if (E.escena?.esc) E.escena.camara();
  }
}
function ponHoja(k) {
  app.dataset.hoja = k;
  acomodar();
}
function subirHoja() {
  if (hojas() && app.dataset.hoja === 'bajo') ponHoja('medio');
}
function asa(b = h('button', { class: 'asa', 'aria-label': 'Cambiar la altura del panel' })) {
  let y0 = null,
    h0 = 0,
    movido = false;
  b.addEventListener('pointerdown', e => {
    y0 = e.clientY;
    h0 = $('panel').offsetHeight;
    if (conFicha()) h0 = $('ficha').offsetHeight;
    movido = false;
    b.setPointerCapture(e.pointerId);
  });
  b.addEventListener('pointermove', e => {
    if (y0 === null) return;
    const d = y0 - e.clientY;
    if (Math.abs(d) > 5) {
      movido = true;
      app.classList.add('arrastrando');
    }
    if (movido) app.style.setProperty('--hoja', lim(h0 + d, 60, app.clientHeight * 0.9) + 'px');
  });
  const fin = e => {
    if (y0 === null) return;
    const alto = h0 + y0 - e.clientY;
    y0 = null;
    app.classList.remove('arrastrando');
    if (movido) ponHoja(Object.keys(ALTOS).reduce((m, k) => (Math.abs(ALTOS[k]() - alto) < Math.abs(ALTOS[m]() - alto) ? k : m)));
  };
  b.addEventListener('pointerup', fin);
  b.addEventListener('pointercancel', fin);
  b.addEventListener('click', () => {
    if (movido) {
      movido = false;
      return;
    }
    ponHoja({ bajo: 'medio', medio: 'alto', alto: 'bajo' }[app.dataset.hoja]);
  });
  return b;
}

// ───────────────────────── bucle de dibujo
let t0 = 0,
  lentos = [],
  fina = 3,
  rapida = 3,
  parado = 0,
  ocupado = 0;
function bucle(t) {
  requestAnimationFrame(bucle);
  if (!M || M.gl.isContextLost()) return;
  const dt = Math.min(0.1, (t - t0) / 1000);
  const real = t - t0;
  t0 = t;
  let vivo = camara.paso(dt);
  for (const k of ['l', 'r', 't', 'b']) {
    const d = margen[k] - M.margen[k];
    if (Math.abs(d) > 0.4) {
      M.margen[k] += quieto.matches ? d : d * Math.min(1, dt * 9);
      vivo = true;
    } else if (d) {
      M.margen[k] = margen[k];
      vivo = true;
    }
  }
  if (vivo) {
    const a = rot.vista,
      b = camara.cam;
    if (
      !E.mov &&
      a &&
      (Math.abs(a.az - b.az) > 7 ||
        Math.abs(a.el - b.el) > 7 ||
        Math.abs(Math.log(a.dist / b.dist)) > 0.14 ||
        Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > a.dist * 0.05)
    ) {
      rotulos.ocultar();
      rot.sucio = true;
    } else if (E.mov) rot.sucio = true;
  }
  if (camara.casi()) rot.quieto += dt;
  else rot.quieto = 0;
  if (E.mov?.play && L.musculos) {
    avanzar(dt);
    vivo = true;
  }
  if (E.fundido) {
    const f = E.fundido;
    f.t += dt;
    M.velo = Math.max(0, 1 - f.t / 0.38) ** 1.4;
    if (f.t >= 0.38) acabarFundido();
    vivo = true;
  }
  if (E.sacando.length) {
    E.sacando = E.sacando.filter(q => {
      q.t += dt / SACAR;
      return sacar(q);
    });
    vivo = true;
  }
  if (E.escena?.esc && E.escena.paso?.(dt)) vivo = true;
  if (E.dolor?.onda && M.dolor && (E.dolor.onda.t || camara.casi())) {
    // cuando la cámara ya ha llegado, el dolor sale del punto
    const o = E.dolor.onda;
    o.t = Math.min(1, o.t + dt / 1.1);
    if (o.t === 1) E.dolor.onda = null;
    M.dolor.onda = [...o.p, o.t === 1 ? 1e4 : suave(o.t) * o.fin];
    vivo = true;
  }
  // a solas, una pieza deja de recibir la sombra de las que la rodean
  const solo =
      E.sel && E.foco !== 'cuerpo'
        ? E.foco === 'solo'
          ? 1
          : 0.6
        : E.escena?.esc && !E.mov
          ? (E.escena.esc.solo ?? 0.6)
          : E.aislado || (E.dolor && !E.dolor.cerca)
            ? 0.6
            : E.dolor
              ? 1
              : 0,
    falta = solo - M.solo;
  if (falta) {
    M.solo = quieto.matches || Math.abs(falta) < 0.02 ? solo : M.solo + falta * Math.min(1, dt * 7);
    vivo = true;
  }
  if (E.contrae && E.sel) {
    const c = E.contrae;
    c.t += dt;
    const a = 0.5 - 0.5 * Math.cos(c.t * 2.6);
    for (const { c: q, i, l } of refs(E.sel.claves)) {
      M.accion(q, i, l, a, 1);
      M.tinte(q, i, l, TONO.ag, 0.3 + 0.42 * a);
    }
    vivo = true;
  }
  if (vivo || M.sucio) {
    if (vivo) {
      parado = 0;
      if (M.calidad !== rapida) M.calidad = rapida;
      M.reposo = false;
      M.t += dt * E.vel;
    }
    M.cam = camara.cam;
    M.pintar();
    rotulos.colocar(E.mov?.play ? 0.22 : 1);
    if (vivo && !ocupado && real < 400) {
      lentos.push(real);
      if (lentos.length > 24) {
        const m = lentos.sort((a, b) => a - b)[12];
        lentos = [];
        if (m > 38 && rapida > 0) rapida--;
        else if (m < 14 && rapida < fina) rapida++;
      }
    }
  }
  if (!vivo) {
    parado += dt;
    if (!M.reposo && parado > 0.25) {
      M.calidad = fina;
      M.reposo = true;
      M.sucio = true;
    }
  }
  if (rot.sucio && rot.quieto > (E.mov ? 0.25 : 0.12) && L.huesos) {
    M.cam = camara.cam;
    M.matrices(M.cw, M.ch);
    rotular();
    M.sucio = true;
  }
}

// ───────────────────────── carga
let total = 0,
  recibido = 0,
  inicio = true,
  fondo = false;
const resto = { t: 0, n: 0 },
  cola = [],
  caidas = new Set(),
  MB = n => (n / 1048576).toFixed(1).replace('.', ',');
function sumar(n) {
  recibido += n;
  pintarCarga();
}
function pintarCarga() {
  $('carga-b').style.width = Math.min(100, (recibido / total) * 100) + '%';
  $('carga-n').textContent = `${MB(Math.min(recibido, total))} de ${MB(total)} MB`;
}
/** pide un archivo de geometría; lo que quiere ver el usuario (pronto) se adelanta a la cola de fondo */
function cargar(f, pronto) {
  let d = pedidas[f];
  if (!d) {
    d = pedidas[f] = { f, z: T.capas.find(c => c.f === f).z, n: 0 };
    d.lista = new Promise((si, no) => {
      d.si = si;
      d.no = no;
    });
    d.lista.catch(() => {});
    if (!inicio) resto.t += d.z;
    cola.push(d);
  }
  if (pronto) {
    if (!d.en) bajar(d);
  } else if (!fondo) vaciarCola();
  return d.lista;
}
async function vaciarCola() {
  fondo = true;
  while (cola.length) await bajar(cola[0]);
  fondo = false;
}
async function bajar(d) {
  d.en = true;
  const q = cola.indexOf(d),
    alInicio = inicio;
  if (q >= 0) cola.splice(q, 1);
  ocupado++;
  try {
    L[d.f] = await T.cargar(d.f, M, n => {
      d.n += n;
      if (alInicio) sumar(n);
      else {
        resto.n += n;
        pintarResto();
      }
    });
    lentos = [];
    if (d.f === 'huesos') $('carga').classList.add('abajo'); // ya hay algo que mirar: el aviso se aparta
    refrescar();
    sincronizar();
    if (E.sel && d.f === 'huesos') pintarFicha();
    d.si(L[d.f]);
  } catch (e) {
    console.error(e);
    delete pedidas[d.f];
    if (!alInicio) {
      resto.t -= d.z;
      resto.n -= d.n;
      caidas.add(d.f);
      decir('Falta parte del cuerpo por descargar.', 'Reintentar', () => {
        const f = [...caidas];
        caidas.clear();
        f.forEach(x => cargar(x, true));
      });
    }
    d.no(e);
  } finally {
    ocupado--;
    pintarResto();
  }
}
function pintarResto() {
  const e = $('resto');
  if (e)
    e.textContent = ocupado && resto.n < resto.t ? `Descargando el resto del cuerpo: ${MB(resto.n)} de ${MB(resto.t)} MB` : '';
}

let miDireccion = null, // la que corresponde a lo que se ve
  quieta = false; // mientras se abre un enlace con más cosas, la dirección se queda como está
/** lo que va tras la # */
function direccion() {
  try {
    return decodeURIComponent(location.hash.slice(1));
  } catch {
    return '';
  }
}
function ponHash(id) {
  if (quieta) return;
  miDireccion = id;
  if (direccion() === id) return;
  try {
    location.replace(location.href.split('#')[0] + '#' + id);
  } catch {
    /* sin barra de direcciones que actualizar */
  }
}
/** abre lo que dice la dirección, si dice algo */
function leerHash() {
  const id = direccion();
  if (!id) return false;
  miDireccion = id;
  quieta = id.includes('--');
  const bien = compartir.abrir(id);
  quieta = false;
  return bien;
}
const compartirEsto = () => compartir?.compartir(),
  copia = montarCopia({ avisa: decir, masInfo: () => abrirCreditos() });

function fallo(titulo, detalle) {
  const c = $('carga');
  c.hidden = false;
  c.classList.add('fallo');
  $('app').classList.add('roto');
  for (const id of ['panel', 'barra', 'abajo']) $(id).inert = true; // sin figura, los mandos no harían nada
  c.replaceChildren(
    h('p', {}, titulo),
    h('p', {}, detalle),
    h('button', { class: 'principal', onclick: () => location.reload() }, 'Volver a intentarlo'),
  );
}

async function arrancar(previo = {}) {
  acomodar();
  addEventListener('resize', acomodar);
  if (typeof DecompressionStream === 'undefined')
    return fallo('Este navegador es demasiado antiguo para el atlas.', 'Actualízalo o ábrelo en otro dispositivo.');
  total = 4400000; // los índices y las tres primeras capas
  try {
    T = await abrir(sumar);
  } catch (e) {
    return fallo('No se ha podido descargar el atlas.', 'Comprueba la conexión y vuelve a intentarlo.');
  }
  E.grupos = T.grupos.map((_, g) => !esNariz(g));
  T.P.forEach(p => {
    if (/^(Pleura|Greater omentum)$/.test(p.en)) VELADAS.add(p.gi);
    if (p.sys !== 'ojo') return;
    if (p.en === 'Lens') negra = p.gi;
    const k = p.par ? [p.gi * 2, p.gi * 2 + 1] : [p.gi * 2];
    if (/chamber|segment|Vitreous|Zonular|Suspensory/i.test(p.en)) k.forEach(x => deBase.add(x));
    else if (/Cornea/.test(p.en)) VELADAS.add(p.gi);
  });
  E.ocultas = new Set(deBase);
  pintarCapas();
  pintarMovs();
  pintarLaminas();
  pintarDolores();
  esq = new Esqueleto(T.rig);
  const primeras = ['huesos', 'musculos', 'sentidos'];
  total = recibido + T.capas.filter(c => primeras.includes(c.f)).reduce((s, c) => s + c.z, 0);
  pintarCarga();
  try {
    M = new Motor(lienzo, T.pal, esq);
  } catch (e) {
    console.error(e);
    return fallo(
      'Este dispositivo no puede mostrar gráficos 3D.',
      'El atlas necesita WebGL 2. Prueba a activar la aceleración gráfica o a usar otro navegador.',
    );
  }
  camara = new Camara(lienzo, {
    tocar,
    pasar,
    mover: () => {
      M.sucio = true;
      quitarGuia();
    },
  });
  camara.motor = M;
  ponTema();
  M.cam = camara.cam;
  M.matrices(lienzo.clientWidth, lienzo.clientHeight);
  rotulos = new Rotulos($('rotulos'), M, tocarRotulo);
  Object.assign(M.margen, margen);
  aula = montarAula(alcance);
  clinica = montarClinica(alcance);
  compartir = montarCompartir(alcance);
  clinica.listas();
  window.atlas = {
    E,
    M,
    T,
    L,
    camara,
    rotulos,
    irA,
    aula,
    clinica,
    compartir,
    copia,
    abrirMovimiento,
    calidad: n => {
      fina = rapida = M.calidad = n;
    },
  };
  $('barra').inert = false; // ya hay figura que manejar
  requestAnimationFrame(bucle);
  try {
    await Promise.all(primeras.map(f => cargar(f, true)));
  } catch {
    return fallo('No se ha podido descargar el cuerpo.', 'Comprueba la conexión y vuelve a intentarlo.');
  }
  inicio = false;
  $('carga').hidden = true;
  lentos = [];
  restaurar(previo);
  refrescar();
  sincronizar();
  if (!conFicha() && !previo?.capas) {
    decir('Arrastra para girar y toca para saber más');
    clearTimeout(tAviso);
    E.guia = true;
    $('estado').querySelector('.aviso').classList.add('leyenda');
    acomodar();
    Object.assign(M.margen, margen);
  }
  copia.arranca();
  const demas = ['organos', 'vasos', 'nervios', 'ligamentos', 'inserciones', 'envolturas', 'linfatico', 'piel'].map(f =>
    cargar(f),
  );
  Promise.allSettled(demas).then(() => copia.empieza());
  // a ratos libres, se reparten las piezas por láminas: las fichas enlazan las suyas
  const Q = [...LAMINAS],
    reparte = () => {
      const t = performance.now();
      while (Q.length && performance.now() - t < 6) clavesDe(Q.pop(), T.P);
      if (Q.length) setTimeout(reparte, 60);
    };
  setTimeout(reparte, 1500);
}
// si el visor pierde la tarjeta gráfica (pasa en móviles al cambiar de aplicación), se vuelve a montar
lienzo.addEventListener('webglcontextlost', e => e.preventDefault());
lienzo.addEventListener('webglcontextrestored', () => {
  const viejas = M.capas,
    m = M.margen;
  M.ro.disconnect();
  M = new Motor(lienzo, T.pal, esq);
  M.margen = m;
  ponTema();
  camara.motor = rotulos.M = window.atlas.M = M;
  for (const c of viejas) L[c.nombre] = M.anadir(c.nombre, c.geo, c.piezas);
  refrescar();
  if (E.mov) posar();
});

// al republicar la página, el visor vuelve al punto en que estaba
const guardar = () => ({
  capas: E.capas,
  sis: E.sis,
  grupos: E.grupos,
  media: E.media,
  nivel: E.nivel,
  nombres: E.nombres,
  foco: E.foco,
  lam: lamina()?.id,
  pestana: E.pestana,
  parte: E.parte,
  sel:
    E.sel &&
    (E.sel.musculo
      ? { musculo: E.sel.musculo, izq: E.sel.izq }
      : { en: T.P[E.sel.pieza].en, sys: T.P[E.sel.pieza].sys, izq: E.sel.izq }),
  mov: !E.escena && E.mov && { id: E.mov.v.id, lado: E.mov.lado },
  dolor: E.dolor && { ...actual(), cerca: E.dolor.cerca },
  examen: E.escena?.tipo === 'examen',
  caso: E.escena?.tipo === 'clinica' && actual(),
  cam: camara?.meta,
  piezas: T.P.length,
  base: 2, // cambia cuando cambia lo que se ve de entrada
  fuera: lamina() ? E.aislado.antes[1] : E.historia, // lo quitado en el cuerpo y, si hay una abierta, en la lámina
  fueraLam: lamina() ? E.historia : [],
  bisturi: E.bisturi,
});
function restaurar(p) {
  const cam = p?.sel && !p.foco ? null : p?.cam; // la primera versión no dejaba sola la pieza elegida: aquella cámara no sirve
  if (p?.capas) {
    for (const k in p.capas)
      if (E.capas[k]) {
        Object.assign(E.capas[k], p.capas[k]);
        if (E.capas[k].on) traer(CAPAS.find(c => c.id === k));
      }
    Object.assign(E.sis, p.sis);
    // en un estado de antes (base 1) la nariz salía siempre: eso no cuenta como haberla encendido
    if (p.grupos?.length === E.grupos.length) E.grupos = p.base === 2 ? p.grupos : p.grupos.map((x, g) => x && E.grupos[g]);
    E.media = p.media;
    E.nivel = p.nivel;
    E.nombres = p.nombres;
    E.foco = p.foco || 'solo';
    if (PARTES.some(x => x[0] === p.parte)) E.parte = p.parte;
    if (p.pestana === 'dolor') p.pestana = 'clinica'; // como se llamaba antes
    if (PESTANAS.includes(p.pestana)) pestana(p.pestana);
  }
  const quita = L => p?.piezas === T.P.length && L?.forEach(q => ocultar(q.k, q.n, q.lado));
  quita(p?.fuera);
  if (LAM.has(p?.lam)) {
    abrirLamina(p.lam);
    quita(p.fueraLam);
  }
  if (p?.examen) aula.abrir();
  else if (p?.caso && clinica.vale(p.caso.caso)) clinica.abrir(p.caso);
  else if (p?.mov && T.V[p.mov.id]) abrirMovimiento(p.mov.id, { lado: p.mov.lado });
  else if (p?.dolor && (PUNTOS[p.dolor.gatillo] || p.dolor.duele === '' || ZONAS[p.dolor.duele])) abrirDolor(p.dolor);
  else if (p?.sel) {
    const gi = p.sel.musculo ? -1 : T.P.findIndex(x => x.en === p.sel.en && x.sys === p.sel.sys);
    if (p.sel.musculo ? T.M[p.sel.musculo] : gi >= 0)
      elegir(p.sel.musculo ? p.sel : { pieza: gi, izq: p.sel.izq }, { volar: !cam });
  } else if (!lamina()) leerHash();
  if (p?.bisturi) tomarBisturi(true);
  if (cam && !p.examen) {
    camara.ir(cam, false);
    camara.suelta = true;
  }
}

// ───────────────────────── eventos de la página
asa($('asa'));
// el marco del foco solo se dibuja si se llega a la figura con el teclado; tras un clic, cualquier tecla lo encendería
lienzo.addEventListener('pointerdown', () => lienzo.classList.add('raton'));
lienzo.addEventListener('blur', () => lienzo.classList.remove('raton'));
$('busqueda').addEventListener('input', () => {
  if (T) buscar();
});
$('busqueda').addEventListener('focus', () => {
  if (hojas()) {
    if (conFicha()) return;
    ponHoja('alto');
  }
});
$('busqueda').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    $('p-busca').querySelector('button')?.click();
    e.target.blur();
  } else if (e.key === 'ArrowDown') {
    $('p-busca').querySelector('button')?.focus();
    e.preventDefault();
  }
});
$('p-busca').addEventListener('keydown', e => {
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (!d) return;
  const B = [...$('p-busca').querySelectorAll('button')],
    i = B.indexOf(document.activeElement) + d;
  (B[i] || (i < 0 ? $('busqueda') : B.at(-1))).focus();
  e.preventDefault();
});
PESTANAS.forEach((p, i) => {
  const b = $('t-' + p);
  b.addEventListener('click', () => {
    $('busqueda').value = '';
    pestana(p);
    subirHoja();
  });
  b.addEventListener('keydown', e => {
    const n = PESTANAS.length,
      d = { ArrowLeft: n - 1, ArrowRight: 1 }[e.key];
    if (!d) return;
    const o = $('t-' + PESTANAS[(i + d) % n]);
    o.click();
    o.focus();
    e.preventDefault();
  });
});
$('partes').append(
  ...PARTES.map(([p, n]) =>
    h(
      'button',
      {
        id: 'k-' + p,
        'aria-pressed': String(p === E.parte),
        onclick: () => {
          pestana('clinica', p);
          $('p-clinica').scrollTop = 0;
        },
      },
      n,
    ),
  ),
);
$('b-nombres').addEventListener('click', () => {
  E.nombres = !E.nombres;
  sincronizar();
  if (!E.nombres) rotulos.ocultar(); // al apagarlos se van en el acto
  pedirRotulos();
});
$('b-examen').addEventListener('click', () => {
  if (M) aula.abrir();
});
$('b-media').addEventListener('click', () => {
  dejarAislado();
  if (enEscena()) cerrarEscena();
  else if (E.foco !== 'cuerpo') soltar();
  E.media = !E.media;
  refrescar();
  sincronizar();
});
$('b-bisturi').addEventListener('click', () => tomarBisturi(!E.bisturi));
$('b-entero').addEventListener('click', () => {
  if (E.escena?.esc) E.escena.girar(null);
  else if (E.mov) {
    E.mov.resalta = E.mov.vista = null;
    pintarPapeles();
    pintarRoles();
    camaraMovimiento();
  } else if (E.dolor) {
    E.dolor.vista = { az: camara.meta.az, el: ENTERO.el };
    E.dolor.entero = true;
    camaraDolor();
  } else verTodo();
});
$('vistas').append(
  ...GIROS.map(([n, az, el]) =>
    h(
      'button',
      {
        onclick: () => {
          if (E.escena?.esc) E.escena.girar({ az, el });
          else if (E.mov?.cuadro) {
            E.mov.vista = { az, el };
            camaraMovimiento();
          } else if (E.dolor) {
            E.dolor.vista = { az, el };
            camaraDolor();
          } else {
            camara.ir({ az, el });
            camara.suelta = true; // la ha pedido el usuario
          }
          cerrarVistas();
        },
      },
      n,
    ),
  ),
);
$('b-vistas').addEventListener('click', () => {
  const v = $('vistas');
  v.hidden = !v.hidden;
  $('b-vistas').setAttribute('aria-expanded', String(!v.hidden));
});
$('b-play').addEventListener('click', () => reproducir(!E.mov.play));
$('b-vel').addEventListener('click', () => {
  E.vel = { 1: 0.5, 0.5: 0.25, 0.25: 1 }[E.vel];
  pintarPlayer();
});
$('recorrido').addEventListener('input', e => {
  if (E.mov) parar(e.target.value / 1000);
});
function abrirCreditos(parte) {
  const c = $('creditos');
  c.showModal();
  c.scrollTop = 0;
  if (parte) $(parte).scrollIntoView();
}
$('b-creditos').addEventListener('click', () => abrirCreditos());
$('b-compartir').addEventListener('click', compartirEsto);
$('creditos').addEventListener('click', e => {
  if (e.target === $('creditos')) $('creditos').close();
});
$('b-plegar').addEventListener('click', () => {
  const si = app.classList.toggle('plegado');
  $('b-plegar').setAttribute('aria-label', si ? 'Mostrar el panel' : 'Ocultar el panel');
  acomodar();
});
noche.addEventListener('change', ponTema);
new MutationObserver(ponTema).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
addEventListener('hashchange', () => {
  const id = direccion();
  if (inicio || !id || id === miDireccion) return; // la ha puesto la propia página
  // un enlace con más cosas cuenta desde el cuerpo tal como sale al entrar: se empieza de nuevo
  if (id.includes('--')) location.reload();
  else leerHash();
});
addEventListener('keydown', e => {
  const escribe = /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName) && e.target.type !== 'range';
  if (
    E.escena?.esc &&
    !document.querySelector('dialog[open]') &&
    !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) &&
    E.escena.tecla(e)
  ) {
    e.preventDefault();
    return;
  }
  if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
    if (!$('vistas').hidden) cerrarVistas();
    else if ($('busqueda').value) limpiarBusqueda();
    else if (E.bisturi) tomarBisturi(false);
    else cerrarFicha();
  } else if (
    e.key.toLowerCase() === 'z' &&
    (e.ctrlKey || e.metaKey) &&
    !e.shiftKey &&
    E.historia.length &&
    !E.sel &&
    !enEscena()
  ) {
    if (e.target.type === 'search') return;
    deshacer();
    e.preventDefault();
  } else if (e.key === ' ' && E.mov && !E.escena && !escribe) {
    reproducir(!E.mov.play);
    e.preventDefault();
  }
});
/** lo que las otras partes de la página necesitan de esta; el motor y los demás cambian, así que se piden cada vez */
const alcance = {
  E,
  L,
  OPACO,
  VELO,
  ENTERO,
  get T() {
    return T;
  },
  get M() {
    return M;
  },
  get camara() {
    return camara;
  },
  get rotulos() {
    return rotulos;
  },
  get gris() {
    return tema.gris;
  },
  get aula() {
    return aula;
  },
  get clinica() {
    return clinica;
  },
  /** la piel, para saber qué zona hay en cada sitio; hay que haberla bajado */
  piel: () => (piel ??= new Piel(L.piel)),
  margen,
  deBase: () => deBase,
  sinNariz,
  tendones,
  aSuLado,
  compania,
  refs,
  esferaDe,
  mejorAngulo,
  vistaBuena,
  camaraPara,
  camaraMapa,
  camaraMovimiento,
  moverPara,
  quitarMovimiento,
  rotularMovimiento,
  partesDeLamina,
  parteALaVista,
  extremos,
  zona,
  pielBajo,
  cargar,
  traer,
  hojas,
  apilar,
  elegir,
  vistaInicial,
  marcarAccidente,
  abrirLamina,
  verTodo,
  verSolo,
  ocultar,
  queCorta,
  abrirMovimiento,
  parar,
  resaltar,
  abrirDolor,
  direccionDolor: () => direccionDolor(),
  pestana,
  arbol,
  refrescar,
  sincronizar,
  pedirRotulos,
  pintarSalientes,
  siHay,
  quieto: () => quieto.matches,
  ponEscena,
  montarEscena,
  deProbatura,
  pintarEscena,
  pintarFicha,
  pintarModo,
  cabecera,
  herramienta,
  cerrarFicha,
  subirHoja,
  abrirCreditos,
  irA,
  decir,
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => (T && M ? guardar() : {}));
hot?.ready ? hot.ready(arrancar) : arrancar(hot?.data ?? {});
