// La parte clínica en la página. Un caso (la lesión de un nervio, por ejemplo) ocupa la ficha y la figura, como el examen.
// Aquí está lo común a todos; qué se dibuja y qué se cuenta en cada clase lo dice su archivo, como caso-nervio.js.
// El visor, la cámara y las fichas son de app.js, que los presta en A.
import { casosDeNervio } from './caso-nervio.js';
import { casosDeExploracion } from './caso-exploracion.js';
import { casosDeLesion } from './caso-lesion.js';
import { fuente } from './fuentes.js';
import { enLado, normalDe } from './mapa.js';
import { $, h, icono } from './interfaz.js';

const lim = (x, a, b) => Math.min(b, Math.max(a, x));

export function montarClinica(A) {
  const { E, L, T } = A;
  let s = null; // el caso abierto: { clase, id, j: nivel, izq y lo que añada su clase }

  // ─────────────────────── ayudas para las fichas y para la figura
  const enIngles = new Map(); // nombre en inglés → piezas
  T.P.forEach(p => {
    if (p.q) enIngles.set(p.q[2], [...(enIngles.get(p.q[2]) || []), p.gi]);
  });
  const U = {
    /** claves de unas piezas, por su nombre en inglés, en el lado del caso; las que ahí no existen se quedan fuera */
    piezas: (nombres, izq) => nombres.flatMap(n => (enIngles.get(n) || []).map(gi => T.clave(gi, izq)).filter(k => k !== null)),
    pieza: nombre => enIngles.get(nombre)?.[0],
    /** claves de un músculo o de una de sus partes: «id» o «id.parte» */
    musculo(ref, izq) {
      const [id, parte] = ref.split('.'),
        m = T.M[id];
      return T.claves(parte ? m.p.find(x => x[0] === parte)[2] : m.gis, izq);
    },
    nombreMusculo(ref) {
      const [id, parte] = ref.split('.'),
        m = T.M[id];
      return [m.n, parte ? m.p.find(x => x[0] === parte)[1].toLowerCase() : ''];
    },
    /** puntos repartidos por unas piezas, con hacia dónde mira ahí su superficie: { p, n, s } */
    caras(claves, n = 200) {
      const R = A.refs(claves),
        total = R.reduce((t, { c, i }) => t + c.piezas[i].nv, 0),
        paso = Math.max(1, Math.ceil(total / n)),
        P = [];
      for (const { c, i, l } of R) {
        const q = c.piezas[i];
        for (let v = q.v0; v < q.v0 + q.nv; v += paso) P.push({ p: A.M.vertice(c, v, l), n: normalDe(c, v, l === 1), s: 1 });
      }
      return P;
    },
    /** el cuerpo que acompaña a un caso: huesos en gris y piel translúcida o, si lo que importa queda dentro, huesos translúcidos */
    cuerpo(modos, tintes, dentro, piel = !dentro) {
      const { OPACO, VELO } = A;
      for (const p of T.P) {
        if (!p.q) continue;
        const f = T.capas[p.k].f,
          k = p.par ? [p.gi * 2, p.gi * 2 + 1] : [p.gi * 2];
        if (f === 'piel') {
          if (piel) k.forEach(x => modos.set(x, VELO));
        } else if (f === 'huesos') {
          if (p.sys === 'senos' || A.sinNariz(p.gi)) continue;
          for (const x of k) {
            modos.set(x, dentro ? VELO : OPACO);
            if (!dentro) tintes.set(x, ['gris', 0.66]);
          }
        } else if (f === 'sentidos' && T.grupos[p.q[3]][1] === 'Globo ocular') k.forEach(x => modos.set(x, OPACO));
      }
    },
    /** músculos en los que se puede tocar para abrir su ficha */
    musculos: (refs, izq, tono) =>
      h(
        'div',
        { class: 'fichas' },
        refs.map(r => {
          const [n, parte] = U.nombreMusculo(r);
          return h(
            'button',
            { onclick: () => A.irA({ musculo: r.split('.')[0], izq }) },
            tono && h('i', { class: 'punto', 'data-tono': tono }),
            parte ? `${n} (${parte})` : n,
          );
        }),
      ),
    movimientos: (ids, izq) =>
      h(
        'div',
        { class: 'fichas con-icono' },
        ids.map(id =>
          h(
            'button',
            { onclick: () => A.irA({ movimiento: id, lado: izq && T.V[id].lado ? 'izq' : undefined }) },
            icono('play'),
            T.V[id].n,
          ),
        ),
      ),
    /** cómo se llama un caso en los enlaces: [nombre, y debajo en pequeño] */
    titulo: ref => CLASES[lee(ref).clase].titulo(ref),
    /** un caso en el que se puede tocar para abrirlo; ref: 'nervio-radial-2' */
    caso(ref, izq, texto = nombre(dato(ref)), sub) {
      return h(
        'button',
        { class: 'mov', onclick: () => A.irA({ ...dato(ref), izq }) },
        icono(CLASES[lee(ref).clase].icono),
        h('span', {}, texto, sub && h('small', {}, sub)),
      );
    },
    /** enlaces a otros casos; si son muchos, a la vista solo los primeros. boton: ref → su botón */
    tanda(L, boton) {
      const botones = refs => h('div', { class: 'lista-mov' }, refs.map(boton)),
        unos = L.length > 7 ? 5 : L.length;
      return L.length
        ? [
            botones(L.slice(0, unos)),
            L.length > unos &&
              h('details', { class: 'mas' }, h('summary', {}, `Y ${L.length - unos} más`), botones(L.slice(unos))),
          ]
        : null;
    },
    fuentes: claves =>
      h(
        'details',
        { class: 'fuentes' },
        h('summary', {}, `Fuentes (${claves.length})`),
        h(
          'ul',
          {},
          claves.map(c => {
            const f = fuente(c);
            return h(
              'li',
              {},
              f.autores + ' ',
              h('a', { href: f.enlace, target: '_blank', rel: 'noopener', lang: 'en' }, f.titulo),
              `. ${f.donde}, ${f.ano}.`,
              f.resumen && ' Consultado solo el resumen.',
            );
          }),
        ),
      ),
    lados: d =>
      h(
        'div',
        { class: 'segmentos', role: 'group', 'aria-label': 'Lado del cuerpo' },
        [
          [false, 'Derecho'],
          [true, 'Izquierdo'],
        ].map(([izq, n]) =>
          h('button', { 'aria-pressed': String(!!d.izq === izq), onclick: () => A.irA({ ...datos(), izq }) }, n),
        ),
      ),
    nota: () => h('p', { class: 'nota libro' }, 'Es para estudiar. No sirve para diagnosticar ni para tratar a nadie.'),
  };
  const CLASES = { nervio: casosDeNervio(A, U), explora: casosDeExploracion(A, U), lesion: casosDeLesion(A, U) };

  // ─────────────────────── de qué caso se habla
  /** 'nervio-radial-2' → { clase, id, j }, o null si no existe; sin nada detrás de la clase, su mapa */
  function lee(ref) {
    const [, clase, resto] = String(ref).match(/^([a-z]+)(?:-(.+))?$/) || [],
      K = CLASES[clase];
    if (!K) return null;
    if (!resto) return K.mapa ? { clase, id: '', j: 0 } : null;
    if (K.casos[resto]) return { clase, id: resto, j: 0 };
    const [, id, n] = resto.match(/^(.+)-(\d)$/) || [];
    return K.casos[id]?.niveles[n - 1] ? { clase, id, j: n - 1 } : null;
  }
  const refDe = d => d.clase + (d.id && '-' + d.id),
    K = () => CLASES[s.clase],
    entrada = () => K().casos[s.id];
  /** lo mismo, como dato que se puede abrir con irA */
  function dato(ref) {
    const d = lee(ref);
    return d && { caso: refDe(d), j: d.j };
  }
  const nombre = d => {
    const q = lee(d.caso);
    return q.id ? CLASES[q.clase].casos[q.id].n : CLASES[q.clase].mapa;
  };
  const datos = () => ({ caso: refDe(s), j: s.j, izq: s.izq, sinPiel: !!s.sinPiel, ...K().datos?.(s) });
  /** el lado en el que sale un caso si no se pide ninguno: ¿el izquierdo? */
  const ladoDe = ref => {
    const r = lee(ref);
    return !!CLASES[r.clase].casos[r.id]?.izq;
  };
  U.dato = dato;
  U.exploran = (ref, izq) => CLASES.explora.deCaso(ref, izq);
  U.lesionan = (ref, izq) => CLASES.lesion.deCaso(ref, izq);

  // ─────────────────────── la escena
  let turno = 0;
  /** prepara lo que se dibuja; lo que depende de la piel espera a que esté bajada */
  function monta() {
    const v = K().ve(s),
      t = ++turno,
      faltan = v.archivos.filter(f => !L[f]);
    s.listo = false;
    escena.esc = { modos: v.modos, tintes: v.tintes, trazo: 0.45, tandas: 0.1 };
    A.camara.minimo = 7;
    A.M.ponObjetos(null);
    A.M.ponDano(null);
    A.M.postura({});
    A.rotulos.ponePuntos([]);
    if (!faltan.length) return completa();
    Promise.all(faltan.map(f => A.cargar(f, true))).then(
      () => {
        if (t !== turno || !s) return;
        completa();
        A.refrescar();
        A.pintarFicha(); // y con ella, la cámara
      },
      () => {}, // si no llega, la página ya avisa y deja reintentar
    );
  }
  function completa() {
    const m = K().mapa3d(s, A.piel()),
      izq = s.izq;
    s.listo = true;
    s.m = m;
    if (m.trazos.length) escena.esc.piel = { trazos: m.trazos, n: m.n, color: 'dormido' };
    A.rotulos.ponePuntos(m.marcas.map(q => ({ ...q, p: enLado(q.p, izq), n: A.piel().cara(enLado(q.p, izq)) })));
  }
  /** encuadra el caso; s.vista: desde dónde, si se ha pedido una en concreto · s.entero: con el cuerpo entero */
  function camara() {
    if (!s?.listo) return;
    const { P, Q, minimo, vista } = s.m;
    if (!P.length || s.entero) return A.camara.ir({ ...A.ENTERO, ...s.vista });
    A.camara.minimo = Math.min(7, minimo);
    A.camaraMapa(s, [refDe(s), s.j, !!s.sinPiel, ...Object.values(K().datos?.(s) || {})].join(), { P, Q, minimo, vista });
  }
  const escena = {
    tipo: 'clinica',
    esc: null,
    monta,
    datos: () => datos(),
    hash: () => refDe(s) + (entrada()?.niveles.length > 1 ? '-' + (s.j + 1) : ''),
    donde: () => 'caso-' + refDe(s),
    ficha: () => K().ficha(s, entrada()?.niveles[s.j]),
    alSalir() {
      turno++;
      s = null;
      A.M.ponDolor(null);
      A.M.ponObjetos(null);
      A.M.ponDano(null);
      A.M.postura({});
      A.rotulos.ponePuntos([]);
      A.rotulos.vaciar();
    },
    camara,
    /** ¿está en el lado contrario al que sale si no se pide ninguno? */
    otroLado: () => s.izq !== ladoDe(refDe(s)),
    /** ¿se ha pedido verlo desde otro sitio? */
    girada: () => !!(s.vista || s.entero),
    /** lo que se mueve solo, en cada fotograma; dice si aún se mueve */
    paso: dt => !!s?.listo && !!K().paso?.(s, dt),
    girar(vista) {
      s.vista = vista || { az: A.camara.meta.az, el: A.ENTERO.el };
      s.entero = !vista;
      camara();
    },
    calla: () => '',
    tecla: () => false,
    /** lo que se dice al pasar por encima, si no basta con el nombre de la pieza */
    pista: (x, y) => K().pista?.(s, x, y),
    compania: () => K().compania?.(s, repinta),
    tocar(x, y, doble) {
      if (doble || !s.listo) return;
      const d = K().toca(s, x, y);
      if (d) A.irA(d);
    },
    rotular() {
      const { M, rotulos } = A;
      if (!E.nombres || !s.listo) {
        rotulos.ocultar();
        rotulos.vaciar();
        return;
      }
      const z = A.zona(),
        max = lim(Math.floor((z.y1 - z.y0) / 42), 3, z.x1 - z.x0 < 520 ? 4 : 9);
      const it = K().nombres(s, max); // antes que la silueta: al buscarlos se mide lo que se ve
      rotulos.poner(it, z, K().figura?.(s, z) || M.silueta(z.y0, z.y1) || undefined);
    },
  };
  /** vuelve a dibujar el mismo caso tras cambiar algo suyo */
  function repinta() {
    s.vista = s.desde = null;
    s.entero = false;
    A.montarEscena();
    A.pintarModo();
    centrar();
  }
  function centrar() {
    s.vista = s.desde = null;
    s.entero = false;
    camara();
  }
  U.centra = centrar;
  U.centrar = () => h('div', { class: 'herramientas' }, A.herramienta('Centrar', 'centrar', centrar));

  /** abre un caso. d: { caso: 'nervio-radial', j: nivel, izq } y lo que añada su clase */
  function abrir(d, { atras = false } = {}) {
    const r = lee(d.caso);
    if (!r) return;
    const antes = s;
    if (!atras) A.apilar(d);
    const nuevo = {
      ...r,
      j: lim(d.j ?? r.j, 0, (CLASES[r.clase].casos[r.id]?.niveles.length || 1) - 1),
      izq: !!(d.izq ?? ladoDe(d.caso)),
    };
    CLASES[r.clase].abre?.(nuevo, d);
    nuevo.sinPiel = d.sinPiel ?? !!(antes && refDe(antes) === refDe(nuevo) && antes.sinPiel);
    A.pestana('clinica', CLASES[r.clase].parte);
    s = nuevo;
    A.camara.suelta = false; // aunque se haya girado la figura, un caso se abre con su vista
    A.ponEscena(escena);
  }
  const lista = c => $(`p-${c.parte}`).replaceChildren(...c.lista());
  /** la lista de exploración ha pasado a pruebas, a fuerza o a palpar */
  U.relista = () => {
    lista(CLASES.explora);
    A.pintarSalientes();
  };
  return {
    abrir,
    nombre,
    /** ¿existe ese caso? */
    vale: ref => !!lee(ref),
    dato,
    ladoDe,
    /** pinta en el panel la lista de cada clase */
    listas: () => Object.values(CLASES).forEach(lista),
    /** lesiones que dejan sin fuerza un músculo, y las de una pieza de nervio: secciones para sus fichas */
    deMusculo: (id, izq) => CLASES.nervio.deMusculo(id, izq),
    dePieza: (en, izq) => CLASES.nervio.dePieza(en, izq),
    /** cómo se explora un músculo o cualquier otra pieza: enlaces para sus fichas */
    exploraMusculo: (id, izq) => CLASES.explora.deMusculo(id, izq),
    exploraPieza: (en, izq) => CLASES.explora.dePieza(en, izq),
    /** lesiones frecuentes de un músculo o de cualquier otra pieza: enlaces para sus fichas */
    lesionaMusculo: (id, izq) => CLASES.lesion.deMusculo(id, izq),
    lesionaPieza: (en, izq) => CLASES.lesion.dePieza(en, izq),
    icono: ref => CLASES[lee(ref).clase].icono,
    get abierto() {
      return E.escena === escena ? refDe(s) : null;
    },
  };
}
