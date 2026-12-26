// Lesiones frecuentes: lo que cuenta cada ficha y su lista. La figura, en figura.js; las fichas, en lesiones.js;
// lo común a todos los casos, en clinica.js.
import { LESIONES as casos, GRUPOS_LESION as REGIONES } from './lesiones.js';
import { figuras } from './figura.js';
import { h, icono } from './interfaz.js';

export function casosDeLesion(A, U) {
  const { claves, llama, abre, repetir, ...figura } = figuras(A, U, s => casos[s.id].niveles[s.j], { vivo: true });

  // ─────────────────────── la ficha
  const parrafo = (t, x, ...mas) =>
    (x || mas.some(Boolean)) &&
    h(
      'section',
      {},
      h('h3', {}, t),
      [x || []].flat().map(p => h('p', {}, p)),
      ...mas,
    );
  const enlaces = (L, izq) =>
    L?.length > 0 &&
    h(
      'div',
      { class: 'lista-mov' },
      L.filter(U.dato).map(r => U.caso(r, izq, ...U.titulo(r))),
    );
  /** lo que se ve dañado, para abrir su ficha */
  const piezas = (L, izq, q) =>
    L?.length > 0 &&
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
    );
  function ficha(s, q) {
    const e = casos[s.id];
    return [
      A.cabecera(
        ['Lesiones', REGIONES.find(g => g[0] === e.g)[1], s.izq ? 'lado izquierdo' : 'lado derecho'],
        e.n,
        null,
        null,
        e.sub,
      ),
      h(
        'section',
        {},
        e.niveles.length > 1 &&
          h(
            'div',
            { class: 'sitios', role: 'group', 'aria-label': 'Cuál' },
            e.niveles.map((x, j) =>
              h(
                'button',
                { 'aria-pressed': String(j === s.j), onclick: () => A.irA({ caso: 'lesion-' + s.id, j, izq: s.izq }) },
                h('b', {}, j + 1),
                x.c,
              ),
            ),
          ),
        h('p', { class: 'grande' }, q.que),
      ),
      q.urge && h('p', { class: 'aviso-pecho urge' }, q.urge),
      parrafo('Cómo pasa', q.como),
      parrafo('Qué se nota', q.nota),
      parrafo('Cómo se comprueba', q.prueba, enlaces(q.ve, s.izq)),
      parrafo('Qué se suele hacer', q.trata),
      parrafo('Ojo', q.ojo),
      parrafo('No la confundas con', q.no, enlaces(q.otras, s.izq)),
      parrafo('Lo que se daña', null, piezas(q.mira, s.izq, q)),
      h('section', {}, U.lados(s)),
      U.fuentes(q.f),
      U.nota(),
      h('div', { class: 'herramientas' }, repetir(s), A.herramienta('Centrar', 'centrar', U.centra)),
    ];
  }
  /** cómo se llama una lesión en los enlaces: [nombre, y debajo su otro nombre]. ref: 'lesion-hernia-lumbar-2' */
  function titulo(ref) {
    const { caso, j } = U.dato(ref),
      e = casos[caso.slice(7)];
    return [e.n, ref === caso ? e.sub : e.niveles[j].c];
  }

  // ─────────────────────── la lista del panel y los enlaces desde otras fichas
  const lista = () => [
    h('p', { class: 'nota' }, 'Elige una lesión y verás qué se rompe, cómo pasa y qué se nota.'),
    A.arbol(
      REGIONES.map(([g, n]) => [
        n,
        Object.keys(casos)
          .filter(id => casos[id].g === g)
          .map(id =>
            h(
              'button',
              { class: 'mov', 'data-caso': 'lesion-' + id, onclick: () => A.irA({ caso: 'lesion-' + id }) },
              icono('lesion'),
              h('span', {}, casos[id].n, casos[id].sub && h('small', {}, casos[id].sub)),
            ),
          ),
      ]).filter(x => x[1].length),
      'l-',
    ),
  ];
  const salen = (izq, si) =>
    U.tanda(
      Object.keys(casos).filter(id => casos[id].niveles.some(si)),
      id => U.caso('lesion-' + id, izq, casos[id].n, casos[id].sub),
    );

  return {
    parte: 'lesiones',
    icono: 'lesion',
    casos,
    titulo,
    ...figura,
    ficha,
    lista,
    deMusculo: (id, izq) => salen(izq, q => q.mira?.some(r => r[0] === 'm' && r.slice(2).split('.')[0] === id)),
    dePieza: (en, izq) => salen(izq, q => q.mira?.some(r => r[0] !== 'm' && r.slice(2) === en)),
    /** las que llevan a otro caso o a uno de sus niveles. ref: 'explora-lachman', 'nervio-mediano' */
    deCaso: (ref, izq) => salen(izq, q => [...(q.ve || []), ...(q.otras || [])].some(r => r.replace(/-\d$/, '') === ref)),
  };
}
