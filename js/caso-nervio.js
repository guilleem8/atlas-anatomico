// Lesiones de nervios y raíces en la figura y en la ficha. Los datos están en nervios.js; lo común a todos los casos, en clinica.js.
import { NERVIOS, TERRITORIOS, GRUPOS, DE_RAIZ } from './nervios.js';
import { enLado, aLaVista } from './mapa.js';
import { h, icono } from './interfaz.js';

const PARADO = [0.86, 0.11, 0.09], // músculos que se paran
  FLOJO = [0.98, 0.62, 0.22], // músculos que pierden fuerza
  NERVIO = [0.99, 0.8, 0.16],
  MUDO = [0.4, 0.45, 0.53], // ramas que se quedan sin señal
  DISCO = [0.86, 0.11, 0.09];
const minuscula = t => t[0].toLowerCase() + t.slice(1);
const breve = t => t.b || t.n.split(', ')[0]; // «Dorso de la mano, del lado del pulgar» → «Dorso de la mano»
const filtra = f => Object.fromEntries(Object.entries(TERRITORIOS).filter(([, z]) => f(z)));
const DE_NERVIO = filtra(z => !z.raiz),
  DE_RAICES = filtra(z => z.raiz);
const esRaiz = e => !!e.disco && !e.dos;

/** la lesión que mejor corresponde a una zona de la piel: aquella en la que se duerme esa y pocas más */
const casoDe = (() => {
  const R = {};
  for (const id in NERVIOS)
    NERVIOS[id].niveles.forEach((q, j) => {
      const n = q.piel?.length || 9;
      for (const z of [...(q.piel || []), ...(q.aveces || [])]) if (!(R[z]?.n <= n)) R[z] = { n, ref: `nervio-${id}-${j + 1}` };
    });
  return z => R[z]?.ref;
})();

export function casosDeNervio(A, U) {
  const { T } = A;

  // ─────────────────────── la figura
  /** lo que se ve antes de saber nada de la piel */
  function ve(s) {
    const { OPACO, VELO } = A,
      e = NERVIOS[s.id],
      q = e?.niveles[s.j],
      modos = new Map(),
      tintes = new Map(),
      pinta = (claves, color, fuerza) =>
        claves.forEach(k => {
          modos.set(k, OPACO);
          if (color) tintes.set(k, [color, fuerza]);
          else tintes.delete(k);
        });
    U.cuerpo(modos, tintes, !!q?.dentro, !q?.dentro && !s.sinPiel);
    if (q) {
      if (e.disco) {
        const V = e.disco.split('-').map(v => (v === 'S1' ? 'Sacrum' : 'Vertebra ' + v));
        pinta(U.piezas(V, s.izq)); // las dos vértebras, con su color
        pinta(U.piezas(['Intervertebral disc ' + e.disco], s.izq), DISCO, 0.8);
      }
      pinta(U.piezas(e.piezas, s.izq), NERVIO, 0.75);
      pinta(U.piezas(q.corta || [], s.izq), MUDO, 0.9);
      const lados = e.dos ? [false, true] : [s.izq];
      for (const izq of lados) {
        for (const r of q.flojea || []) pinta(U.musculo(r, izq), FLOJO, 0.8);
        for (const r of [...(q.falla || []), ...(q.clave || [])]) pinta(U.musculo(r, izq), PARADO, 0.86);
      }
      if (e.dos) U.piezas(['Sacrum', 'Vertebra L3', 'Vertebra L4', 'Vertebra L5'], false).forEach(k => modos.set(k, VELO));
    }
    return { archivos: ['huesos', 'musculos', 'nervios', 'sentidos', 'piel'], modos, tintes };
  }
  const zona = (s, piel, id, principal, izq = s.izq) => {
    const trazos = piel.trazos(TERRITORIOS[id], izq);
    return { id, principal, trazos, piel: piel.dentro(trazos), izq };
  };
  /** lo que va sobre la piel, dónde está la lesión y qué ha de caber en la vista */
  function mapa3d(s, piel) {
    const e = NERVIOS[s.id],
      q = e?.niveles[s.j],
      lados = e?.dos ? [false, true] : [s.izq],
      Z = q
        ? lados.flatMap(izq => [
            ...(q.piel || []).map(z => zona(s, piel, z, true, izq)),
            ...(q.aveces || []).map(z => zona(s, piel, z, false, izq)),
          ])
        : [...(s.zona ? [zona(s, piel, s.zona, true)] : []), ...raices(s, piel).map(z => zona(s, piel, z, false))],
      ver = s.sinPiel ? [] : Z;
    s.zonas = q?.dentro ? [] : ver;
    ver.sort((a, b) => b.principal - a.principal);
    const trazos = ver.flatMap(z => z.trazos),
      n = ver.filter(z => z.principal).flatMap(z => z.trazos).length;
    if (!q) {
      const P = Z.filter(z => z.principal || !s.zona).flatMap(z => z.piel);
      return { trazos, n, marcas: [], P: muestra(P, 300).map(x => x.p), Q: P, minimo: 90 };
    }
    // de cara ha de quedar sobre todo la piel dormida; después, los músculos que fallan y el sitio de la lesión
    const M = [...(q.falla || []), ...(q.clave || []), ...(q.flojea || [])],
      caras = U.caras(
        lados.flatMap(izq => M.flatMap(r => U.musculo(r, izq))),
        260,
      ),
      deZona = ver.flatMap(z => z.piel.map(x => ({ ...x, s: z.principal ? x.s : x.s * 0.25 }))),
      suma = L => L.reduce((t, x) => t + x.s, 0) || 1,
      p = enLado(q.p, s.izq),
      sitio = { p, n: piel.cara(p), velo: false },
      base = deZona.length ? suma(deZona) : 1,
      parte = (L, f) => {
        const t = suma(L);
        return L.map(x => ({ ...x, s: (x.s / t) * base * f, velo: false }));
      },
      punto = q.punto && !s.sinPiel && piel.sitio(enLado(q.punto, s.izq));
    s.punto = punto || null;
    const Q = [...deZona, ...parte(caras, deZona.length ? 0.45 : 1), { ...sitio, s: base * 0.12 }],
      P = [...muestra(deZona, 260), ...caras, sitio].map(x => x.p),
      c = [0, 1, 2].map(i => (Math.min(...P.map(x => x[i])) + Math.max(...P.map(x => x[i]))) / 2),
      radio = Math.max(...P.map(x => Math.hypot(...x.map((v, i) => v - c[i]))));
    return {
      trazos,
      n,
      P,
      Q,
      minimo: Math.min(62, Math.max(9, radio * 3.6)),
      vista: q.v && { az: q.v[0], el: q.v[1] },
      // los otros sitios se pueden tocar, menos los que caen encima del que se ve: a esos se va desde la ficha
      marcas: e.niveles.flatMap((x, j) =>
        j !== s.j && Math.hypot(...x.p.map((v, i) => v - q.p[i])) < Math.max(3, radio * 0.12)
          ? []
          : {
              p: x.p,
              texto: e.niveles.length > 1 ? String(j + 1) : '',
              activo: j === s.j,
              titulo: `${e.n}: ${x.c || x.d || 'dónde se aprieta'}`,
              al: () => A.irA({ caso: 'nervio-' + s.id, j, izq: s.izq }),
            },
      ),
    };
  }
  const muestra = (L, n) => L.filter((_, i) => i % Math.ceil(L.length / n) === 0);
  /** dermatomas que hay en el sitio tocado o, si se ha elegido una zona de la lista, los que ocupan buena parte de ella */
  function raices(s, piel) {
    if (s.raices || !s.zona) return s.raices || [];
    const C = {},
      Z = piel.dentro(piel.trazos(TERRITORIOS[s.zona]));
    let total = 0;
    for (const x of muestra(Z, 120)) {
      const r = piel.zonaEn(x.p, 0.3, DE_RAICES);
      total++;
      if (r) C[r] = (C[r] || 0) + 1;
    }
    return (s.raices = Object.keys(C)
      .filter(r => C[r] > total * 0.2)
      .sort((a, b) => C[b] - C[a]));
  }

  // ─────────────────────── nombres sobre la figura
  function nombres(s, max) {
    const { M } = A,
      ancho = Math.min(480, Math.max(240, Math.round(M.cw * 0.4))),
      q = NERVIOS[s.id]?.niveles[s.j],
      R = [];
    if (q) {
      const V = M.visibles(ancho).map(v => ({ v, k: T.en[v.c.nombre][v.i] * 2 + v.l }));
      const suyos = [];
      for (const [L, tono] of [
        [[...(q.falla || []), ...(q.clave || [])], 'falla'],
        [q.flojea || [], 'flojea'],
      ])
        for (const r of L) {
          const C = new Set(U.musculo(r, s.izq)),
            suyas = V.filter(x => C.has(x.k)).map(x => x.v),
            n = suyas.reduce((t, v) => t + v.n, 0);
          if (n < 0.0004) continue;
          const v = suyas.reduce((a, b) => (b.n > a.n ? b : a)),
            [texto, sub] = U.nombreMusculo(r);
          suyos.push({
            clave: r,
            texto,
            sub,
            tono,
            p: v.p,
            pieza: v,
            n: n * (tono === 'falla' ? 2 : 1),
            ir: { musculo: r.split('.')[0], izq: s.izq },
          });
        }
      suyos.sort((a, b) => b.n - a.n);
      R.push(...suyos.slice(0, max));
    }
    // la piel dormida: el nombre va al trozo de zona que está a la vista
    M.visibles(ancho, true);
    const deZonas = s.zonas
      .filter(z => z.izq === s.izq)
      .map(z => {
        const V = z.piel.filter(x => aLaVista(M, x)),
          total = z.piel.reduce((t, x) => t + x.s, 0),
          ve = V.reduce((t, x) => t + x.s, 0);
        if (ve < Math.min(1.2, total * 0.12)) return null;
        const c = [0, 1, 2].map(i => V.reduce((t, x) => t + x.p[i] * x.s, 0) / ve),
          e = x => Math.hypot(...x.p.map((y, i) => y - c[i])),
          t = TERRITORIOS[z.id];
        return {
          clave: z.id,
          texto: q ? breve(t) : t.de.split(' (')[0],
          sub: q ? (z.principal ? 'Piel dormida' : 'A veces dormida') : breve(t),
          tono: 'dormido',
          fuerte: z.principal,
          p: V.reduce((a, x) => (e(x) < e(a) ? x : a)).p,
          ir: !q && casoDe(z.id) ? { ...U.dato(casoDe(z.id)), izq: s.izq } : null,
        };
      })
      .filter(Boolean);
    if (s.punto && aLaVista(M, s.punto))
      deZonas.unshift({
        clave: 'punto',
        texto: 'Punto clave',
        sub: 'Para tocar y comparar',
        tono: 'dormido',
        fuerte: true,
        p: s.punto.p,
      });
    return [...deZonas.slice(0, 4), ...R].slice(0, max * 2);
  }

  // ─────────────────────── qué hay bajo el dedo
  function toca(s, x, y) {
    if (!s.id) {
      const p = A.pielBajo(x, y);
      if (!p) return null;
      const piel = A.piel(),
        z = piel.zonaEn(p, 1.5, DE_NERVIO),
        r = piel.zonaEn(p, 1.5, DE_RAICES);
      if (!z && !r)
        A.decir(
          Math.abs(p[0]) < 17 && p[1] > 92 && p[1] < 146
            ? 'En el tronco las raíces van por franjas: T4 a la altura del pezón y T10 a la del ombligo.'
            : 'Ahí no hay ninguna zona marcada. Prueba en la cara, un brazo o una pierna.',
        );
      return z || r ? { caso: 'nervio', zona: z, raices: r ? [r] : [], izq: p[0] > 0, toque: true } : null;
    }
    const r = A.M.senalar(x, y);
    if (!r) {
      const p = !s.sinPiel && A.pielBajo(x, y),
        q = NERVIOS[s.id].niveles[s.j],
        z =
          p &&
          A.piel().zonaEn(p, 0.3, Object.fromEntries([...(q.piel || []), ...(q.aveces || [])].map(k => [k, TERRITORIOS[k]])));
      if (z) A.decir('Piel dormida: ' + minuscula(TERRITORIOS[z].n));
      return null;
    }
    const gi = T.en[r.c.nombre][r.i],
      izq = T.izq(gi, r.l),
      d = T.deMusculo.get(gi);
    if (d) return { musculo: d.m.id, izq };
    if (T.P[gi].sys === 'nervios') return { pieza: gi, izq };
    A.decir(T.nombre(gi));
    return null;
  }
  function pista(s, x, y) {
    if (s.id) return undefined;
    const p = A.pielBajo(x, y),
      z = p && A.piel().zonaEn(p, 1.5, DE_NERVIO);
    return z ? TERRITORIOS[z].n : null;
  }

  // ─────────────────────── la ficha
  const mancha = (clase, texto) => h('h3', {}, h('i', { class: 'mancha dormida ' + clase }), texto);
  /** lista de músculos; si es larga, los que pasan de once van plegados */
  const apartado = (titulo, L, s, tono) => {
    if (!L?.length) return null;
    const unos = L.length > 12 ? L.slice(0, 10) : L,
      otros = L.slice(unos.length);
    return h(
      'section',
      {},
      h('h3', {}, titulo),
      U.musculos(unos, s.izq, tono),
      otros.length > 0 &&
        h('details', { class: 'mas' }, h('summary', {}, `Y ${otros.length} más`), U.musculos(otros, s.izq, tono)),
    );
  };
  function ficha(s, q) {
    if (!q) return fichaMapa(s);
    const e = NERVIOS[s.id],
      raiz = esRaiz(e),
      grupo = GRUPOS.find(g => g[0] === e.g)[1],
      extra = raiz ? DE_RAIZ[e.g] : null,
      lado = e.dos ? '' : s.izq ? 'lado izquierdo' : 'lado derecho';
    return [
      A.cabecera([raiz ? 'Lesión de una raíz' : 'Lesión de un nervio', grupo, lado], e.n, e.la),
      h(
        'section',
        {},
        e.niveles.length > 1 &&
          h(
            'div',
            { class: 'sitios', role: 'group', 'aria-label': 'Dónde está la lesión' },
            e.niveles.map((x, j) =>
              h(
                'button',
                { 'aria-pressed': String(j === s.j), onclick: () => A.irA({ caso: 'nervio-' + s.id, j, izq: s.izq }) },
                h('b', {}, j + 1),
                x.c,
              ),
            ),
          ),
        h('p', { class: 'grande' }, q.alias && h('strong', {}, q.alias + '. '), q.d ? `Lesión ${q.d}.` : e.r + '.'),
        q.d &&
          h(
            'p',
            { class: 'nota' },
            /^[CLTS]\d/.test(e.r) ? `Viene de ${/–/.test(e.r) ? 'las raíces' : 'la raíz'} ${e.r}.` : e.r + '.',
          ),
      ),
      q.urge && h('p', { class: 'aviso-pecho urge' }, q.urge),
      h('section', {}, h('h3', {}, 'Qué se nota'), h('p', {}, q.ve)),
      apartado(q.clave?.length > 1 ? 'Músculos que mejor la señalan' : 'Músculo que mejor la señala', q.clave, s, 'falla'),
      apartado('Músculos que fallan', q.falla, s, 'falla'),
      apartado(q.clave ? 'También pueden perder fuerza' : 'Músculos que pierden algo de fuerza', q.flojea, s, 'flojea'),
      apartado('Siguen bien', q.salva, s),
      q.matiz && h('p', { class: 'nota suelto' }, q.matiz),
      q.pierde && h('section', {}, h('h3', {}, 'Movimientos que cuestan'), U.movimientos(q.pierde, s.izq)),
      (q.piel || q.siente) &&
        h(
          'section',
          {},
          q.piel ? mancha('', 'Piel que se duerme') : h('h3', {}, 'Sensibilidad'),
          h('p', {}, q.siente || q.piel.map(z => TERRITORIOS[z].n).join('. ') + '.'),
          q.aveces && [mancha('a-puntos', 'A veces, también'), h('p', {}, q.aveces.map(z => TERRITORIOS[z].n).join('. ') + '.')],
          q.puntoD && h('p', { class: 'nota' }, `Punto clave: ${q.puntoD}.`),
        ),
      q.reflejo && h('section', {}, h('h3', {}, 'Reflejos'), h('p', {}, q.reflejo)),
      h(
        'section',
        {},
        h('h3', {}, 'Cómo comprobarlo'),
        h(
          'ol',
          { class: 'pasos' },
          q.prueba.map(t => h('li', {}, t)),
        ),
      ),
      A.siHay(U.exploran('nervio-' + s.id, s.izq), 'Míralo en la figura'),
      A.siHay(U.lesionan('nervio-' + s.id, s.izq), 'Lesiones relacionadas'),
      q.causas && h('section', {}, h('h3', {}, 'Por qué pasa'), h('p', {}, q.causas)),
      q.ojo &&
        h(
          'section',
          { class: 'ojo-con' },
          h('h3', {}, 'No lo confundas con'),
          q.ojo.map(([t, ref]) => [h('p', {}, t), ref && U.caso(ref, s.izq, ...titulo(ref))]),
        ),
      (e.nota || q.nota) && h('p', { class: 'nota suelto' }, e.nota || q.nota),
      extra && h('p', { class: 'nota suelto' }, extra.nota),
      !e.dos && h('section', {}, U.lados(s)),
      U.fuentes([...q.f, ...(extra?.f.filter(k => !q.f.includes(k)) || [])]),
      U.nota(),
      U.centrar(),
    ];
  }
  /** cómo se llama una lesión en los enlaces: [nervio, sitio y nombre propio]. ref: 'nervio-radial-2', o 'nervio-radial' si da igual el sitio */
  function titulo(ref) {
    const { caso, j } = U.dato(ref),
      e = NERVIOS[caso.slice(7)],
      q = e.niveles[j];
    return [e.n, e.niveles.length > 1 && ref === caso ? null : [q.c, q.alias].filter(Boolean).join(' · ')];
  }
  // de dónde salen las zonas del mapa
  const DEL_MAPA = [
    'rajendran2025',
    'sp-piel-brazo',
    'sp-piel-mano',
    'cheredath2021',
    'draghici2023',
    'draghici2024',
    'allam2018',
    'lee2008',
    'downs2011',
    'sp-dermatomas',
  ];
  const PARTES = [
    [
      'Brazo y mano',
      [
        'axilar',
        'radial-brazo',
        'radial-codo',
        'cutaneo-brazo',
        'radial-antebrazo',
        'musculocutaneo',
        'cutaneo-antebrazo',
        'radial-mano',
        'cubital-dorso',
        'mediano-palma',
        'mediano-dedos',
        'cubital-palma',
      ],
    ],
    [
      'Muslo, pierna y pie',
      [
        'femorocutaneo',
        'femoral',
        'obturador',
        'cutaneo-muslo',
        'peroneo-pierna',
        'safeno',
        'peroneo-dorso',
        'peroneo-espacio',
        'sural',
        'tibial-talon',
        'tibial-planta',
      ],
    ],
    ['Cara', ['v1', 'v2', 'v3']],
  ];
  function fichaMapa(s) {
    const zonas = L =>
        h(
          'div',
          { class: 'fichas' },
          L.map(z => h('button', { onclick: () => A.irA({ caso: 'nervio', zona: z, izq: s.izq }) }, TERRITORIOS[z].n)),
        ),
      sitio = z => {
        const { de, n, pieza, raiz } = TERRITORIOS[z],
          ref = casoDe(z);
        return ref
          ? U.caso(ref, s.izq, titulo(ref)[0], raiz ? n : titulo(ref)[1])
          : h(
              'button',
              { class: 'mov', onclick: () => A.irA({ pieza: U.pieza(pieza), izq: s.izq }) },
              icono('nervio'),
              h('span', {}, de, h('small', {}, n)),
            );
      };
    if (!s.zona && !s.raices?.length)
      return [
        A.cabecera(['Nervios y raíces'], '¿Dónde se te duerme?'),
        h(
          'section',
          {},
          h('p', { class: 'grande' }, 'Toca la zona en el cuerpo, o elígela aquí, y verás qué nervio y qué raíz la recogen.'),
        ),
        h(
          'section',
          { class: 'regiones' },
          PARTES.map(([n, L]) => h('details', {}, h('summary', {}, n), zonas(L))),
        ),
        h(
          'p',
          { class: 'nota suelto' },
          'En el tronco las raíces van por franjas: T4 a la altura del pezón y T10 a la del ombligo.',
        ),
        U.fuentes(DEL_MAPA),
        U.nota(),
      ];
    const R = s.listo ? s.raices || [] : [];
    return [
      A.cabecera(
        ['Dónde se te duerme', s.izq ? 'lado izquierdo' : 'lado derecho'],
        s.zona ? TERRITORIOS[s.zona].n : TERRITORIOS[R[0]].n,
      ),
      s.zona && h('section', {}, mancha('', 'El nervio que la recoge'), h('div', { class: 'lista-mov' }, sitio(s.zona))),
      R.length > 0 &&
        h(
          'section',
          {},
          mancha('a-puntos', R.length > 1 ? 'Las raíces que llegan ahí' : 'La raíz que llega ahí'),
          h('div', { class: 'lista-mov' }, R.map(sitio)),
        ),
      h(
        'section',
        {},
        h(
          'p',
          { class: 'nota' },
          'Para saber cuál de las dos es, mira en cada ficha qué músculos fallan. Los límites cambian de una persona a otra y las zonas vecinas se pisan.',
        ),
      ),
      h(
        'section',
        {},
        U.lados(s),
        h('button', { class: 'secundario', onclick: () => A.irA({ caso: 'nervio' }) }, 'Elegir otra zona'),
      ),
      U.fuentes(DEL_MAPA),
      U.nota(),
      U.centrar(),
    ];
  }

  // ─────────────────────── la lista del panel y los enlaces desde otras fichas
  const boton = id => {
    const e = NERVIOS[id],
      alias = e.niveles.length < 2 && e.niveles[0].alias;
    return h(
      'button',
      { class: 'mov', 'data-caso': 'nervio-' + id, onclick: () => A.irA({ caso: 'nervio-' + id }) },
      icono('nervio'),
      h('span', {}, e.n, alias && h('small', {}, alias)),
      e.niveles.length > 1 && h('small', { class: 'cuantos' }, e.niveles.length + ' sitios'),
    );
  };
  const lista = () => [
    h('p', { class: 'nota' }, 'Elige un nervio o una raíz y verás qué músculos fallan, qué piel se duerme y cómo se comprueba.'),
    h(
      'button',
      { class: 'secundario senala', onclick: () => A.irA({ caso: 'nervio' }) },
      icono('nervio'),
      'Buscar por dónde se duerme',
    ),
    A.arbol(
      GRUPOS.map(([g, n]) => [
        n,
        Object.keys(NERVIOS)
          .filter(id => NERVIOS[id].g === g)
          .map(boton),
      ]),
      'n-',
    ),
  ];
  /** lesiones que dejan sin fuerza un músculo: [ref de cada nervio o raíz], cada uno por el nivel más alto en el que falla */
  function deMusculo(id, izq) {
    const R = [];
    for (const n in NERVIOS) {
      const j = NERVIOS[n].niveles.findIndex(q => [...(q.falla || []), ...(q.clave || [])].some(r => r.split('.')[0] === id));
      if (j >= 0) R.push(`nervio-${n}` + (NERVIOS[n].niveles.length > 1 ? '-' + (j + 1) : ''));
    }
    return R.length
      ? h(
          'div',
          { class: 'lista-mov' },
          R.map(r => U.caso(r, izq, ...titulo(r))),
        )
      : null;
  }
  function dePieza(en, izq) {
    const id =
      Object.keys(NERVIOS).find(n => NERVIOS[n].piezas[0] === en) ||
      Object.keys(NERVIOS).find(n => NERVIOS[n].piezas.includes(en));
    if (!id) return null;
    const e = NERVIOS[id];
    return h(
      'div',
      { class: 'lista-mov' },
      e.niveles.map((q, j) => {
        const r = `nervio-${id}` + (e.niveles.length > 1 ? '-' + (j + 1) : '');
        return U.caso(r, izq, q.alias || q.c || e.n, q.alias && q.c);
      }),
    );
  }

  return {
    parte: 'nervios',
    icono: 'nervio',
    casos: NERVIOS,
    titulo,
    mapa: '¿Dónde se te duerme?',
    abre(s, d) {
      if (s.id) return;
      s.zona = TERRITORIOS[d.zona] ? d.zona : null;
      s.raices = d.raices || null;
      if (d.toque) s.desde = { az: A.camara.meta.az, el: A.camara.meta.el };
    },
    datos: s => (s.id ? {} : { zona: s.zona, raices: s.raices }),
    ve,
    mapa3d,
    nombres,
    toca,
    pista,
    ficha,
    lista,
    deMusculo,
    dePieza,
    /** los dos botones de debajo de la figura */
    compania(s, repinta) {
      const q = NERVIOS[s.id]?.niveles[s.j];
      if (!q || q.dentro || !(q.falla || q.clave || q.flojea) || !(q.piel || q.aveces)) return null;
      return [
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
    },
  };
}
