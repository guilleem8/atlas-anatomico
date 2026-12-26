// Compartir lo que se ve: el enlace que lo lleva, el botón que lo manda y lo que hace la página al abrir uno.
// Cómo se escribe un enlace está en enlace.js. Las fichas y la figura son de app.js, que presta en A lo que hace falta.
import { CAPAS, SISTEMAS, capaDe } from './datos.js';
import { LAMINAS } from './laminas.js';
import { PUNTOS, ZONAS } from './dolor.js';
import { TERRITORIOS } from './nervios.js';
import { escribe, huella, lee, slug } from './enlace.js';
import { h, icono } from './interfaz.js';

const LAM = new Map(LAMINAS.map(l => [l.id, l])),
  SIS = Object.keys(SISTEMAS),
  tiene = (o, k) => Object.hasOwn(o, k),
  minuscula = t => t[0].toLowerCase() + t.slice(1),
  NADA = 'ninguna'; // zona tocada en la que no hay ninguna raíz
/** ¿se está viendo dentro de otra página, como en Claude? Ahí no se puede abrir el menú de compartir, y la dirección no es esta */
export const enMarco = window.top !== window;

export function montarCompartir(A) {
  const { E, T } = A,
    deCapa = c => E.capas[c.id].on + 2 * E.capas[c.id].velo,
    // lo que se ve al entrar: en los enlaces solo se dice lo que cambia
    DE_ENTRADA = { capas: CAPAS.map(deCapa), sis: { ...E.sis }, grupos: [...E.grupos] };

  // ─────────────────────── cómo se llama cada cosa en la dirección
  const idPieza = gi => 'pieza-' + slug(T.P[gi].n),
    idGrupo = g => `grupo-${T.grupos[g][0]}-${slug(T.grupos[g][1])}`,
    idSistema = s => 'sistema-' + s;
  let porNombre;
  /** la pieza que lleva ese nombre; si está guardada aparte en cada lado, la de ese lado */
  function piezaDe(id, izq) {
    if (!porNombre) {
      porNombre = new Map();
      for (const p of T.P) {
        if (!p.q || T.deMusculo.has(p.gi)) continue;
        const k = idPieza(p.gi);
        porNombre.set(k, [...(porNombre.get(k) || []), p.gi]);
      }
    }
    const L = porNombre.get(id);
    return L && (L.find(gi => T.P[gi].lado === (izq ? 2 : 1)) ?? L[0]);
  }
  /** lo que nombra una dirección, como dato que se puede abrir; null si no es nada */
  function dato(id, izq) {
    if (tiene(T.V, id)) return { movimiento: id };
    if (tiene(T.M, id)) return { musculo: id };
    if (A.clinica.vale(id)) return A.clinica.dato(id);
    const [, clase, q = ''] = id.match(/^([a-z]+)(?:-(.+))?$/) || [];
    if (clase === 'cuerpo' && !q) return { cuerpo: true };
    if (clase === 'examen' && A.aula.vale(q)) return { examen: true, zona: q };
    if (clase === 'lamina' && LAM.has(q)) return { lamina: q };
    if (clase === 'duele' && (!q || tiene(ZONAS, q))) return { duele: q };
    if (clase === 'dolor') {
      const [, gatillo, n] = q.match(/^(.+?)(?:-(\d+))?$/) || [];
      return tiene(PUNTOS, gatillo) ? { gatillo, j: n - 1 || 0 } : null;
    }
    if (clase === 'pieza') {
      const pieza = piezaDe(id, izq);
      return pieza === undefined ? null : { pieza };
    }
    if (clase === 'grupo') {
      const grupo = T.grupos.findIndex((_, g) => idGrupo(g) === id);
      return grupo < 0 ? null : { grupo };
    }
    if (clase === 'sistema' && tiene(SISTEMAS, q)) return { sistema: q };
    return null;
  }
  /** dirección de una pieza o un músculo, con su lado */
  const deEleccion = d => escribe(d.musculo || idPieza(d.pieza), {}, { otroLado: d.izq });

  // ─────────────────────── de lo que se ve al enlace
  let mia;
  /** de qué versión del cuerpo son los números de las piezas */
  const huellaDe = () => (mia ??= huella([...T.P.map(p => p.sys + p.en), ...T.grupos.map(g => g[0] + g[1]), ...SIS]));
  /** claves de lo que se quita junto: 0, un músculo entero de ese lado, o la pieza; 1, lo mismo en los dos lados; 2, solo esa clave */
  function juntas(x, tipo) {
    const gi = x >> 1;
    if (tipo === 2) return [x];
    if (tipo === 0) return A.queCorta(gi, T.izq(gi, x & 1)).k;
    return [...new Set([false, true].flatMap(izq => A.queCorta(gi, izq).k))];
  }
  /** lo quitado, una cifra por cosa: clave de una de sus piezas × 4 + qué se fue con ella (ver juntas) */
  function quitado() {
    const ya = new Set(A.deBase());
    return E.historia.flatMap(({ k }) => {
      const son = tipo => {
          const L = juntas(k[0], tipo).filter(x => !ya.has(x));
          return L.length === k.length && L.every(x => k.includes(x));
        },
        tipo = [0, 1].find(son) ?? 2;
      k.forEach(x => ya.add(x));
      return tipo === 2 ? k.map(x => x * 4 + 2) : [k[0] * 4 + tipo];
    });
  }
  /** lo que hay encendido y lo quitado, cuando lo que se ve depende de eso */
  function fondo() {
    const a = E.aislado,
      v = { quitado: quitado() };
    if (!a?.lam) v.entera = !E.media;
    if (!a) {
      const capas = CAPAS.map(deCapa),
        puesta = s => E.capas[capaDe[s].id].on;
      if (String(capas) !== String(DE_ENTRADA.capas)) v.capas = capas;
      v.nivel = E.capas.musculos.on && E.nivel ? E.nivel : null;
      v.sistemas = SIS.flatMap((s, i) => (puesta(s) && E.sis[s] !== DE_ENTRADA.sis[s] ? [i] : []));
      v.grupos = E.grupos.flatMap((x, g) => (puesta(T.grupos[g][0]) && x !== DE_ENTRADA.grupos[g] ? [g] : []));
    }
    if (v.quitado.length || v.sistemas?.length || v.grupos?.length) v.huella = huellaDe();
    return v;
  }
  const mismoGiro = (a, b) => Math.abs(((((a.az - b.az) % 360) + 540) % 360) - 180) < 1 && Math.abs(a.el - b.el) < 1;
  /** lo que se está viendo: [qué, con qué, cómo], como lo pide escribe() */
  function vista() {
    const { suelta, meta } = A.camara,
      cam = si => (si ? meta : null),
      sinNombres = !E.nombres,
      s = E.sel,
      a = E.aislado,
      x = E.escena;
    if (x?.tipo === 'examen') return [x.hash(), {}, {}];
    if (x) {
      const { sinPiel, zona, raices: R } = x.datos(),
        raiz = R?.length === 1 ? R[0] : R && !R.length && zona ? NADA : null;
      return [x.hash(), { zona, raiz }, { otroLado: x.otroLado(), sinPiel, sinNombres, cam: cam(suelta || x.girada()) }];
    }
    if (E.mov) {
      const { v, lado, play, f, resto, resalta, vista } = E.mov;
      return [
        v.id,
        { musculo: resalta },
        {
          otroLado: lado === 'izq',
          ambos: lado === 'ambos',
          avance: play ? null : f,
          demas: resto,
          sinNombres,
          cam: cam(suelta || vista),
        },
      ];
    }
    if (E.dolor) {
      const { izq, cerca, vista, entero } = E.dolor;
      return [A.direccionDolor(), {}, { otroLado: izq, cerca, sinNombres, cam: cam(suelta || vista || entero) }];
    }
    if (s) {
      const cuerpo = E.foco === 'cuerpo',
        [, clase, base] = (cuerpo && a && (a.lam ? 'lamina-' + a.lam.id : a.id).match(/^([a-z]+)-(.+)$/)) || [],
        sitio = document.querySelector('#ficha [data-acc][aria-pressed="true"]')?.dataset.acc,
        propia = suelta || cuerpo || E.zonas || sitio !== undefined;
      return [
        s.musculo || idPieza(s.pieza),
        clase ? { [clase]: base } : {},
        {
          otroLado: s.izq,
          junto: E.foco === 'junto',
          cuerpo,
          rayosX: (cuerpo && E.contexto) || null,
          zonas: E.zonas,
          porcion: s.parte,
          sitio: sitio === undefined ? null : [+sitio],
          sinNombres,
          cam: cam(propia),
          desde: propia || mismoGiro(meta, A.vistaInicial()) ? null : meta,
          ...(cuerpo ? fondo() : {}),
        },
      ];
    }
    if (a?.lam) {
      const [az, el] = a.lam.v;
      return ['lamina-' + a.lam.id, {}, { sinNombres, cam: cam(suelta || !mismoGiro(meta, { az, el })), ...fondo() }];
    }
    if (a) return [a.id, {}, { sinNombres, cam: meta, ...fondo() }];
    const igual = mismoGiro(meta, A.ENTERO) && ['x', 'y', 'z', 'dist'].every(k => Math.abs(meta[k] - A.ENTERO[k]) < 1);
    return ['cuerpo', {}, { sinNombres, cam: cam(!igual), ...fondo() }];
  }
  const WEB = document.querySelector('link[rel="canonical"]')?.href,
    AQUI = (enMarco && WEB) || location.origin + location.pathname.replace(/index\.html$/, '');
  /** la dirección completa de lo que se está viendo */
  function enlace() {
    const t = escribe(...vista());
    return AQUI + (t === 'cuerpo' ? '' : '#' + t);
  }
  /** cómo se llama lo que se está viendo */
  function nombre() {
    const { mov, dolor: d, sel: s, aislado: a, escena: x } = E;
    if (x) return x.tipo === 'examen' ? 'Examen de anatomía' : A.clinica.nombre(x.datos());
    if (mov) return mov.v.n;
    if (d)
      return d.gatillo
        ? 'Dolor referido: ' + T.M[d.gatillo].n
        : d.duele
          ? 'Dolor: ' + minuscula(ZONAS[d.duele].n)
          : '¿Dónde duele?';
    if (s) return s.musculo ? T.M[s.musculo].n : T.P[s.pieza].n;
    return a ? (a.lam ? a.lam.n : a.nombre) : 'Cuerpo humano en 3D';
  }

  // ─────────────────────── del enlace a lo que se ve
  function enciende(v) {
    if (v.sinNombres) E.nombres = false;
    if (v.entera) E.media = false;
    if (v.nivel) E.nivel = Math.min(4, v.nivel);
    v.capas?.slice(0, CAPAS.length).forEach((n, i) => {
      Object.assign(E.capas[CAPAS[i].id], { on: !!(n & 1), velo: !!(n & 2) });
      if (n & 1) A.traer(CAPAS[i]);
    });
    if (v.huella === huellaDe()) {
      v.sistemas?.forEach(i => (E.sis[SIS[i]] = !DE_ENTRADA.sis[SIS[i]]));
      v.grupos?.forEach(g => (E.grupos[g] = !DE_ENTRADA.grupos[g]));
    }
    E.foco = v.junto || v.zonas ? 'junto' : v.cuerpo ? 'cuerpo' : 'solo';
  }
  function quita(v) {
    if (v.huella !== huellaDe()) return; // son números de otra versión del cuerpo
    for (const n of v.quitado || []) {
      const x = n >> 2,
        gi = x >> 1,
        tipo = n & 3;
      if (!T.P[gi]?.q || tipo > 2) continue;
      const { n: nombre, lado } = A.queCorta(gi, T.izq(gi, x & 1));
      A.ocultar(juntas(x, tipo), nombre, tipo === 1 ? '' : lado);
    }
  }
  /** abre una lámina o deja solo un grupo; sin mover la cámara si el enlace ya dice dónde va */
  function abreFondo(d, v) {
    const esperar = d.lamina ? A.abrirLamina(d.lamina, { atras: true }) : A.verSolo(d, !v.cam);
    if (esperar) esperar.then(() => quita(v));
    else quita(v);
  }
  function elige(d, v) {
    const m = d.musculo && T.M[d.musculo],
      porcion = m && m.p.length > 1 && v.porcion < m.p.length ? v.porcion : null;
    A.elegir({ ...d, izq: !!v.otroLado }, { volar: !v.cam, desde: v.desde, parte: porcion });
    const s = E.sel;
    if (v.rayosX) {
      E.contexto = Math.min(2, v.rayosX);
      A.pintarFicha();
    }
    if (v.zonas && m?.x.flat().length)
      A.cargar('inserciones', true).then(
        () => {
          if (E.sel !== s) return;
          E.zonas = true;
          A.refrescar();
          A.pintarFicha();
        },
        () => {},
      );
    if (T.accidentes.puntos[d.pieza]?.[v.sitio?.[0]]) A.marcarAccidente(v.sitio[0], false);
  }
  /** Abre lo que dice una dirección (lo que va tras la #); devuelve si ha entendido qué es. Las capas y lo quitado se cuentan
   *  desde lo que se ve al entrar en la página */
  function abrir(texto) {
    const { id, con, v: codigo } = lee(texto),
      v = codigo || {},
      d = dato(id, v.otroLado);
    if (!d) return false;
    if (codigo) enciende(v);
    if (d.examen) A.aula.abrir(d.zona);
    else if (d.cuerpo) {
      quita(v);
      if (codigo) {
        A.refrescar();
        A.sincronizar();
      } else A.verTodo();
    } else if (d.lamina || d.sistema || d.grupo !== undefined) abreFondo(d, v);
    else if (d.movimiento) {
      A.abrirMovimiento(id, { lado: v.ambos ? 'ambos' : v.otroLado ? 'izq' : 'der', resto: !!v.demas });
      if (v.avance !== undefined) A.parar(v.avance);
      if (E.mov.lista.some(r => r.id === con.musculo)) A.resaltar(con.musculo);
    } else if (d.gatillo || d.duele !== undefined) A.abrirDolor({ ...d, izq: !!v.otroLado, cerca: !!v.cerca });
    else if (d.caso)
      A.clinica.abrir({
        ...d,
        izq: A.clinica.ladoDe(d.caso) !== !!v.otroLado,
        sinPiel: !!v.sinPiel,
        zona: con.zona,
        raices: con.raiz === NADA ? [] : tiene(TERRITORIOS, con.raiz) ? [con.raiz] : null,
      });
    else {
      const [clase, base] = Object.entries(con)[0] || [],
        debajo = v.cuerpo && clase && dato(`${clase}-${base}`);
      if (debajo) abreFondo(debajo, v);
      else if (v.cuerpo) quita(v);
      elige(d, v);
    }
    A.subirHoja();
    if (v.cam && !d.examen) {
      const C = A.camara;
      C.minimo = Math.min(C.minimo, v.cam.dist);
      C.ir(v.cam, false);
      C.suelta = true;
    }
    return true;
  }

  // ─────────────────────── el botón
  /** enseña el enlace para copiarlo a mano, cuando el navegador no deja hacerlo por el usuario */
  function ensenar(url) {
    const campo = h('input', { type: 'text', value: url, readonly: true, 'aria-label': 'Enlace' }),
      c = h(
        'dialog',
        { class: 'enlazar', 'aria-label': 'Enlace de lo que ves', onclose: () => c.remove() },
        h(
          'form',
          { method: 'dialog' },
          h('button', { type: 'submit', class: 'redondo', 'aria-label': 'Cerrar' }, icono('cerrar')),
        ),
        h('h2', {}, 'Copia este enlace'),
        h('p', {}, 'Abre el atlas justo como lo estás viendo.'),
        campo,
      );
    c.addEventListener('click', e => {
      if (e.target === c) c.close();
    });
    document.body.append(c);
    c.showModal();
    campo.focus();
    campo.select();
  }
  /** manda el enlace: en el móvil, con el menú de compartir; en el ordenador, lo copia */
  async function compartir() {
    const url = enlace();
    if (!enMarco && navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        // sin «text»: en el iPhone, «Copiar» se llevaría el texto y no el enlace
        return await navigator.share({ title: `${nombre()} · Atlas anatómico 3D`, url });
      } catch (e) {
        if (e.name === 'AbortError') return; // se ha cerrado el menú sin elegir nada
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      A.decir('Enlace copiado: abre justo lo que ves');
    } catch {
      ensenar(url);
    }
  }
  return { abrir, dato, compartir, enlace, nombre, deEleccion, idGrupo, idSistema };
}
