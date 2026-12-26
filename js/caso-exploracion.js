// Exploración física en la figura y en la ficha: el paciente en su postura, las manos de quien explora y lo que se busca.
// Las fichas están en exploracion.js; las manos, en manos.js; lo común a todos los casos, en clinica.js.
import { EXPLORACION as casos, REGIONES, TIPOS } from './exploracion.js';
import { Manos } from './manos.js';
import { giro, menos } from './esqueleto.js';
import { h, icono } from './interfaz.js';

const ROJO = [0.86, 0.11, 0.09], // lo que se explora
  NERVIO = [0.99, 0.8, 0.16];

/** cómo está el paciente antes de empezar: [postura, camilla] */
const flojos = { f: [12, 20, 10] },
  SENTADO = {
    cadera: { flex: 88 },
    rodilla: 88,
    hombro: { plano: 95, elev: 11, rot: 32 },
    codo: 36,
    pron: 150,
    muneca: [-38, 0],
    dedos: { f: [6, 12, 6] },
  },
  AL_LADO = { hombro: { plano: 0, elev: 11, rot: 0 }, codo: 14, pron: 80, dedos: flojos },
  ABIERTO = { hombro: { plano: 0, elev: 34, rot: 0 }, codo: 20, pron: 90, dedos: flojos },
  BAJA = { cadera: { flex: 12 }, rodilla: 6, tobillo: -18 }; // boca abajo, las piernas caen hasta la camilla
const BASES = {
  'de pie': [{}, null],
  sentado: [{ der: SENTADO, izq: SENTADO }, 'sentado'],
  'boca arriba': [{ pelvis: [-90, 0, 0], der: AL_LADO, izq: AL_LADO }, 'arriba'],
  'boca abajo': [
    { pelvis: [90, 0, 0], cuello: [-20, 0, 50], der: { ...ABIERTO, ...BAJA }, izq: { ...ABIERTO, ...BAJA } },
    'abajo',
  ],
  // sobre el lado sano, con el explorado arriba
  'de lado': [
    {
      pelvis: [-90, 0, -90],
      der: { hombro: { plano: 85, elev: 48, rot: 55 }, codo: 70, pron: 110, dedos: flojos },
      izq: { hombro: { plano: 90, elev: 70, rot: 0 }, codo: 110, pron: 60, dedos: flojos, cadera: { flex: 35 }, rodilla: 50 },
    },
    'lado',
  ],
};

/** postura a mitad de camino entre dos; lo que falta en una vale cero */
function entre(a, b, t) {
  if (Array.isArray(a) || Array.isArray(b))
    return Array.from({ length: Math.max(a?.length || 0, b?.length || 0) }, (_, i) => entre(a?.[i], b?.[i], t));
  if (typeof (a ?? b) === 'object')
    return Object.fromEntries(
      [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].map(k => [k, entre(a?.[k], b?.[k], t)]),
    );
  return (a || 0) + ((b || 0) - (a || 0)) * t;
}
/** b encima de a: lo que b no dice se queda como estaba */
function encima(a, b) {
  if (b === undefined) return a;
  if (a === undefined || typeof b !== 'object' || Array.isArray(b)) return b;
  return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, encima(a[k], b[k])]));
}
/** la misma postura en el otro lado */
const gira = v => v && [v[0], -(v[1] || 0), -(v[2] || 0)],
  espejo = ({ der, izq, pelvis, traslado, tronco, cuello, raiz }) => ({
    der: izq,
    izq: der,
    raiz: raiz && { q: [raiz.q[0], -raiz.q[1], -raiz.q[2], raiz.q[3]], t: [-raiz.t[0], raiz.t[1], raiz.t[2]] },
    pelvis: gira(pelvis),
    tronco: gira(tronco),
    cuello: gira(cuello),
    traslado: traslado && [-traslado[0], traslado[1], traslado[2]],
  });
/** un giro (cuaternio) detrás de otro: primero b y luego a */
const gira2 = ([a, b, c, d], [e, f, g, h]) => [
  d * e + a * h + b * g - c * f,
  d * f - a * g + b * h + c * e,
  d * g + a * f - b * e + c * h,
  d * h - a * e - b * f - c * g,
];
const suave = t => t * t * (3 - 2 * t);

export function casosDeExploracion(A, U) {
  const { T } = A;
  let manos = null,
    tipo = 'prueba';

  // ─────────────────────── la figura
  /** 'm:músculo', 'm:músculo.parte' o, de lo demás, su nombre en inglés: 'n:' nervio, 'h:' hueso, 'l:' ligamento, 'v:' vaso */
  const claves = (r, izq) => (r[0] === 'm' ? U.musculo(r.slice(2), izq) : U.piezas([r.slice(2)], izq));
  function ve(s) {
    const { OPACO, VELO } = A,
      q = casos[s.id].niveles[s.j],
      modos = new Map(),
      tintes = new Map(),
      archivos = new Set(['huesos', 'sentidos', 'piel']); // las manos salen de la piel, se vea o no
    U.cuerpo(modos, tintes, false, !s.sinPiel);
    for (const izq of [false, true]) for (const k of U.piezas(['Urogenital region'], izq)) modos.delete(k); // no hace falta para explorar y distrae
    for (const n of q.velo || []) for (const k of U.piezas([n], s.izq)) modos.set(k, VELO);
    for (const r of [...(q.junto || []), ...(q.mira || [])])
      for (const k of claves(r, s.izq)) {
        archivos.add(T.capas[T.P[k >> 1].k].f);
        modos.set(k, OPACO);
        if (!q.mira?.includes(r)) tintes.delete(k);
        else tintes.set(k, r[0] === 'n' ? [NERVIO, 0.75] : [ROJO, { m: 0.55, h: 0.45 }[r[0]] || 0.8]);
      }
    return { archivos: [...archivos], modos, tintes };
  }
  /** las posturas por las que pasa el gesto, de la primera a la última */
  const gesto = q => {
    const base = { ...BASES[q.base || 'de pie'][0] };
    for (const l of ['der', 'izq'])
      if (q.de?.[l]?.hombro && base[l]) {
        const { hombro, codo, pron, muneca, dedos, ...resto } = base[l]; // el brazo se da entero
        base[l] = resto;
      }
    const P = [encima(base, q.de)];
    for (const a of [q.a || []].flat()) P.push(encima(P.at(-1), a));
    return P;
  };
  /** de pie sobre una pierna: se mueve todo el cuerpo para que ese pie no se despegue del suelo. q.pie: [lado, articulación que queda fija] */
  function apoya(q, P) {
    if (!q.pie) return P;
    const b = A.M.esq,
      [lado, nudo] = q.pie;
    b.poner(P);
    // la postura de todo el cuerpo, seguida del giro que devuelve ese pie a donde estaba en reposo
    const { q: g, t } = b.G[b.seg(nudo, lado === 'izq' ? 1 : 0)],
      v = [-g[0], -g[1], -g[2], g[3]],
      { q: c, t: u } = b.G[0];
    return { ...P, raiz: { q: gira2(v, c), t: menos(giro(v, u), giro(v, t)) } };
  }
  /** pone el cuerpo y las manos en un momento del gesto: 0 al empezar, 1 en la segunda postura… */
  function posa(s, t) {
    const q = casos[s.id].niveles[s.j],
      G = s.gesto,
      i = Math.min(Math.floor(t), G.length - 1),
      P = apoya(q, t > i ? entre(G[i], G[i + 1], t - i) : G[i]),
      camilla = q.camilla === undefined ? BASES[q.base || 'de pie'][1] : q.camilla;
    A.M.postura(s.izq ? espejo(P) : P);
    manos ??= new Manos(
      A.M.capas.find(c => c.nombre === 'piel'),
      T.rig,
      A.M.esq,
    );
    const f = s.fin ? t / s.fin : 1, // las manos que golpean se acercan con el gesto
      M = q.manos?.map(m => (m.lejos ? { ...m, hondo: (m.hondo ?? 0.25) - m.lejos * (1 - f) } : m));
    s.r = manos.pon({ ...q, manos: M, camilla, k: s.k }, s.izq);
    A.M.ponObjetos(s.r.malla);
  }
  /** dónde quedan unas articulaciones en la postura de ahora */
  const nudos = (q, izq) => [q.en].flat().map(n => A.M.esq.punto(n, izq ? 1 : 0));
  function mapa3d(s) {
    const q = casos[s.id].niveles[s.j],
      P = [];
    s.gesto = gesto(q);
    s.fin = s.gesto.length - 1;
    s.k = 1;
    posa(s, s.fin);
    for (const c of nudos(q, s.izq))
      for (let i = 0; i < 3; i++) for (const k of [q.r, -q.r]) P.push(c.map((x, j) => x + (i === j ? k : 0)));
    // lo que acompaña, menos lo que toca el otro lado
    const cuenta = (n, L) => s.r[n].filter((_, i) => !L?.[i].otro);
    for (const m of cuenta('manos', q.manos)) P.push(...m.puntos.slice(0, 2), ...m.puntos.slice(3), ...(m.flecha || []));
    P.push(...cuenta('flechas', q.flechas).flat(), ...cuenta('marcas', q.marcas));
    // las flechas, a la medida de lo que se ve
    const largo = Math.max(...[0, 1, 2].map(i => Math.max(...P.map(p => p[i])) - Math.min(...P.map(p => p[i]))));
    s.k = Math.min(1.6, Math.max(0.35, largo / 58));
    posa(s, s.fin);
    if (s.fin) echa(s);
    return {
      trazos: [],
      n: 0,
      marcas: [],
      P,
      Q: P.map(p => ({ p, n: [0, 0, 1], s: 1 })),
      minimo: 14,
      vista: { az: s.izq ? -q.v[0] : q.v[0], el: q.v[1] },
    };
  }
  /** empieza el gesto */
  function echa(s) {
    s.anda = A.quieto() ? null : { t: 0 };
    if (!s.anda) return;
    posa(s, 0);
    A.rotulos.ocultar();
  }
  function paso(s, dt) {
    if (!s.anda) return false;
    const q = casos[s.id].niveles[s.j],
      tramos = q.vaiven ? 3 : s.fin,
      dura = q.dura || (q.vaiven ? 0.7 : 1.3);
    s.anda.t += dt;
    const t = Math.min(tramos, Math.max(0, s.anda.t - 0.6) / dura),
      k = Math.min(tramos - 1, Math.floor(t)),
      f = suave(t - k);
    posa(s, q.vaiven ? (k % 2 ? 1 - f : f) : k + f);
    if (t >= tramos) {
      s.anda = null;
      A.pedirRotulos();
    }
    return true;
  }

  // ─────────────────────── nombres sobre la figura
  const llama = (r, q) => q.llama?.[r] || (r[0] === 'm' ? U.nombreMusculo(r.slice(2))[0] : T.nombre(U.pieza(r.slice(2)))),
    abre = (r, izq) => (r[0] === 'm' ? { musculo: r.slice(2).split('.')[0], izq } : { pieza: claves(r, izq)[0] >> 1, izq });
  function nombres(s, max) {
    s.blancos = [];
    if (s.anda) return [];
    const { M } = A,
      q = casos[s.id].niveles[s.j],
      V = M.visibles(360).map(v => ({ v, k: T.en[v.c.nombre][v.i] * 2 + v.l })),
      R = [];
    (q.manos || []).forEach((m, i) => {
      if (m.txt) R.push({ clave: 'mano' + i, texto: m.txt, tono: 'mano', fuerte: true, p: s.r.manos[i].dorso, lado: m.lado });
    });
    (q.flechas || []).forEach((f, i) => {
      if (f.txt)
        R.push({
          clave: 'flecha' + i,
          texto: f.txt,
          tono: f.de === 'paciente' ? 'fuerza' : 'mano',
          fuerte: true,
          p: s.r.flechas[i][f.e ? 1 : 0],
          lado: f.lado,
        });
    });
    (q.marcas || []).forEach((m, i) => {
      if (m.txt) R.push({ clave: 'marca' + i, texto: m.txt, tono: 'falla', fuerte: true, p: s.r.marcas[i], lado: m.lado });
    });
    for (const r of q.mira || []) {
      if (q.calla?.includes(r)) continue;
      const C = new Set(claves(r, s.izq)),
        suyas = V.filter(x => C.has(x.k)).map(x => x.v);
      if (!suyas.length) continue;
      const v = suyas.reduce((a, b) => (b.n > a.n ? b : a));
      R.push({
        clave: r,
        texto: llama(r, q),
        tono: r[0] === 'n' ? 'nervio' : 'falla',
        fuerte: true,
        mueve: true,
        p: v.p,
        pieza: v,
        ir: abre(r, s.izq),
      });
    }
    s.blancos = R.map(r => r.p);
    return R.slice(0, max * 2).map(r => ({ ...r, fondo: true })); // a menudo caen encima de una mano
  }
  /** entre qué columnas de la pantalla queda lo que se explora; los nombres van a los lados. null: a los lados del cuerpo entero */
  function figura(s, z) {
    const { M } = A,
      S = M.silueta(z.y0, z.y1);
    if (!S || Math.min(S[0] - z.x0, z.x1 - S[1]) > 100) return null;
    const enX = L => L.map(p => M.proyectar(p)[0] * M.cw).filter(x => x > z.x0 && x < z.x1),
      X = enX([
        ...s.r.manos.flatMap(m => m.puntos.slice(0, 2).concat(m.puntos.slice(3))),
        ...s.r.flechas.flat(),
        ...nudos(casos[s.id].niveles[s.j], s.izq),
      ]);
    if (!X.length) return null;
    // también por fuera de lo que señalan los nombres, mientras quede sitio para escribirlos
    const cabe = z.x1 - z.x0 < 520 ? 106 : 136,
      B = enX(s.blancos),
      a = Math.min(...X) - 6,
      b = Math.max(...X) + 6;
    return [
      Math.max(S[0], Math.min(a, Math.max(Math.min(...B) - 10, z.x0 + cabe))),
      Math.min(S[1], Math.max(b, Math.min(Math.max(...B) + 10, z.x1 - cabe))),
    ];
  }
  function toca(s, x, y) {
    const r = A.M.senalar(x, y);
    if (!r) return null;
    const gi = T.en[r.c.nombre][r.i],
      izq = T.izq(gi, r.l),
      d = T.deMusculo.get(gi);
    if (d) return { musculo: d.m.id, izq };
    if (casos[s.id].niveles[s.j].mira?.some(m => claves(m, izq).includes(gi * 2 + r.l))) return { pieza: gi, izq };
    A.decir(T.nombre(gi));
    return null;
  }

  // ─────────────────────── la ficha
  const barra = (n, v, txt) =>
    h(
      'div',
      { class: 'fiable' },
      h('p', {}, h('b', {}, `${n}: ${v} %.`), ' ' + txt),
      h('div', { class: 'barra', 'aria-hidden': 'true' }, h('i', { style: `width:${v}%` })),
    );
  /** cuánto acierta una prueba: sensibilidad y especificidad en palabras llanas */
  const fiabilidad = f =>
    h(
      'section',
      {},
      h('h3', {}, 'Cuánto te puedes fiar'),
      f.s != null && barra('Sensibilidad', f.s, `De cada 100 personas que lo tienen, sale positiva en ${f.s}.`),
      f.e != null && barra('Especificidad', f.e, `De cada 100 que no lo tienen, sale negativa en ${f.e}.`),
      f.txt && h('p', { class: f.s != null ? 'nota' : '' }, f.txt),
    );
  const parrafo = (t, x) =>
      x &&
      h(
        'section',
        {},
        h('h3', {}, t),
        [x].flat().map(p => h('p', {}, p)),
      ),
    pasos = (t, L) =>
      L &&
      h(
        'section',
        {},
        h('h3', {}, t),
        h(
          'ol',
          { class: 'pasos' },
          L.map(x => h('li', {}, x)),
        ),
      );
  /** lo que se explora, para abrir su ficha */
  const piezas = (q, izq, L = [...(q.mira || []), ...(q.tambien || [])]) =>
    L.length > 0 &&
    h(
      'section',
      {},
      h('h3', {}, 'Lo que se explora'),
      h(
        'div',
        { class: 'fichas' },
        L.filter(r => claves(r, izq).length).map(r =>
          h(
            'button',
            { onclick: () => A.irA(abre(r, izq)) },
            h('i', { class: 'punto', 'data-tono': r[0] === 'n' ? 'nervio' : 'falla' }),
            llama(r, q),
          ),
        ),
      ),
    );
  const enlaces = (t, L, izq) =>
    L?.length > 0 &&
    h(
      'section',
      {},
      h('h3', {}, t),
      h(
        'div',
        { class: 'lista-mov' },
        L.filter(U.dato).map(r => U.caso(r, izq, ...U.titulo(r))),
      ),
    );
  const MRC = [
    ['0', 'No se contrae nada.'],
    ['1', 'Se nota la contracción, pero no mueve.'],
    ['2', 'Mueve si se quita el peso: tumbado o de lado.'],
    ['3', 'Vence el peso, pero no tu resistencia.'],
    ['4', 'Vence tu resistencia, con menos fuerza de la normal.'],
    ['5', 'Fuerza normal.'],
  ];
  function ficha(s, q) {
    const e = casos[s.id],
      t = TIPOS.find(x => x[0] === e.k);
    return [
      A.cabecera([t[1], REGIONES.find(g => g[0] === e.g)[1], s.izq ? 'lado izquierdo' : 'lado derecho'], e.n, null, null, e.sub),
      h(
        'section',
        {},
        e.niveles.length > 1 &&
          h(
            'div',
            { class: 'sitios', role: 'group', 'aria-label': 'Qué maniobra' },
            e.niveles.map((x, j) =>
              h(
                'button',
                { 'aria-pressed': String(j === s.j), onclick: () => A.irA({ caso: 'explora-' + s.id, j, izq: s.izq }) },
                h('b', {}, j + 1),
                x.c,
              ),
            ),
          ),
        h(
          'p',
          { class: 'grande' },
          e.k === 'palpa' ? q.busca : `${e.k === 'fuerza' ? 'Mide' : 'Busca'} ${q.busca[0].toLowerCase()}${q.busca.slice(1)}`,
        ),
        q.alias && h('p', { class: 'nota' }, q.alias),
      ),
      q.urge && h('p', { class: 'aviso-pecho urge' }, q.urge),
      pasos(e.k === 'palpa' ? 'Cómo encontrarlo' : 'Cómo se hace', q.pasos),
      parrafo('Es positiva si', q.positiva),
      parrafo('Qué notas', q.nota),
      ...(q.mas || []).map(([t, x]) => parrafo(t, x)),
      parrafo('Para qué sirve', q.sirve),
      parrafo('Que no te engañe', q.trampa),
      q.fiable && fiabilidad(q.fiable),
      parrafo('Ojo', q.ojo),
      piezas(q, s.izq),
      enlaces(e.k === 'fuerza' ? 'Si falla, piensa en' : 'Para seguir', q.ve, s.izq),
      e.k === 'fuerza' &&
        h(
          'details',
          { class: 'fuentes' },
          h('summary', {}, 'La escala de 0 a 5'),
          h(
            'dl',
            { class: 'mrc' },
            MRC.map(([n, x]) => [h('dt', {}, n), h('dd', {}, x)]),
          ),
          h('p', { class: 'nota' }, 'El 4 abarca mucho. Añadir un «4+» no hace que dos personas coincidan más.'),
        ),
      h('section', {}, U.lados(s)),
      U.fuentes([...new Set([...q.f, ...(e.k === 'fuerza' ? ['mrc', 'oneill2017'] : [])])]),
      U.nota(),
      h(
        'div',
        { class: 'herramientas' },
        s.fin > 0 &&
          !A.quieto() &&
          A.herramienta('Repetir', 'repetir', () => {
            echa(s);
            A.M.sucio = true;
          }),
        A.herramienta('Centrar', 'centrar', U.centra),
      ),
    ];
  }

  /** cómo se llama una exploración en los enlaces: [nombre, y debajo la maniobra o su otro nombre]. ref: 'explora-cajon-posterior-2' */
  function titulo(ref) {
    const { caso, j } = U.dato(ref),
      e = casos[caso.slice(8)];
    return [e.n, ref === caso ? e.sub : e.niveles[j].c];
  }

  // ─────────────────────── la lista del panel y los enlaces desde otras fichas
  const boton = id =>
    h(
      'button',
      { class: 'mov', 'data-caso': 'explora-' + id, onclick: () => A.irA({ caso: 'explora-' + id }) },
      icono('mano'),
      h('span', {}, casos[id].n, casos[id].sub && h('small', {}, casos[id].sub)),
    );
  /** ¿sale en la lista de ahora? Algunas pruebas consisten en palpar, y están en las dos */
  const enLista = id => casos[id].k === tipo || (tipo === 'palpa' && casos[id].enPalpar);
  const lista = () => {
    const t = TIPOS.find(x => x[0] === tipo);
    return [
      h(
        'div',
        { class: 'segmentos tipos', role: 'group', 'aria-label': 'Qué se explora' },
        TIPOS.map(([k, n]) =>
          h(
            'button',
            {
              'aria-pressed': String(k === tipo),
              onclick: () => {
                tipo = k;
                U.relista();
              },
            },
            n,
          ),
        ),
      ),
      h('p', { class: 'nota' }, t[3]),
      A.arbol(
        REGIONES.map(([g, n]) => [
          n,
          Object.keys(casos)
            .filter(id => enLista(id) && casos[id].g === g)
            .map(boton),
        ]).filter(x => x[1].length),
        'x-',
      ),
    ];
  };
  /** fichas en las que se cumple algo, primero las de la forma de explorar que se diga: para enlazarlas desde otra */
  function salen(orden, izq, si) {
    const L = orden.flatMap(k => Object.keys(casos).filter(id => casos[id].k === k && casos[id].niveles.some(si))),
      botones = ids =>
        h(
          'div',
          { class: 'lista-mov' },
          ids.map(id => {
            const e = casos[id];
            return U.caso('explora-' + id, izq, e.n, [TIPOS.find(t => t[0] === e.k)[4], e.sub].filter(Boolean).join(' · '));
          }),
        ),
      unos = L.length > 7 ? 5 : L.length;
    return L.length
      ? [
          botones(L.slice(0, unos)),
          L.length > unos && h('details', { class: 'mas' }, h('summary', {}, `Y ${L.length - unos} más`), botones(L.slice(unos))),
        ]
      : null;
  }
  const deMusculo = (id, izq) =>
      salen(['fuerza', 'prueba', 'palpa'], izq, q => q.mira?.some(r => r[0] === 'm' && r.slice(2).split('.')[0] === id)),
    dePieza = (en, izq) =>
      salen(['palpa', 'prueba', 'fuerza'], izq, q =>
        [...(q.mira || []), ...(q.tambien || [])].some(r => r[0] !== 'm' && r.slice(2) === en),
      ),
    /** ref: 'nervio-mediano'; valen también las que llevan a uno de sus sitios */
    deCaso = (ref, izq) => salen(['prueba', 'fuerza', 'palpa'], izq, q => q.ve?.some(r => r.replace(/-\d$/, '') === ref));

  return {
    parte: 'explora',
    icono: 'mano',
    casos,
    titulo,
    /** al abrir un caso, la lista del panel pasa a la suya */
    abre(s) {
      if (enLista(s.id)) return;
      tipo = casos[s.id].k;
      U.relista();
    },
    ve,
    mapa3d,
    paso,
    nombres,
    figura,
    toca,
    ficha,
    lista,
    deMusculo,
    dePieza,
    deCaso,
    compania: (s, repinta) =>
      [
        ['Con la piel', false],
        ['Sin la piel', true],
      ].map(([n, sin]) => [
        n,
        !!s.sinPiel === sin,
        () => {
          s.sinPiel = sin;
          repinta();
        },
      ]),
  };
}
