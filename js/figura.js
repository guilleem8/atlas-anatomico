// La figura de una exploración o de una lesión: el paciente en su postura, el gesto que hace, las manos de quien explora,
// los daños que se dibujan sobre las piezas y los nombres. Qué se ve en cada ficha lo dicen sus datos; el formato está
// explicado al principio de pruebas.js y de lesiones.js. Las manos, en manos.js; lo común a todos los casos, en clinica.js.
import { Manos } from './manos.js';
import { enLado } from './mapa.js';
import { aplicar, entorno, giro, menos, qEje, uni } from './esqueleto.js';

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
/** a, con lo que se desplaza en b aún en su sitio */
function entero(a, b) {
  const sitio = (x, y) =>
    y && { ...x, ...Object.fromEntries(Object.keys(y).map(n => [n, x?.[n] || { ...y[n], g: 0, t: [0, 0, 0] }])) };
  const R = { ...a };
  if (b.roto) R.roto = sitio(a.roto, b.roto);
  for (const l of ['der', 'izq']) if (b[l]?.roto) R[l] = { ...a[l], roto: sitio(a[l]?.roto, b[l].roto) };
  return R;
}
/** la misma postura en el otro lado */
const gira = v => v && [v[0], -(v[1] || 0), -(v[2] || 0)],
  espejo = ({ der, izq, pelvis, traslado, tronco, cuello, raiz, roto }) => ({
    der: izq,
    izq: der,
    raiz: raiz && { q: [raiz.q[0], -raiz.q[1], -raiz.q[2], raiz.q[3]], t: [-raiz.t[0], raiz.t[1], raiz.t[2]] },
    pelvis: gira(pelvis),
    tronco: gira(tronco),
    cuello: gira(cuello),
    traslado: traslado && [-traslado[0], traslado[1], traslado[2]],
    roto,
  });
/** un giro (cuaternio) detrás de otro: primero b y luego a */
const gira2 = ([a, b, c, d], [e, f, g, h]) => [
  d * e + a * h + b * g - c * f,
  d * f - a * g + b * h + c * e,
  d * g + a * f - b * e + c * h,
  d * h - a * e - b * f - c * g,
];
const suave = t => t * t * (3 - 2 * t),
  lim = t => Math.min(1, Math.max(0, t));

/** de: lo que dice la ficha del caso abierto · vivo: las piezas que se miran conservan su color, en vez de ir en rojo */
export function figuras(A, U, de, { vivo = false } = {}) {
  const { T } = A;
  let manos = null;

  /** 'm:músculo', 'm:músculo.parte' o, de lo demás, su nombre en inglés: 'n:' nervio, 'h:' hueso, 'l:' ligamento, 'v:' vaso, 'o:' otras */
  const claves = (r, izq) => (r[0] === 'm' ? U.musculo(r.slice(2), izq) : U.piezas([r.slice(2)], izq));
  function ve(s) {
    const { OPACO, VELO } = A,
      q = de(s),
      modos = new Map(),
      tintes = new Map(),
      archivos = new Set(['huesos', 'sentidos', 'piel']); // las manos salen de la piel, se vea o no
    U.cuerpo(modos, tintes, false, !s.sinPiel);
    for (const izq of [false, true]) for (const k of U.piezas(['Urogenital region'], izq)) modos.delete(k); // no hace falta aquí y distrae
    for (const n of q.velo || []) for (const k of U.piezas([n], s.izq)) modos.set(k, VELO);
    for (const n of q.quita || []) for (const k of U.piezas([n], s.izq)) modos.delete(k);
    for (const r of [...(q.junto || []), ...(q.mira || [])])
      for (const k of claves(r, s.izq)) {
        archivos.add(T.capas[T.P[k >> 1].k].f);
        modos.set(k, OPACO);
        if (!q.mira?.includes(r) || (vivo && r[0] !== 'n')) tintes.delete(k);
        else tintes.set(k, r[0] === 'n' ? [NERVIO, 0.75] : [ROJO, { m: 0.55, h: 0.45 }[r[0]] || 0.8]);
      }
    return { archivos: [...archivos], modos, tintes };
  }

  // ─────────────────────── la postura y el gesto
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
    for (let i = P.length - 1; i--; ) P[i] = entero(P[i], P[i + 1]);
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
  /** lo que se desplaza un trozo suelto: { t: cm, g: grados, eje, c: centro del giro } → { q, t } */
  function aparte({ t = [0, 0, 0], g = 0, eje = [1, 0, 0], c }, p, k, espejo) {
    const R = entorno(
      qEje(uni(eje), g * k),
      c || p,
      t.map(x => x * k),
    );
    return espejo ? { q: [R.q[0], -R.q[1], -R.q[2], R.q[3]], t: enLado(R.t, true) } : R;
  }
  /** los daños de la ficha, para el visor; k: cuánto se ven, de 0 a 1 */
  function danos(s, k) {
    const D = de(s).dano;
    if (!D) return null;
    return D.filter(d => d.t).flatMap(d =>
      [d.en].flat().flatMap(r =>
        claves(r, s.izq).flatMap(clave => {
          const espejo = s.izq && !T.P[clave >> 1].par; // las que no tienen pareja se dibujan donde están
          return A.refs([clave]).map(ref => ({
            ...ref,
            tipo: d.t,
            p: enLado(d.p, espejo),
            r: d.r,
            h: d.h,
            n: d.n && enLado(uni(d.n), espejo),
            w: (d.w ?? 1) * k,
            sigue: d.sigue && A.M.esq.seg(d.sigue, s.izq ? 1 : 0),
            mueve: d.mueve && aparte(d.mueve, d.p, k, espejo),
          }));
        }),
      ),
    );
  }
  /** pone el cuerpo y las manos en un momento del gesto: 0 al empezar, 1 en la segunda postura… */
  function posa(s, t) {
    const q = de(s),
      G = s.gesto,
      i = Math.min(Math.floor(t), G.length - 1),
      P = apoya(q, t > i ? entre(G[i], G[i + 1], t - i) : G[i]),
      camilla = q.camilla === undefined ? BASES[q.base || 'de pie'][1] : q.camilla;
    A.M.postura(s.izq ? espejo(P) : P);
    const f = s.fin ? t / s.fin : 1, // las manos que golpean se acercan con el gesto, y la rotura llega al final
      [a, b] = q.rompe || [0.6, 1],
      M = q.manos?.map(m => (m.lejos ? { ...m, hondo: (m.hondo ?? 0.25) - m.lejos * (1 - f) } : m));
    A.M.ponDano(danos(s, s.fin ? suave(lim((f - a) / (b - a))) : 1));
    manos ??= new Manos(
      A.M.capas.find(c => c.nombre === 'piel'),
      T.rig,
      A.M.esq,
    );
    s.r = manos.pon({ ...q, manos: M, camilla, k: s.k }, s.izq);
    A.M.ponObjetos(s.r.malla);
  }
  /** dónde queda en la postura de ahora lo que se encuadra: una articulación, o { s: segmento, p: sitio en reposo } */
  const nudos = (q, izq) =>
    [q.en].flat().map(n => {
      const b = A.M.esq;
      if (!n.p) return b.punto(n, izq ? 1 : 0);
      return aplicar(b.G[b.seg(n.s, izq ? 1 : 0)], enLado(n.p, izq));
    });
  function mapa3d(s) {
    const q = de(s),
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
      minimo: q.cerca || 14,
      vista: { az: q.v[0], el: q.v[1] }, // la del lado derecho: la del izquierdo la saca quien la usa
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
    const q = de(s),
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
  /** botón para volver a ver el gesto, si lo hay */
  const repetir = s =>
    s.fin > 0 &&
    !A.quieto() &&
    A.herramienta('Repetir', 'repetir', () => {
      echa(s);
      A.M.sucio = true;
    });

  // ─────────────────────── nombres sobre la figura
  const llama = (r, q) => q.llama?.[r] || (r[0] === 'm' ? U.nombreMusculo(r.slice(2))[0] : T.nombre(U.pieza(r.slice(2)))),
    abre = (r, izq) => (r[0] === 'm' ? { musculo: r.slice(2).split('.')[0], izq } : { pieza: claves(r, izq)[0] >> 1, izq });
  /** dónde queda ahora un sitio de una pieza que se da en reposo */
  const cercanos = new Map();
  function sitio({ c, i, l }, p) {
    const k = [c.k, i, p].join();
    if (!cercanos.has(k)) {
      const { v0, nv } = c.piezas[i],
        { vtx, paso } = c.geo,
        u = new Uint16Array(vtx);
      let m = v0,
        d = 1e9;
      for (let v = v0; v < v0 + nv; v++) {
        const o = (v * paso) >> 1,
          e = (u[o] * 0.005 - 40 - p[0]) ** 2 + (u[o + 1] * 0.005 - 1 - p[1]) ** 2 + (u[o + 2] * 0.005 - 20 - p[2]) ** 2;
        if (e < d) {
          d = e;
          m = v;
        }
      }
      cercanos.set(k, m);
    }
    return A.M.vertice(c, cercanos.get(k), l);
  }
  function nombres(s, max) {
    s.blancos = [];
    if (s.anda) return [];
    const { M } = A,
      q = de(s),
      V = M.visibles(360).map(v => ({ v, k: T.en[v.c.nombre][v.i] * 2 + v.l })),
      R = [],
      hacia = l => (s.izq && l !== undefined ? 1 - l : l); // los datos dicen el lado del nombre en la figura derecha
    for (const [i, d] of (q.dano || []).entries()) {
      if (!d.txt) continue;
      const clave = claves([d.en].flat()[0], s.izq)[0],
        espejo = s.izq && !T.P[clave >> 1].par;
      R.push({
        clave: 'dano' + i,
        texto: d.txt,
        tono: 'falla',
        fuerte: true,
        p: sitio(A.refs([clave])[0], enLado(d.en2 || d.p, espejo)),
        lado: hacia(d.lado),
      });
    }
    (q.manos || []).forEach((m, i) => {
      if (m.txt)
        R.push({ clave: 'mano' + i, texto: m.txt, tono: 'mano', fuerte: true, p: s.r.manos[i].dorso, lado: hacia(m.lado) });
    });
    (q.flechas || []).forEach((f, i) => {
      if (f.txt)
        R.push({
          clave: 'flecha' + i,
          texto: f.txt,
          tono: f.de === 'paciente' ? 'fuerza' : 'mano',
          fuerte: true,
          p: s.r.flechas[i][f.e ? 1 : 0],
          lado: hacia(f.lado),
        });
    });
    (q.marcas || []).forEach((m, i) => {
      if (m.txt) R.push({ clave: 'marca' + i, texto: m.txt, tono: 'falla', fuerte: true, p: s.r.marcas[i], lado: hacia(m.lado) });
    });
    for (const r of [...(q.mira || []), ...(vivo ? q.junto || [] : [])]) {
      if (q.calla?.includes(r)) continue;
      const C = new Set(claves(r, s.izq)),
        suyas = V.filter(x => C.has(x.k)).map(x => x.v);
      if (!suyas.length) continue;
      const v = suyas.reduce((a, b) => (b.n > a.n ? b : a));
      R.push({
        clave: r,
        texto: llama(r, q),
        tono: r[0] === 'n' ? 'nervio' : vivo ? undefined : 'falla',
        fuerte: !vivo || q.mira?.includes(r),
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
        ...nudos(de(s), s.izq),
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
    if (de(s).mira?.some(m => claves(m, izq).includes(gi * 2 + r.l))) return { pieza: gi, izq };
    A.decir(T.nombre(gi));
    return null;
  }
  /** con la piel o sin ella */
  const compania = (s, repinta) =>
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
    ]);

  return { ve, mapa3d, paso, nombres, figura, toca, compania, claves, llama, abre, repetir };
}
