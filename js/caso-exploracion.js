// Exploración física: lo que cuenta cada ficha y su lista. La figura, en figura.js; las fichas, en exploracion.js;
// lo común a todos los casos, en clinica.js.
import { EXPLORACION as casos, REGIONES, TIPOS } from './exploracion.js';
import { figuras } from './figura.js';
import { h, icono } from './interfaz.js';

export function casosDeExploracion(A, U) {
  const { claves, llama, abre, repetir, ...figura } = figuras(A, U, s => casos[s.id].niveles[s.j]);
  let tipo = 'prueba';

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
      A.siHay(U.lesionan('explora-' + s.id, s.izq), 'Lesiones en las que ayuda'),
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
      h('div', { class: 'herramientas' }, repetir(s), A.herramienta('Centrar', 'centrar', U.centra)),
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
    const L = orden.flatMap(k => Object.keys(casos).filter(id => casos[id].k === k && casos[id].niveles.some(si)));
    return U.tanda(L, id => {
      const e = casos[id];
      return U.caso('explora-' + id, izq, e.n, [TIPOS.find(t => t[0] === e.k)[4], e.sub].filter(Boolean).join(' · '));
    });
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
    ...figura,
    ficha,
    lista,
    deMusculo,
    dePieza,
    deCaso,
  };
}
