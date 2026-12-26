// El examen en la página: cómo se elige, qué se dibuja en cada pregunta y cómo se contesta.
// Qué se pregunta lo decide examen.js; el visor, la cámara y las fichas son de app.js, que los presta en A.
import { OPACO, VELO } from './motor.js';
import { LAMINAS, clavesDe } from './laminas.js';
import * as X from './examen.js';
import { $, h, icono } from './interfaz.js';

const AMBAR = [0.99, 0.72, 0.16], // lo que se señala
  BIEN = [0.1, 0.62, 0.4],
  MAL = [0.5, 0.26, 0.76],
  VASOS = /^(arterias|venas)$/;
const GUARDADO = 'atlas-examen',
  FIGURA = 0.72; // parte del ancho libre que ocupa la figura
const lim = (x, a, b) => Math.min(b, Math.max(a, x)),
  lejos = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const LAM = new Map(LAMINAS.map(l => [l.id, l]));

// ───────────────────────── lo que se recuerda de una visita a otra, si el navegador deja
function leer() {
  try {
    const d = JSON.parse(localStorage.getItem(GUARDADO));
    return d?.v === 1 ? d : {};
  } catch {
    return {};
  }
}
function guardar(d) {
  try {
    localStorage.setItem(GUARDADO, JSON.stringify({ v: 1, ...d }));
  } catch {
    /* sin memoria, el examen funciona igual */
  }
}

export function montarAula(A) {
  const { E, L, T } = A;
  const op = { zona: 'todo', temas: ['musculos', 'huesos', 'nervios'], tipos: X.TIPOS.map(t => t.id) };
  let fallos = null; // recetas de lo fallado otras veces
  let ex = null, // la ronda en marcha
    fase = 'elige', // elige · busca: se prepara la pregunta · pide · dicha: ya contestada · fin
    q = null, // la pregunta
    elegida = null, // lo tocado y aún sin comprobar: { id, n, gi, izq, claves } o, en una parte de un hueso, lo que da huesoTocado
    dada = null, // la respuesta: { bien, op, toque, otra }
    girada = null, // otro lado desde el que se ha pedido mirar
    error = false,
    vacio = false, // con lo elegido no sale ninguna pregunta
    turno = 0;

  // ─────────────────────── recuerdo
  function recordar() {
    if (fallos) return;
    const d = leer(),
      de = (L, V) => Array.isArray(L) && L.filter(x => V.some(v => v.id === x));
    if (X.ZONAS.some(z => z.id === d.zona)) op.zona = d.zona;
    for (const [k, V] of [
      ['temas', X.TEMAS],
      ['tipos', X.TIPOS],
    ])
      if (de(d[k], V)?.length) op[k] = de(d[k], V);
    // una receta de antes puede no servir ya, si han cambiado las láminas o los textos
    fallos = (Array.isArray(d.fallos) ? d.fallos : []).filter(r => {
      try {
        return X.TIPOS.some(t => t.id === r.t) && !!X.crear(r, T);
      } catch {
        return false;
      }
    });
  }
  const guarda = () =>
    guardar({ zona: op.zona.startsWith('lamina-') ? 'todo' : op.zona, temas: op.temas, tipos: op.tipos, fallos });
  const misma = (a, b) => a.t === b.t && a.c === b.c && (a.l || '') === (b.l || '') && (a.x || '') === (b.x || '');
  /** lo fallado se guarda para otro día y se olvida cuando se acierta a la primera */
  function anotar(bien) {
    if (q.repaso) return;
    fallos = fallos.filter(r => !misma(r, q.r));
    if (!bien) fallos.push({ ...q.r, z: zonaDe(q) });
    if (fallos.length > 200) fallos.shift();
    guarda();
  }

  // ─────────────────────── piezas de una lámina
  const zonaDe = q => q.r.z || ex.zona;
  const archivos = claves => claves.map(k => T.capas[T.P[k >> 1].k].f);
  const traer = F => Promise.all([...new Set(F)].map(f => L[f] || A.cargar(f, true)));
  const conNariz = S => new Set([...S].filter(k => !A.sinNariz(k >> 1)));
  /** lo que sale en una lámina: { ver, con, velo, foco } */
  function montaje(l, zona) {
    const c = clavesDe(l, T.P),
      foco = [...conNariz(c.foco)],
      dentro = foco.filter(k => X.enZona(zona, [k], T));
    return { ver: conNariz(c.ver), con: conNariz(c.con), velo: conNariz(c.velo), foco: dentro.length ? dentro : foco };
  }
  const modosDe = a =>
    new Map([...[...a.velo].map(k => [k, VELO]), ...[...a.con].map(k => [k, OPACO]), ...[...a.ver].map(k => [k, OPACO])]);
  const encuadre = (a, l, vista, libre) =>
    A.camaraPara(a.foco, vista || { az: l.v[0], el: l.v[1] }, l.aire, FIGURA, libre || A.margen);
  const enLado = (claves, izq) => claves.filter(k => T.P[k >> 1].lado === 0 || T.izq(k >> 1, k & 1) === izq);

  const visto = new Map();
  /** qué se ve de una lámina en esta pantalla y desde su punto de vista. claves: clave → superficie · puntos: clave → un punto
   *  suyo que esté a la vista · cosas: id → superficie · asoma(id): qué parte suya no queda detrás de otras · partes, sitios:
   *  las de los huesos que se pueden señalar */
  async function ver(l, { zona }) {
    const a = montaje(l, zona);
    await traer(archivos([...a.ver, ...a.con, ...a.velo]));
    const { M } = A,
      libre = { ...A.margen };
    if (A.hojas()) libre.b = Math.round(M.ch * 0.42); // la hoja cambia de alto con cada pregunta: se cuenta con una mediana
    const id = [l.id, zona, M.cw, M.ch, ...Object.values(libre), E.sis.cartilagos].join();
    if (visto.has(id)) return visto.get(id);
    const [claves, puntos, sitios] = A.deProbatura(
      () => A.pintarEscena({ modos: modosDe(a) }),
      () => encuadre(a, l, null, libre),
      libre,
      () => {
        const V = M.visibles(360),
          dentro = p => {
            const [x, y] = M.proyectar(p);
            return (
              x * M.cw > libre.l + 8 && x * M.cw < M.cw - libre.r - 8 && y * M.ch > libre.t + 8 && y * M.ch < M.ch - libre.b - 8
            );
          };
        return [
          new Map(M.superficies(libre).map(v => [T.en[v.c.nombre][v.i] * 2 + v.l, v.s])),
          new Map(V.map(v => [T.en[v.c.nombre][v.i] * 2 + v.l, v.p])),
          l.partes ? A.partesDeLamina(l.partes, 99, a).filter(s => dentro(s.p)) : [],
        ];
      },
    );
    const cosas = new Map();
    for (const c of X.cosasDe(l, T).values())
      cosas.set(c.id, Math.max(...[false, true].map(izq => superficie(enLado(c.claves, izq), claves))));
    /** ¿qué parte de una cosa está a la vista, y no detrás de otras? */
    const asoma = id => {
      const c = mejorLado(X.cosasDe(l, T).get(id), claves);
      return A.deProbatura(
        () => A.pintarEscena({ modos: modosDe(a) }),
        () => encuadre(a, l, null, libre),
        libre,
        () => {
          const { vista, sola } = M.medir({}, A.refs(c), 200);
          return vista / Math.max(1, sola);
        },
      );
    };
    const v = { a, claves, puntos, cosas, asoma, partes: sitios.map(s => s.nombre), sitios };
    if (visto.size > 60) visto.clear();
    visto.set(id, v);
    return v;
  }
  const superficie = (claves, S) => claves.reduce((t, k) => t + (S.get(k) || 0), 0);
  /** claves de una cosa en el lado en el que más se ve */
  function mejorLado(c, S = q.visto.claves) {
    const [der, izq] = [false, true].map(i => enLado(c.claves, i));
    return superficie(izq, S) > superficie(der, S) ? izq : der;
  }
  const cosaCon = n => [...X.cosasDe(LAM.get(q.r.l), T).values()].find(c => c.n === n);

  // ─────────────────────── la ronda
  function abrir(zona) {
    recordar();
    if (E.escena === escena && fase !== 'fin' && !zona) return A.subirHoja();
    if (zona) op.zona = zona;
    fase = 'elige';
    turno++;
    entrar(true);
  }
  /** apila: desde el examen se podrá volver a la ficha que había */
  function entrar(apila) {
    if (apila && E.escena !== escena) A.apilar({ examen: true });
    A.ponEscena(escena);
    enfocarFicha();
  }
  /** vuelve al examen tal como estaba */
  function seguir() {
    if (!ex) return abrir();
    if (fase === 'elige') fase = q ? (dada ? 'dicha' : 'pide') : 'busca';
    entrar();
    if (fase === 'busca') pasar();
  }
  function empezar(d) {
    recordar();
    ex = new X.Examen(T, d);
    q = null;
    fase = 'busca';
    if (E.escena !== escena) entrar(true);
    pasar();
  }
  const deLamina = id => {
    op.zona = 'lamina-' + id;
    empezar({ zona: op.zona, temas: [...X.temasDe(op.zona, T)], tipos: X.TIPOS.map(t => t.id) });
  };
  const repasar = L => empezar({ recetas: L, repaso: true });

  /** la pregunta que toca, con todo lo que hace falta para dibujarla. Si se deja a medias, la misma búsqueda vale para luego */
  async function traerPregunta(e) {
    if (e.lista === undefined) {
      e.buscando ??= e
        .siguiente(ver)
        .then(x => {
          e.lista = x;
        })
        .finally(() => {
          e.buscando = null;
        });
      await e.buscando;
    }
    if (e.lista) await preparar(e.lista);
    return e.lista;
  }
  /** pasa a la pregunta siguiente */
  async function pasar() {
    const yo = ++turno,
      e = ex;
    error = false;
    fase = 'busca';
    const tarda = setTimeout(() => turno === yo && mostrar(), 250); // si va rápido, ni se nota
    let nueva;
    try {
      nueva = await traerPregunta(e);
    } catch (x) {
      console.error(x);
      error = true;
    }
    clearTimeout(tarda);
    if (turno !== yo) return;
    if (error) return mostrar();
    e.lista = undefined;
    [q, elegida, dada, girada] = [nueva, null, null, null];
    fase = q ? 'pide' : 'fin';
    if (!q && !ex.hechas.length) {
      ex = null;
      fase = 'elige';
      vacio = true;
    }
    A.camara.suelta = false;
    A.montarEscena();
    enfocarFicha();
  }
  /** repinta la ficha sin tocar la figura */
  function mostrar() {
    const f = $('ficha'),
      a = f.contains(document.activeElement) && document.activeElement.dataset.k;
    A.pintarFicha();
    if (a) f.querySelector(`[data-k="${a}"]`)?.focus({ preventScroll: true });
  }
  /** el foco del teclado sigue a la ficha, que se ha cambiado entera */
  function enfocarFicha() {
    const f = $('ficha'),
      a = document.activeElement;
    if (a && a !== document.body && !f.contains(a) && !['b-examen', 'lienzo'].includes(a.id)) return;
    if (a?.id === 'lienzo' && fase !== 'elige') return;
    (fase === 'dicha' ? f.querySelector('.pie .principal') : f.querySelector('h2'))?.focus({ preventScroll: true });
  }
  function contestar(d) {
    if (fase !== 'pide') return;
    dada = d;
    fase = 'dicha';
    ex.responder(d.bien);
    anotar(d.bien);
    if (!elegida || !aLaVista()) A.camara.suelta = false; // si se ha girado y la respuesta queda detrás, se vuelve a la vista inicial
    A.montarEscena();
    enfocarFicha();
  }
  /** ¿se ve ahora mismo lo que había que tocar? */
  function aLaVista() {
    const M = leerPantalla();
    if (q.parte) return !!q.sitio && !M.tapado(q.sitio.p);
    const S = new Map(M.superficies(A.margen).map(v => [T.en[v.c.nombre][v.i] * 2 + v.l, v.s]));
    return superficie(buenas(), S) > 60;
  }
  const opcion = o => contestar({ bien: o.ok, op: o });
  const nose = () => contestar({ bien: false });

  // ─────────────────────── lo que hace falta para dibujar cada pregunta
  const sujeto = id => ({ musculo: id, izq: false, claves: T.claves(T.M[id].gis, false) });
  async function preparar(q) {
    const situar = s => {
      q.sitio = s;
      if (s) q.ficha = { pieza: s.gi, izq: s.izq, accidente: s.accidente };
    };
    if (q.r.l) {
      const l = LAM.get(q.r.l);
      q.visto = await ver(l, { zona: zonaDe(q) });
      if (q.parte) situar(q.visto.sitios.find(s => s.nombre === q.parte) || sitioDe(q, l));
      return;
    }
    const m = T.M[q.musculo],
      s = (q.s = sujeto(m.id)),
      F = ['huesos', 'musculos'];
    if (q.t === 'nervio') {
      q.nervios = T.claves(q.nervio || [], false);
      F.push(...archivos(q.nervios));
    }
    if (q.t === 'sujecion') {
      q.zonas = m.x.map(gis => T.claves(gis, false));
      F.push(...archivos(q.zonas.flat()));
    }
    if (q.r.x === 'gesto') {
      // al contestar, se ve el movimiento que más depende de él
      const suyos = (T.movs[m.id] || []).filter(o => o.v.r !== 'gestos');
      q.muestra = (suyos.find(o => o.papel === 'ag') || suyos.find(o => o.papel === 'si'))?.v.id;
    }
    const { claves } = A.compania(s);
    await traer([...F, ...archivos([...claves, ...A.tendones(s)])]);
    // desde dónde se mira: el lado en el que menos lo tapan sus huesos, o el nervio si se pregunta por él
    const v = q.t === 'nervio' && q.inversa ? { pieza: q.nervios[0] >> 1 } : s,
      suyas = v === s ? [...s.claves, ...A.tendones(s)] : q.nervios;
    q.vista = A.deProbatura(
      () => A.pintarEscena({ modos: new Map([...claves, ...suyas].map(k => [k, OPACO])) }),
      () => A.camara.cam,
      A.margen,
      () => A.vistaBuena(v, suyas, A.esferaDe(suyas)),
    );
  }
  /** una parte que ahora no queda a la vista (otra pantalla, otro encuadre): su sitio, aunque haya que girar para verlo */
  function sitioDe(q, l) {
    const [, hueso] = l.partes.find(x => Array.isArray(x) && x[0] === q.parte) || [],
      s = q.visto.a.partes.find(p => p.n.startsWith(q.parte) && (!hueso || hueso.test(T.P[p.pieza].q[2])));
    return s && { nombre: q.parte, p: s.p, gi: s.pieza, izq: s.izq, accidente: s.j };
  }
  /** el movimiento que se ve, si lo hay, con los músculos que se enseñan */
  function movimiento() {
    if (q.t !== 'funcion') return null;
    const dicha = fase === 'dicha',
      id = q.mov || (dicha && q.muestra);
    if (!id || (!q.inversa && !dicha)) return null;
    return [T.V[id], r => dicha && r.id === q.musculo && (!q.porcion || !r.parte || r.parte === q.porcion)];
  }
  /** lo que se dibuja: modos, tintes y bordes, como los pide pintarEscena */
  function figura() {
    const dicha = fase === 'dicha',
      modos = new Map(),
      tintes = new Map(),
      marco = [],
      pon = (claves, m, color, fuerza = 0.66) => {
        for (const k of claves) {
          if (A.sinNariz(k >> 1)) continue;
          modos.set(k, m);
          if (color) tintes.set(k, [color, fuerza]);
          else tintes.delete(k);
        }
      },
      senala = (claves, color, fino) => {
        const K = claves.filter(k => modos.has(k));
        for (const k of K) {
          modos.set(k, OPACO);
          tintes.set(k, [color, fino ? 1 : 0.93]);
        }
        if (!fino) marco.push(...K); // en algo tan fino, el borde se comería el color
      };
    if (q.r.l) {
      for (const [k, m] of modosDe(q.visto.a)) modos.set(k, m);
      if (q.parte) return { modos };
      const nervio = esNervio(),
        fino = nervio || VASOS.test(T.P[buenas()[0] >> 1].sys);
      // un nervio o un vaso se pierde entre los demás: los otros nervios se quedan en transparente y los otros vasos, en gris
      if (fino && (dicha || q.t === 'nombre'))
        for (const [k, m] of modos) {
          if (m !== OPACO) continue;
          if (nervio && T.P[k >> 1].sys === 'nervios') modos.set(k, VELO);
          else if (!nervio && VASOS.test(T.P[k >> 1].sys)) tintes.set(k, [A.gris, 0.72]);
        }
      if (dicha) {
        if (!dada.bien) senala(malas(), MAL, fino);
        senala(buenas(), BIEN, fino);
      } else senala(q.t === 'nombre' ? buenas() : elegida?.claves || [], AMBAR, fino);
      return { modos, tintes, marco };
    }
    const m = T.M[q.musculo],
      { s } = q,
      c = A.compania(s),
      huesos = velo => pon(c.claves, velo || c.velo ? VELO : OPACO, velo || c.velo ? null : A.gris),
      musculo = (id, ...x) => {
        const o = id === m.id ? s : sujeto(id);
        pon([...A.tendones(o), ...o.claves], ...x);
        return o.claves;
      };
    if (q.t === 'nervio' && q.inversa) {
      pon(esqueleto(), VELO);
      pon(q.nervios, OPACO, AMBAR, 0.8);
      if (dicha) {
        if (dada.op && !dada.bien) marco.push(...musculo(dada.op.musculo, OPACO, MAL, 0.93));
        marco.push(...musculo(m.id, OPACO, BIEN, 0.93));
      }
      return { modos, tintes, marco };
    }
    if (q.t === 'nervio' && dicha && q.nervios.length) {
      huesos(true);
      musculo(m.id, VELO);
      pon(q.nervios, OPACO, AMBAR, 0.8);
      return { modos, tintes };
    }
    if (q.t === 'sujecion' && !dicha) {
      musculo(m.id, OPACO); // solo: con los huesos al lado se vería la respuesta
      return { modos, solo: 1 };
    }
    huesos(false);
    if (q.t === 'sujecion') {
      musculo(m.id, VELO);
      pon(q.zonas.flat(), OPACO);
      return { modos, tintes };
    }
    marco.push(...musculo(m.id, OPACO));
    if (q.porcion) {
      marco.length = 0;
      senala(T.claves(m.p.find(p => p[0] === q.porcion)[2], false), AMBAR);
    }
    return { modos, tintes, marco };
  }
  /** los huesos del centro y los del lado derecho */
  const esqueleto = () => T.en.huesos.filter(gi => T.P[gi].sys !== 'senos' && T.P[gi].lado !== 2).map(gi => gi * 2);
  const esNervio = () => T.P[buenas()[0] >> 1].sys === 'nervios';
  /** en una lámina, la respuesta y lo que se ha señalado por error */
  function buenas() {
    const c = X.cosasDe(LAM.get(q.r.l), T).get(q.r.c);
    if (dada?.bien && elegida?.claves) return elegida.claves;
    return mejorLado(c);
  }
  function malas() {
    if (dada.toque) return dada.toque.claves || [];
    const c = dada.op && cosaCon(dada.op.n);
    return c ? mejorLado(c).filter(k => q.visto.claves.get(k) > 20) : [];
  }

  // ─────────────────────── cámara
  /** se acerca a un punto sin perder de vista el resto: f es la parte de la distancia que queda */
  const acercar = (v, [x, y, z], f) => {
    const k = 1 - f * f;
    return { ...v, dist: v.dist * f, x: v.x + (x - v.x) * k, y: v.y + (y - v.y) * k, z: v.z + (z - v.z) * k };
  };
  /** la vista de la lámina, acercada a unas piezas suyas */
  function deCerca(v, claves) {
    const c = A.camaraPara(claves, v, 1, FIGURA);
    if (!c) return v;
    const { sys } = T.P[claves[0] >> 1],
      nervio = sys === 'nervios';
    let f = lim((c.dist * (nervio ? 1.7 : 2.4)) / v.dist, nervio ? 0.2 : 0.3, 1), // con más o menos sitio alrededor
      p = [c.x, c.y, c.z];
    // un nervio o un vaso largo, visto entero, sería un hilo: se mira de cerca un trozo, a tantos píxeles por centímetro
    A.M.matrices(A.M.cw, A.M.ch);
    const tope = A.M.escala / (nervio ? 14 : VASOS.test(sys) ? 11 : 0) / v.dist,
      S = q.visto;
    if (f > tope) {
      const k = claves.reduce((a, b) => ((S.claves.get(b) || 0) > (S.claves.get(a) || 0) ? b : a));
      f = tope;
      p = S.puntos.get(k) || p;
    }
    return { ...acercar(v, p, f), minimo: c.minimo };
  }
  function vistaActual() {
    if (q.r.l) {
      const v = encuadre(q.visto.a, LAM.get(q.r.l), girada);
      if (q.t !== 'nombre') return v;
      if (q.parte) return q.sitio ? acercar(v, q.sitio.p, 0.66) : v;
      return deCerca(v, mejorLado(X.cosasDe(LAM.get(q.r.l), T).get(q.r.c)));
    }
    const nervio = q.t === 'nervio' && q.inversa,
      claves = nervio ? q.nervios : [...q.s.claves, ...A.tendones(q.s)],
      dicha = fase === 'dicha',
      todo = nervio && dicha ? [...claves, ...q.s.claves] : claves,
      aire = q.t === 'sujecion' ? 1.1 : q.t === 'nervio' && dicha && !nervio ? 1.7 : 1.3; // con sitio para ver llegar el nervio
    return A.camaraPara(todo, girada || { az: q.vista.az, el: q.vista.el }, aire, FIGURA);
  }
  function camara() {
    const v = vistaActual();
    if (!v) return;
    A.camara.minimo = Math.min(7, v.minimo);
    A.camara.ir(v);
  }

  // ─────────────────────── nombres sobre la figura
  /** qué lleva nombre después de contestar: { claves, texto, tono, ir } */
  function carteles() {
    if (q.parte) return [];
    if (q.r.l) {
      const L = [{ claves: buenas(), texto: q.bien, tono: 'bien', ir: q.ficha }];
      if (!dada.bien && malas().length) L.push({ claves: malas(), texto: dada.toque?.n || dada.op.n, tono: 'mal' });
      return L;
    }
    if (q.t === 'nervio' && q.inversa) {
      const L = [{ claves: q.s.claves, texto: q.bien, tono: 'bien', ir: q.ficha }];
      if (dada.op && !dada.bien) L.push({ claves: sujeto(dada.op.musculo).claves, texto: dada.op.n, tono: 'mal' });
      return L;
    }
    if (q.t === 'nervio') {
      const N = new Map();
      for (const k of q.nervios) N.set(T.P[k >> 1].n, [...(N.get(T.P[k >> 1].n) || []), k]);
      return [...N].slice(0, 3).map(([texto, claves]) => ({ claves, texto, tono: 'bien', ir: { pieza: claves[0] >> 1 } }));
    }
    return [];
  }
  function rotular() {
    if (E.mov) return A.rotularMovimiento();
    const { M, rotulos } = A,
      L = fase === 'dicha' ? carteles() : [],
      it = fase === 'dicha' && q.t === 'sujecion' ? A.extremos(q.s).map(x => ({ ...x, elegido: true })) : [];
    if (!L.length && !it.length) {
      rotulos.ocultar();
      rotulos.vaciar();
      return;
    }
    const z = A.zona(),
      V = M.visibles(lim(Math.round(M.cw * 0.4), 240, 480));
    for (const { claves, texto, tono, ir } of L) {
      const K = new Set(claves),
        v = V.find(v => K.has(T.en[v.c.nombre][v.i] * 2 + v.l));
      if (v) it.push({ clave: tono + texto, texto, tono, ir, elegido: true, p: v.p, pieza: v });
    }
    rotulos.poner(it, z, M.silueta(z.y0, z.y1) || undefined);
  }
  /** en los huesos, lo que se señala es un punto */
  function marcas() {
    const { rotulos } = A;
    if (!q.parte) return rotulos.ponePunto(null);
    if (fase !== 'dicha') {
      if (q.t === 'nombre' && q.sitio) rotulos.ponePunto(q.sitio.p, '?', 'duda');
      else rotulos.ponePunto(elegida?.p || null, '', 'duda');
      return;
    }
    const otra = dada.otra || (dada.op && !dada.bien && q.visto.sitios.find(s => corto(s.nombre) === dada.op.n)),
      mas = [];
    if (otra) mas.push({ p: otra.p, texto: corto(otra.nombre), tono: 'mal' });
    else if (dada.toque && !dada.bien) mas.push({ p: dada.toque.p, tono: 'mal' });
    rotulos.ponePunto(q.sitio?.p || null, q.bien, 'bien', mas);
  }
  const corto = n => n.replace(/ \(.*\)$/, '');

  // ─────────────────────── contestar tocando
  /** pone el motor en la vista actual, para leer lo que hay en la pantalla */
  function leerPantalla() {
    const { M } = A;
    M.cam = A.camara.cam;
    M.matrices(M.cw, M.ch);
    M.visibles(lim(Math.round(M.cw * 0.6), 320, 800));
    return M;
  }
  /** lo que se ha tocado: lo que hay justo ahí o, si no es de lo que se pregunta, lo que quede más cerca del dedo */
  function tocada(x, y, fino, tema) {
    const l = q.r.l && LAM.get(q.r.l),
      M = leerPantalla(),
      P = [M.senalar(x, y), ...M.alrededor(x, y, fino ? 5 : 16)]
        .filter(Boolean)
        .map(({ c, i, l }) => ({ gi: T.en[c.nombre][i], l }))
        .filter(({ gi }) => T.P[gi].q),
      p = P.find(({ gi }) => tema?.sis.includes(T.P[gi].sys)) || P[0];
    if (!p) return null;
    const k = p.gi * 2 + p.l,
      izq = T.izq(p.gi, p.l),
      m = T.deMusculo.get(p.gi)?.m,
      c = l && [...X.cosasDe(l, T).values()].find(c => c.claves.includes(k));
    return {
      id: c?.id || String(p.gi),
      n: c?.n || T.nombre(p.gi),
      gi: p.gi,
      izq,
      claves: c ? enLado(c.claves, izq) : m ? T.claves(m.gis, izq) : [k],
    };
  }
  const alcance = s => lim(T.P[s.pieza].bs[3] * 0.25, 1, 3.2), // hasta dónde llega una parte de un hueso, en centímetros
    HUECO = /^(Agujeros?|Canal|Conducto|Escotadura) /;
  /** Dónde se toca un hueso, y cuál es. En un agujero, o al lado de algo estrecho, el dedo pasa de largo y da en lo que hay al
   *  fondo, o en nada: cuenta entonces el punto que queda bajo el dedo a la altura de la parte más cercana de las que se ven.
   *  vistas: las partes que se ven en ese momento · roza: el dedo está encima de la que se pide */
  function huesoTocado(x, y, fino) {
    const M = leerPantalla(),
      r = M.senalar(x, y),
      toque = r && { p: r.p, k: T.en[r.c.nombre][r.i] * 2 + r.l },
      o = M.ojo,
      v = M.desproyectar(x / M.cw, y / M.ch, 0.5).map((c, i) => c - o[i]),
      n = Math.hypot(...v),
      hondo = p => p.reduce((t, c, i) => t + (c - o[i]) * v[i], 0) / n,
      aire = p => o.map((c, i) => c + (v[i] / n) * hondo(p)),
      orden = (a, b) => a.d - b.d,
      vistas = q.visto.a.partes.filter(s => A.parteALaVista(s, s.k, -0.2)),
      roza = vistas.some(s => {
        const [a, b] = M.proyectar(s.p);
        return s.n.startsWith(q.parte) && Math.hypot(a * M.cw - x, b * M.ch - y) < (fino ? 6 : 14);
      }),
      [suya] = vistas
        .filter(s => s.k === toque?.k)
        .map(s => ({ s, d: lejos(s.p, toque.p) }))
        .sort(orden),
      lleno = suya && suya.d < alcance(suya.s), // donde se ha tocado ya hay algo con nombre
      [paso] = vistas
        .filter(s => (!toque || hondo(s.p) < hondo(toque.p) - 0.4) && (!lleno || HUECO.test(s.n)))
        .map(s => ({ s, d: lejos(s.p, aire(s.p)) }))
        .filter(({ s, d }) => d < alcance(s) && (!lleno || d < suya.d))
        .sort(orden),
      sitio = paso ? { p: aire(paso.s.p), k: paso.s.k } : toque;
    return sitio && { ...sitio, vistas: new Set(vistas), roza };
  }
  function tocar(x, y, doble, fino) {
    if (fase === 'dicha') {
      const c = !doble && tocada(x, y, fino);
      if (c) A.decir(c.n);
      return;
    }
    if (fase !== 'pide' || q.t !== 'toca' || (doble && fino)) return;
    if (q.parte) {
      const toque = huesoTocado(x, y, fino);
      if (!toque) return;
      const otra = elegida && Math.hypot(x - elegida.x, y - elegida.y) < 18; // tocar dos veces lo mismo también vale
      if (!otra) elegida = { ...toque, x, y };
      if (otra || fino) return comprobar();
      marcas();
      A.M.sucio = true;
      return mostrar();
    }
    const c = tocada(
      x,
      y,
      fino,
      X.TEMAS.find(t => t.id === X.cosasDe(LAM.get(q.r.l), T).get(q.r.c).tema),
    );
    if (!c) return;
    const otra = elegida?.id === c.id;
    elegida = c;
    if (fino || otra) return comprobar();
    A.montarEscena();
  }
  function comprobar() {
    if (!elegida || fase !== 'pide') return;
    if (!q.parte) return contestar({ bien: X.vale(q, elegida.gi, T), toque: elegida });
    // en un hueso se acierta si el dedo ha caído casi encima, o si nada de lo que se ve queda más cerca que lo que se busca
    const P = q.visto.a.partes
        .map(s => ({ s, d: lejos(s.p, elegida.p) }))
        .filter(x => x.d < alcance(x.s))
        .sort((a, b) => a.d - b.d),
      suya = P.find(x => x.s.n.startsWith(q.parte)),
      V = P.filter(x => x === suya || (elegida.vistas.has(x.s) && !X.generica(x.s.n))),
      cerca = V.find(x => x.s.k === elegida.k) || V[0], // mejor si es del hueso que se ha tocado
      bien =
        !!suya &&
        (elegida.roza ||
          suya.d < lim(T.P[suya.s.pieza].bs[3] * 0.12, 0.5, 1.6) ||
          cerca.s.n === suya.s.n ||
          X.dentroDe(suya.s.n, cerca.s.n));
    if (bien) q.sitio = { ...q.sitio, p: suya.s.p }; // las que hay a los dos lados valen igual
    contestar({
      bien,
      toque: elegida,
      otra: !bien && cerca ? { nombre: cerca.s.n, p: cerca.s.p } : null,
    });
  }

  // ─────────────────────── fichas
  const boton = (texto, al, a = {}) => h('button', { onclick: al, ...a }, texto),
    bibliografia = () => boton('Bibliografía', () => A.abrirCreditos('cr-libros'), { class: 'enlace' }),
    titulo = (...x) => h('h2', { tabindex: '-1' }, ...x);
  const progreso = () => (ex.repaso ? 'Lo que fallaste' : X.nombreZona(ex.zona));

  function fichaElige() {
    const hay = X.temasDe(op.zona, T),
      temas = op.temas.filter(t => hay.has(t)),
      puede = t => !t.tema || temas.includes(t.tema),
      tipos = X.TIPOS.filter(t => op.tipos.includes(t.id) && puede(t)),
      cambia = (k, id) => {
        op[k] = op[k].includes(id) ? op[k].filter(x => x !== id) : [...op[k], id];
        vacio = false;
        guarda();
        mostrar();
      },
      zonas = op.zona.startsWith('lamina-') ? [{ id: op.zona, n: 'Lámina: ' + X.nombreZona(op.zona) }, ...X.ZONAS] : X.ZONAS,
      cab = A.cabecera(['Examen'], 'Ponte a prueba');
    cab.querySelector('h2').tabIndex = -1;
    return [
      cab,
      h(
        'section',
        {},
        vacio
          ? h('p', { class: 'grande', role: 'alert' }, 'Con eso no sale ninguna pregunta. Elige otra zona o añade algo más.')
          : h('p', { class: 'grande' }, 'Diez preguntas sobre el cuerpo. Las que falles vuelven a salir antes de acabar.'),
        ex &&
          fase === 'elige' &&
          (q || ex.lista) &&
          boton(`Seguir con el de antes (${Math.max(1, ex.n)} de ${ex.total})`, seguir, { class: 'secundario' }),
        fallos.length > 0 &&
          boton(
            fallos.length === 1 ? 'Repasar la que fallaste' : `Repasar lo que fallaste (${fallos.length})`,
            () => repasar(fallos.slice(0, 10)),
            { class: 'secundario' },
          ),
      ),
      h(
        'section',
        {},
        h('h3', {}, 'Zona'),
        h(
          'div',
          { class: 'fichas opta' },
          zonas.map(z =>
            boton(
              z.n,
              () => {
                op.zona = z.id;
                vacio = false;
                guarda();
                mostrar();
              },
              { 'aria-pressed': String(op.zona === z.id), 'data-k': 'z-' + z.id },
            ),
          ),
        ),
      ),
      h(
        'section',
        {},
        h('h3', {}, 'Qué entra'),
        h(
          'div',
          { class: 'fichas opta' },
          X.TEMAS.map(t =>
            boton(t.n, () => cambia('temas', t.id), {
              'aria-pressed': String(temas.includes(t.id)),
              disabled: !hay.has(t.id),
              'data-k': 't-' + t.id,
            }),
          ),
        ),
      ),
      h(
        'details',
        { open: abierto, ontoggle: e => (abierto = e.target.open) },
        h('summary', {}, 'Tipos de pregunta'),
        X.TIPOS.map(t =>
          h(
            'label',
            { class: 'casilla' },
            h('input', {
              type: 'checkbox',
              checked: op.tipos.includes(t.id) && puede(t),
              disabled: !puede(t),
              onchange: () => cambia('tipos', t.id),
              'data-k': 'p-' + t.id,
            }),
            h('span', {}, t.n, h('small', {}, puede(t) ? t.d : 'Solo si entran los músculos')),
          ),
        ),
      ),
      h('p', { class: 'nota libro' }, 'Las respuestas son las de las fichas del atlas. ', bibliografia()),
      h(
        'div',
        { class: 'pie' },
        boton('Empezar', () => empezar({ zona: op.zona, temas, tipos: tipos.map(t => t.id) }), {
          class: 'principal',
          disabled: !tipos.length || !temas.length,
        }),
      ),
    ];
  }
  let abierto = false;

  const cabeza = (...x) =>
    h(
      'header',
      { class: 'pregunta' },
      h(
        'div',
        { class: 'mando' },
        h('p', { class: 'ruta' }, progreso(), ' · ', q?.repaso ? h('b', {}, 'Repaso') : `${Math.max(1, ex.n)} de ${ex.total}`),
        h('button', { class: 'redondo', 'aria-label': 'Dejar el examen', onclick: A.cerrarFicha }, icono('cerrar')),
      ),
      h(
        'div',
        { class: 'marcador', role: 'img', 'aria-label': `${ex.aciertos} bien y ${ex.falladas.length} mal` },
        Array.from({ length: ex.total }, (_, i) =>
          h('i', { 'data-r': ex.hechas[i] ? (ex.hechas[i].bien ? 'bien' : 'mal') : i === ex.n - 1 && 'ahora' }),
        ),
      ),
      ...x,
    );
  function fichaEspera() {
    if (!error) return [cabeza(titulo('Preparando la pregunta…'))];
    return [
      cabeza(titulo('Falta parte del cuerpo')),
      h('p', { class: 'grande aire' }, 'No se ha podido descargar lo que hace falta para esta pregunta.'),
      h('div', { class: 'pie' }, boton('Reintentar', pasar, { class: 'principal' })),
    ];
  }
  function fichaPregunta() {
    const dicha = fase === 'dicha',
      toca = q.t === 'toca',
      falla = dicha && !!(dada.op || dada.toque), // y no un «no lo sé»
      corta = q.ops?.every(o => o.n.length < 27),
      latin = q.parte && T.accidentes.nombres.find(x => x[0] === q.parte)?.[1],
      cab = cabeza(q.pre && h('p', { class: 'pre' }, q.pre), titulo(q.txt)),
      opciones =
        q.ops &&
        h(
          'div',
          { class: corta ? 'respuestas cortas' : 'respuestas' },
          q.ops.map((o, i) =>
            h(
              'button',
              {
                onclick: () => opcion(o),
                disabled: dicha,
                'data-r': dicha && (o.ok ? 'bien' : o === dada.op ? 'mal' : 'no'),
              },
              dicha ? (o.ok ? icono('bien') : o === dada.op ? icono('cerrar') : null) : h('kbd', {}, i + 1),
              h('span', {}, o.n),
            ),
          ),
        );
    cab.classList.toggle('larga', q.txt.length > 34);
    if (!dicha)
      return [
        cab,
        toca
          ? h(
              'p',
              { class: 'nota aire' },
              q.parte ? 'Señala el punto en el hueso. Puedes girar y acercar.' : 'Puedes girar y acercar.',
            )
          : opciones,
        h(
          'div',
          { class: 'pie' },
          boton('No lo sé', nose, { class: 'secundario', 'data-k': 'nose' }),
          toca && boton('Comprobar', comprobar, { class: 'principal comprobar', disabled: !elegida, 'data-k': 'comprobar' }),
        ),
      ];
    return [
      cab,
      h(
        'p',
        { class: 'veredicto', 'data-tono': dada.bien ? 'bien' : falla && 'mal', id: 'veredicto' },
        dada.bien ? icono('bien') : falla && icono('cerrar'),
        veredicto(),
      ),
      opciones,
      (q.dato || latin) && h('p', { class: 'dato' }, latin ? h('i', { lang: 'la' }, latin) : q.dato),
      h(
        'div',
        { class: 'pie' },
        q.ficha && boton('Abrir su ficha', () => A.irA(q.ficha), { class: 'secundario' }),
        boton('Siguiente', pasar, { class: 'principal', 'aria-describedby': 'veredicto' }),
      ),
    ];
  }
  function veredicto() {
    if (dada.bien) return q.repaso ? 'Ahora sí' : 'Correcto';
    if (q.t !== 'toca') return dada.op ? 'No es esa' : q.t === 'nombre' ? 'Era esto' : 'Era esta';
    if (!dada.toque) return 'Está aquí';
    const n = q.parte ? dada.otra && corto(dada.otra.nombre) : dada.toque.n;
    return n ? 'Has tocado: ' + n : 'No está ahí';
  }
  function fichaFin() {
    const F = ex.falladas,
      cab = A.cabecera(['Examen', progreso()], `${ex.aciertos} de ${ex.hechas.length} a la primera`);
    cab.querySelector('h2').tabIndex = -1;
    return [
      cab,
      F.length
        ? h(
            'section',
            {},
            h('h3', {}, 'Para repasar'),
            h(
              'ul',
              { class: 'repaso' },
              F.map(x =>
                h(
                  'li',
                  {},
                  h(
                    'button',
                    { onclick: () => A.irA(x.ficha || {}), disabled: !x.ficha },
                    h('small', {}, x.txt === x.n ? 'Localizar' : x.txt),
                    x.n,
                  ),
                ),
              ),
            ),
            h('p', { class: 'nota' }, 'Quedan guardadas en este navegador para que puedas repasarlas otro día.'),
          )
        : h('section', {}, h('p', { class: 'grande' }, 'Todas bien.')),
      h(
        'div',
        { class: 'pie' },
        F.length > 0 && boton('Repetir las falladas', () => repasar(F.map(x => x.r)), { class: 'secundario' }),
        ex.repaso
          ? boton('Elegir otro', () => abrir(op.zona), { class: 'principal' })
          : boton('Otra ronda', () => empezar({ zona: ex.zona, temas: ex.temas, tipos: ex.tipos }), { class: 'principal' }),
      ),
    ];
  }

  // ─────────────────────── lo que app.js le pide a una escena
  const escena = {
    tipo: 'examen',
    esc: null,
    get justa() {
      return fase === 'elige' ? 0.86 : 0.64;
    },
    datos: () => ({ examen: true }),
    hash: () => 'examen' + (op.zona === 'todo' ? '' : '-' + op.zona),
    donde: () => ['examen', fase, ex?.paso].join('-'),
    ficha: () =>
      fase === 'elige' ? fichaElige() : fase === 'fin' ? fichaFin() : fase === 'busca' ? fichaEspera() : fichaPregunta(),
    monta() {
      if (fase === 'busca') return; // mientras se prepara la siguiente, se deja lo que hay
      if (!['pide', 'dicha'].includes(fase)) {
        this.esc = null;
        return;
      }
      const v = movimiento();
      if (v) A.moverPara(...v);
      else if (E.mov) A.quitarMovimiento();
      this.esc = v ? { modos: new Map() } : figura();
      marcas();
    },
    camara,
    girar(v) {
      if (E.mov) {
        E.mov.vista = v;
        A.camaraMovimiento();
      } else {
        girada = v;
        camara();
      }
    },
    rotular,
    calla: () => (fase === 'dicha' ? null : fase === 'pide' && q.t === 'toca' ? 'nombre' : 'todo'),
    tocar,
    tecla(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const n = +e.key;
      if (fase === 'pide' && q.ops && n >= 1 && n <= q.ops.length) opcion(q.ops[n - 1]);
      else if (e.key !== 'Enter' || e.target.tagName === 'BUTTON') return false;
      else if (fase === 'dicha') pasar();
      else if (fase === 'pide' && elegida) comprobar();
      else return false;
      return true;
    },
    alSalir(callado) {
      turno++;
      const medias = ex && ['pide', 'dicha', 'busca'].includes(fase);
      if (medias && !callado) A.decir('El examen queda en pausa', 'Seguir', seguir);
    },
  };
  return {
    abrir,
    seguir,
    deLamina,
    get pregunta() {
      return q;
    },
    /** ¿es una zona o una lámina de las que se pueden pedir en el enlace? */
    vale: z => !z || X.valeZona(z),
    admite: l => l.s.id !== 'general' && X.cosasDe(l, T).size > 3,
  };
}
