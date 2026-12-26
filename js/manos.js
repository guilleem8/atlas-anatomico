// Lo que acompaña al cuerpo en una exploración: las manos de quien explora, hacia dónde hacen fuerza y la camilla.
// Las manos son las del propio modelo, recortadas de su piel, con guantes y puestas donde tocan. Las pinta el visor (ponObjetos).
import { Esqueleto, aplicar, giro, mas, menos, esc, prod, punto, uni } from './esqueleto.js';
import { enLado } from './mapa.js';

const GUANTE = [0.3, 0.6, 0.66],
  MANGA = [0.84, 0.89, 0.92],
  FLECHA = { explora: [0.02, 0.4, 0.48], paciente: [0.88, 0.52, 0.08] }, // la fuerza de quien explora y la del paciente
  MARCA = [0.8, 0.13, 0.1], // sitios señalados sobre la piel
  PAPEL = [0.97, 0.95, 0.88],
  COLCHON = [0.66, 0.76, 0.79],
  BASTIDOR = [0.5, 0.56, 0.6];
const CORTE = 5.2; // hasta dónde se ve la mano antes de entrar en la manga, en centímetros desde la muñeca

/** formas de poner la mano: con qué toca, cuánto se inclina el dedo y cómo quedan los dedos [nudillos, medio, punta] */
const GESTOS = {
  palma: { con: 'palma', dedos: { f: [6, 10, 5], sep: 3 }, pulgar: { cmc: -4, abd: 12 } },
  abraza: { con: 'palma', dedos: { f: [26, 26, 14], sep: 3 }, pulgar: { cmc: 6, abd: 34, rot: 18, mcp: 6 } },
  agarra: { con: 'palma', dedos: { f: [48, 52, 28] }, pulgar: { cmc: 16, abd: 38, rot: 30, mcp: 16, ip: 12 } },
  aprieta: { con: 'palma', dedos: { f: [66, 74, 40] }, pulgar: { cmc: 22, abd: 34, rot: 34, mcp: 26, ip: 24 } },
  indice: {
    con: 2,
    incl: 40,
    dedos: { f: [58, 80, 45], uno: { 2: [18, 6, 2] } },
    pulgar: { cmc: 18, abd: 26, rot: 26, mcp: 30, ip: 30 },
  },
  dos: {
    con: 2,
    incl: 38,
    dedos: { f: [58, 80, 45], uno: { 2: [18, 8, 3], 3: [22, 10, 4] }, sep: -2 },
    pulgar: { cmc: 18, abd: 26, rot: 26, mcp: 30, ip: 30 },
  },
  pulgar: { con: 1, incl: 12, dedos: { f: [42, 44, 22], sep: 2 }, pulgar: { cmc: -2, abd: 26, mcp: 0, ip: -4 } },
  pinza: {
    con: 2,
    incl: 10,
    dedos: { f: [52, 62, 34], uno: { 2: [38, 34, 14] } },
    pulgar: { cmc: 26, abd: 36, rot: 38, mcp: 12, ip: 8 },
  },
};

/** una malla que va creciendo: sitio, hacia dónde mira, color y oclusión de cada punto, y triángulos */
class Malla {
  v = [];
  i = [];
  punto(p, n, c, ao = 1) {
    this.v.push(...p, ...n, ...c, ao);
    return this.v.length / 10 - 1;
  }
  cara(P, n, c) {
    const k = P.map(p => this.punto(p, n, c));
    for (let j = 2; j < k.length; j++) this.i.push(k[0], k[j - 1], k[j]);
  }
  /** superficie de revolución. perfil: [[avance, radio, normal hacia delante, normal hacia fuera]] · sitio(a): { p, d: eje, u, w: los otros dos } */
  tubo(perfil, sitio, color, lados = 18) {
    let antes = null;
    for (const [a, r, nd, nr] of perfil) {
      const { p, d, u, w } = sitio(a),
        fila = [];
      for (let j = 0; j < lados; j++) {
        const g = (j / lados) * 2 * Math.PI,
          x = mas(esc(u, Math.cos(g)), esc(w, Math.sin(g)));
        fila.push(this.punto(mas(p, esc(x, r)), uni(mas(esc(d, nd), esc(x, nr))), color));
      }
      if (antes)
        for (let j = 0; j < lados; j++) {
          const k = (j + 1) % lados;
          this.i.push(antes[j], antes[k], fila[k], antes[j], fila[k], fila[j]);
        }
      antes = fila;
    }
  }
  /** caja con los cantos matados */
  caja([x0, x1], [y0, y1], [z0, z1], k, color) {
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      m = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
      S = [1, -1],
      en = f => c.map((x, i) => x + f[i]);
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3,
        d = (a + 2) % 3;
      for (const s of S) {
        const n = [0, 0, 0];
        n[a] = s;
        const Q = [
          [1, 1],
          [1, -1],
          [-1, -1],
          [-1, 1],
        ].map(([p, q]) => {
          const f = [0, 0, 0];
          f[a] = s * m[a];
          f[b] = p * (m[b] - k);
          f[d] = q * (m[d] - k);
          return en(f);
        });
        this.cara(Q, n, color);
        for (const t of S) {
          const e = [0, 0, 0];
          e[b] = s;
          e[d] = t;
          const R = [];
          for (const [q, dentro] of [
            [1, 0],
            [-1, 0],
            [-1, 1],
            [1, 1],
          ]) {
            const f = [0, 0, 0];
            f[a] = q * (m[a] - k);
            f[b] = s * (m[b] - (dentro ? k : 0));
            f[d] = t * (m[d] - (dentro ? 0 : k));
            R.push(en(f));
          }
          this.cara(R, uni(e), color);
        }
      }
    }
    for (const x of S)
      for (const y of S)
        for (const z of S) {
          const e = [x, y, z];
          this.cara(
            [0, 1, 2].map(a => en(e.map((q, i) => q * (m[i] - (i === a ? 0 : k))))),
            uni(e),
            color,
          );
        }
  }
  datos() {
    return { v: new Float32Array(this.v), i: new Uint32Array(this.i) };
  }
}
/** dos direcciones perpendiculares a d y entre sí; la primera, lo más parecida posible a u */
const ejes = (d, u = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]) => {
  const a = uni(menos(u, esc(d, punto(u, d))));
  return [a, prod(d, a)];
};
/** giro (como matriz por columnas) que lleva la terna de A a la de B; de cada una se dan dos direcciones perpendiculares */
const terna = ([a, b], [c, d]) => {
  const A = [a, b, prod(a, b)],
    B = [c, d, prod(c, d)];
  return p => [0, 1, 2].map(i => B[0][i] * punto(A[0], p) + B[1][i] * punto(A[1], p) + B[2][i] * punto(A[2], p));
};

export class Manos {
  /** capa: la piel, ya bajada · rig: las articulaciones · esq: el esqueleto del cuerpo, con su postura */
  constructor(capa, rig, esq) {
    this.cuerpo = esq;
    this.esq = new Esqueleto(rig); // el de la mano que explora
    const { vtx, paso, idx } = capa.geo,
      n = vtx.byteLength / paso,
      u16 = new Uint16Array(vtx),
      s8 = new Int8Array(vtx),
      u8 = new Uint8Array(vtx);
    this.piel = { n, paso, u8, p: new Float32Array(n * 3), m: new Float32Array(n * 3) };
    const { p, m } = this.piel;
    for (let v = 0; v < n; v++) {
      const k = (v * paso) >> 1;
      p.set([u16[k] * 0.005 - 40, u16[k + 1] * 0.005 - 1, u16[k + 2] * 0.005 - 20], v * 3);
      const x = s8[v * paso + 8] / 127,
        y = s8[v * paso + 9] / 127,
        z = 1 - Math.abs(x) - Math.abs(y);
      m.set(uni(z < 0 ? [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1), z] : [x, y, z]), v * 3);
    }
    // la mano y un trozo de antebrazo
    const { ix, J } = this.esq,
      suyo = J.map(j => /^(elbow|prosup|wrist|cmc|mcp|pip|dip|ip)\d?$/.test(j.n)),
      W = J[ix.wrist].c;
    this.eje = uni(menos(J[ix.elbow].c, W)); // de la muñeca al codo
    const manda = v => {
        const o = v * paso;
        let k = 0;
        for (let i = 1; i < 4; i++) if (u8[o + 16 + i] > u8[o + 16 + k]) k = i;
        return u8[o + 12 + k];
      },
      sitio = v => [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]],
      vale = Array.from({ length: n }, (_, v) => suyo[manda(v)] && punto(menos(sitio(v), W), this.eje) < CORTE + 3);
    const nuevo = new Map(),
      T = (this.tri = []);
    for (let t = 0; t < idx.length; t += 3) {
      const V = [idx[t], idx[t + 1], idx[t + 2]];
      if (V.every(v => vale[v]))
        T.push(
          ...V.map(v => {
            if (!nuevo.has(v)) nuevo.set(v, nuevo.size);
            return nuevo.get(v);
          }),
        );
    }
    this.vert = [...nuevo.keys()];
    // con qué se toca: la palma y la yema de cada dedo; de cada una, el punto, hacia dónde mira y hacia dónde va el dedo
    const cerca = (V, q, f) => V.reduce((a, v) => (f(v) > f(a) ? v : a)),
      toque = (c, n0, u, seg, V) => ({
        v: cerca(V, c, v => punto([m[v * 3], m[v * 3 + 1], m[v * 3 + 2]], n0) * 1.5 - Math.hypot(...menos(sitio(v), c))),
        n: n0,
        u,
        seg,
      });
    this.toques = {};
    {
      const j = J[ix.mcp3],
        u = uni(menos(j.c, W)),
        n0 = uni(prod(j.f, u));
      this.toques.palma = toque(mas(mas(W, esc(menos(j.c, W), 0.66)), esc(n0, 1.7)), n0, u, ix.wrist, this.vert);
      this.ancha = 8;
    }
    for (let k = 1; k <= 5; k++) {
      const i = ix[k === 1 ? 'ip1' : 'dip' + k],
        j = J[i],
        V = this.vert.filter(v => manda(v) === i),
        punta = V.reduce((a, v) => (Math.hypot(...menos(sitio(v), j.c)) > Math.hypot(...menos(sitio(a), j.c)) ? v : a)),
        d = menos(sitio(punta), j.c),
        u = uni(d),
        n0 = uni(prod(j.f, u));
      this.toques[k] = toque(mas(mas(j.c, esc(d, 0.62)), esc(n0, 0.7)), n0, u, i, V);
    }
    this.cercanos = new Map();
  }
  /** cómo mueve la postura de un esqueleto a un punto de la piel: { q, t } */
  #mueve(v, esq, izq) {
    const { u8, paso } = this.piel,
      o = v * paso,
      H = esq.datos,
      r = [0, 0, 0, 0],
      d = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const w = u8[o + 16 + i];
      if (!w) continue;
      let s = u8[o + 12 + i];
      if (izq && s >= esq.NM) s += esq.NR;
      for (let j = 0; j < 4; j++) {
        r[j] += w * H[s * 8 + j];
        d[j] += w * H[s * 8 + 4 + j];
      }
    }
    const n = 1 / Math.hypot(...r);
    for (let j = 0; j < 4; j++) {
      r[j] *= n;
      d[j] *= n;
    }
    const c = prod(r, d);
    return { q: r, t: [0, 1, 2].map(i => 2 * (r[3] * d[i] - d[3] * r[i] + c[i])) };
  }
  /** el punto de la piel del cuerpo más próximo a p, que se da en reposo y en el lado derecho */
  #cerca(p) {
    const k = p.join();
    if (!this.cercanos.has(k)) {
      const { n, p: P } = this.piel;
      let m = 0,
        d = 1e9;
      for (let v = 0; v < n; v++) {
        const e = (P[v * 3] - p[0]) ** 2 + (P[v * 3 + 1] - p[1]) ** 2 + (P[v * 3 + 2] - p[2]) ** 2;
        if (e < d) {
          d = e;
          m = v;
        }
      }
      this.cercanos.set(k, m);
    }
    return this.cercanos.get(k);
  }
  /** un sitio de la piel del cuerpo en la postura de ahora: { p: dónde está, n: hacia dónde mira, gira: para llevar allí otras direcciones } */
  sitio(p, izq, n) {
    const v = this.#cerca(p),
      { p: P, m } = this.piel,
      G = this.#mueve(v, this.cuerpo, izq),
      gira = d => giro(G.q, enLado(d, izq));
    return {
      p: aplicar(G, enLado([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], izq)),
      n: uni(gira(n || [m[v * 3], m[v * 3 + 1], m[v * 3 + 2]])),
      gira,
    };
  }
  /** Pone una mano. m: { t: gesto, l: 'd' o 'i', p: dónde toca, n: hacia dónde mira ahí la piel (si no se dice, la suya),
   *  u: hacia dónde van los dedos, mu: [flexión, desviación] de la muñeca, hondo: cuánto aprieta (cm), incl, dedos, pulgar,
   *  f: hacia dónde hace fuerza ('n': contra la piel), fijo: si f no gira con el miembro }.
   *  Todo se da en reposo y en el lado derecho del cuerpo; con otro, toca el lado que no se explora. Devuelve dónde queda el dorso, para el rótulo */
  #mano(m, izq) {
    const G = GESTOS[m.t],
      { esq, toques, piel, vert, tri } = this,
      zurda = (m.l === 'i') !== izq,
      S = this.sitio(m.p, izq !== !!m.otro, m.n),
      N = S.n,
      U = ejes(N, uni(S.gira(m.u)))[0],
      incl = ((m.incl ?? G.incl ?? 0) * Math.PI) / 180;
    esq.poner({ der: { muneca: m.mu, dedos: { ...G.dedos, ...m.dedos }, pulgar: { ...G.pulgar, ...m.pulgar } } });
    const con = toques[m.con ?? G.con],
      T = esq.G[con.seg],
      ref = v => enLado(v, zurda),
      P = v => [piel.p[v * 3], piel.p[v * 3 + 1], piel.p[v * 3 + 2]],
      gira = terna(
        [ref(giro(T.q, con.n)), ref(giro(T.q, con.u))],
        [uni(menos(esc(N, -Math.cos(incl)), esc(U, Math.sin(incl)))), uni(menos(esc(U, Math.cos(incl)), esc(N, Math.sin(incl))))],
      ),
      de = ref(aplicar(this.#mueve(con.v, esq, false), P(con.v))),
      a = menos(S.p, esc(N, m.hondo ?? 0.25)),
      va = p => mas(gira(menos(ref(p), de)), a);
    const base = this.m.v.length / 10,
      { m: normal, u8, paso } = piel;
    for (const v of vert) {
      const g = this.#mueve(v, esq, false);
      this.m.punto(
        va(aplicar(g, P(v))),
        gira(ref(giro(g.q, [normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]]))),
        GUANTE,
        (u8[v * paso + 10] / 63) * 0.5 + 0.5,
      );
    }
    for (const t of tri) this.m.i.push(base + t);
    // la manga
    const F = esq.G[esq.ix.prosup],
      W = esq.J[esq.ix.wrist].c,
      sigue = t => va(aplicar(F, mas(W, esc(this.eje, t)))),
      d = uni(menos(sigue(1), sigue(0))),
      [u, w] = ejes(d);
    this.m.tubo(
      [
        [CORTE + 1.2, 2.5, -1, 0],
        [CORTE - 1.4, 3.1, -1, -0.3],
        [CORTE - 1.7, 3.5, -1, 0.2],
        [CORTE - 1.4, 3.85, -0.3, 1],
        [CORTE + 1, 3.95, -0.05, 1],
        [CORTE + 13, 4.9, -0.1, 1],
        [CORTE + 13, 4.9, 1, 0],
        [CORTE + 13, 0.01, 1, 0],
      ],
      t => ({ p: sigue(t), d, u, w }),
      MANGA,
      22,
    );
    const j = esq.J[esq.ix.mcp3].c,
      dorso = va(aplicar(esq.G[esq.ix.wrist], menos(mas(esc(W, 0.35), esc(j, 0.65)), esc(toques.palma.n, 1.4))));
    return { ...S, dorso, puntos: [dorso, sigue(0), sigue(CORTE + 5), aplicar_(va, esq, 'dip3'), aplicar_(va, esq, 'ip1')] };
  }
  /** un papel entre el pulgar y el índice del paciente */
  #papel(izq) {
    const b = this.cuerpo,
      { p } = this.piel,
      v = this.toques[1].v,
      en = n => b.punto(n, izq ? 1 : 0),
      a = aplicar(this.#mueve(v, b, izq), enLado([p[v * 3], p[v * 3 + 1], p[v * 3 + 2]], izq)),
      n = uni(menos(esc(mas(en('pip2'), en('dip2')), 0.5), a)),
      [u, w] = ejes(n, uni(menos(en('mcp2'), en('wrist')))),
      Q = [
        [-1.6, -4.6],
        [11, -4.6],
        [11, 4.6],
        [-1.6, 4.6],
      ].map(([x, y]) => mas(a, mas(esc(u, x), esc(w, y))));
    this.m.cara(
      Q.map(q => mas(q, esc(n, 0.06))),
      n,
      PAPEL,
    );
    this.m.cara(Q, esc(n, -1), PAPEL);
  }
  /** flecha recta de largo l que empieza en p y va hacia d */
  #flecha(p, d, l, k, color) {
    const [u, w] = ejes(d);
    this.m.tubo(perfilFlecha(l, k), a => ({ p: mas(p, esc(d, a)), d, u, w }), color, 16);
    return [p, mas(p, esc(d, l))];
  }
  /** flecha que gira de a0 a a1 grados alrededor de un eje e que pasa por c; el ángulo se cuenta desde la dirección u */
  #arco(c, e, u, r, a0, a1, k, color) {
    const D = Math.PI / 180,
      s = Math.sign(a1 - a0),
      l = Math.abs(a1 - a0) * D * r,
      [x, y] = ejes(e, u),
      en = g => mas(c, mas(esc(x, r * Math.cos(g * D)), esc(y, r * Math.sin(g * D))));
    this.m.tubo(
      perfilFlecha(l, k, Math.ceil(Math.abs(a1 - a0) / 6)),
      a => {
        const g = a0 * D + (s * Math.min(a, l)) / r,
          fuera = mas(esc(x, Math.cos(g)), esc(y, Math.sin(g))),
          d = esc(mas(esc(x, -Math.sin(g)), esc(y, Math.cos(g))), s);
        return { p: mas(mas(c, esc(fuera, r)), esc(d, Math.max(0, a - l))), d, u: fuera, w: prod(d, fuera) };
      },
      color,
      16,
    );
    return [en(a0), en((a0 + a1) / 2), en(a1)];
  }
  /** Todo lo que acompaña a una exploración, en la postura que tiene ahora el cuerpo.
   *  q: { manos, flechas, camilla, k: tamaño de las flechas }. Una mano con f lleva su flecha: hacia dónde hace fuerza.
   *  Una flecha: { p: dónde nace, d: hacia dónde va } o, si gira, { p, e: eje, u: desde dónde se cuentan los grados, r, a0, a1 };
   *  c: articulación en la que nace, en vez de p; o: cuánto se aparta; de: 'paciente' si la fuerza es suya;
   *  fijo: sus direcciones no giran con el miembro, son las de la figura (x: izquierda del cuerpo, y: arriba, z: delante).
   *  marcas: [{ p: sitio de la piel que se señala con un punto rojo, r: su radio }] · papel: si lo sujeta entre el pulgar y el índice.
   *  Devuelve { malla: para ponObjetos, manos, flechas y marcas: por dónde pasa cada una } */
  pon({ manos = [], flechas = [], marcas = [], papel, camilla, k = 1 }, izq = false) {
    this.m = new Malla();
    const M = manos.map(m => {
        const s = this.#mano(m, izq);
        if (m.f) {
          const d = m.f === 'n' ? esc(s.n, -1) : uni(m.fijo ? enLado(m.f, izq !== !!m.otro) : s.gira(m.f)),
            l = 9 * k,
            // si empuja, la flecha llega al dorso de la mano; si tira, sale de él
            de = mas(mas(s.dorso, esc(d, punto(d, s.n) < -0.3 ? -l - 1.6 * k : 1.6 * k)), s.gira(m.o || [0, 0, 0]));
          s.flecha = this.#flecha(de, d, l, k, FLECHA.explora);
        }
        return s;
      }),
      F = flechas.map(f => {
        const b = this.cuerpo,
          lado = izq !== !!f.otro,
          s = this.sitio(f.p || b.J[b.ix[f.c]].c, lado, f.n),
          gira = f.fijo ? d => enLado(d, lado) : s.gira,
          c = f.c ? aplicar(b.G[b.seg(f.c, lado ? 1 : 0)], enLado(b.J[b.ix[f.c]].c, lado && b.ix[f.c] >= b.NM)) : s.p,
          de = mas(c, gira(f.o || [0, 0, 0])),
          g = k * (f.k || 1),
          color = FLECHA[f.de || 'explora'];
        return f.e
          ? this.#arco(de, uni(esc(gira(f.e), lado ? -1 : 1)), uni(gira(f.u)), f.r, f.a0, f.a1, g, color)
          : this.#flecha(de, uni(gira(f.d)), f.l ?? 9 * g, g, color);
      });
    const R = marcas.map(({ p, r = 0.62 }) => {
      const { p: c, n } = this.sitio(p, izq),
        [u, w] = ejes(n);
      this.m.tubo(
        BOLA.map(([a, b]) => [a * r, Math.max(0.001, b * r), a, b]),
        a => ({ p: mas(c, esc(n, a)), d: n, u, w }),
        MARCA,
        16,
      );
      return c;
    });
    if (papel) this.#papel(izq);
    for (const c of CAMILLAS[camilla] || []) this.m.caja(...c);
    const malla = this.m.datos();
    this.m = null;
    return { malla, manos: M, flechas: F, marcas: R };
  }
}
const aplicar_ = (va, esq, n) => va(aplicar(esq.G[esq.ix[n]], esq.J[esq.ix[n]].c));
const perfilFlecha = (l, k, tramos = 1) => {
  const r = 0.62 * k,
    R = 1.5 * k,
    c = Math.min(3.2 * k, l * 0.6);
  return [
    [0, 0.001, -1, 0],
    [0, r, -1, 0],
    ...Array.from({ length: tramos }, (_, i) => [((l - c) * i) / tramos, r, 0, 1]),
    [l - c, r, 0, 1],
    [l - c, r, -1, 0],
    [l - c, R, -1, 0],
    [l - c, R, R / c, 1],
    [l, 0.001, R / c, 1],
  ];
};
const BOLA = Array.from({ length: 9 }, (_, i) => [Math.sin((i / 8 - 0.5) * Math.PI), Math.cos((i / 8 - 0.5) * Math.PI)]);
/** la camilla, según cómo esté el paciente: [x, y, z, canto, color] */
const camilla = (alta, z0, z1, x = 36) => [
  [[-x, x], [alta - 6.5, alta], [z0, z1], 1.6, COLCHON],
  [[2 - x, x - 2], [alta - 10, alta - 6.5], [z0 + 2, z1 - 2], 0.6, BASTIDOR],
];
const CAMILLAS = {
  arriba: camilla(72.2, -90, 92),
  abajo: camilla(74.4, -75, 80),
  borde: camilla(72.2, -90, 5), // con la pelvis en el canto y las piernas por fuera
  lado: camilla(66.5, -90, 92),
  sentado: camilla(77, -44, 30, 40),
};
