// Cinemática: a partir de una postura (grados por articulación) calcula la
// transformación de cada segmento rígido como cuaternión dual (2 téxeles RGBA32F).

const D = Math.PI / 180;
const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const qEje = (e, g) => {
  const s = Math.sin((g * D) / 2);
  return [e[0] * s, e[1] * s, e[2] * s, Math.cos((g * D) / 2)];
};
const giro = (q, v) => {
  const [x, y, z, w] = q,
    tx = 2 * (y * v[2] - z * v[1]),
    ty = 2 * (z * v[0] - x * v[2]),
    tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
};
const mas = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const largo = v => Math.hypot(v[0], v[1], v[2]);
const uni = v => {
  const l = largo(v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const esc = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
const prod = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const entre = (a, b) => {
  const c = prod(a, b),
    w = 1 + punto(a, b);
  const q = [c[0], c[1], c[2], w],
    l = Math.hypot(...q) || 1;
  return q.map(x => x / l);
};

/** transformación rígida x' = q·x·q* + t */
const REPOSO = { q: [0, 0, 0, 1], t: [0, 0, 0] };
const entorno = (q, c, d = [0, 0, 0]) => ({ q, t: menos(mas(c, d), giro(q, c)) });
const comp = (A, B) => ({ q: qMul(A.q, B.q), t: mas(giro(A.q, B.t), A.t) });
const inversa = ({ q: [x, y, z, w], t }) => ({ q: [-x, -y, -z, w], t: esc(giro([-x, -y, -z, w], t), -1) });
export const aplicar = (G, p) => mas(giro(G.q, p), G.t);

// reparto por nivel vertebral (grados relativos): flexo-extensión, inclinación, rotación
const LUMB = [
  [17, 3, 1],
  [16, 6, 2],
  [15, 8, 2],
  [14, 6, 2],
  [12, 6, 2],
  [12, 8, 2],
];
const DORS = [
  [12, 9, 2],
  [9, 7, 2],
  [6, 6, 4],
  [6, 6, 6],
  [6, 6, 7],
  [5, 6, 7],
  [4, 6, 8],
  [1.5, 2, 1],
  [1.5, 2, 1],
  [1.5, 1.5, 1],
  [1.5, 1.5, 1],
]; // T1–T5 casi en bloque: las costillas verdaderas las une el esternón
const CERV = [
  [9, 4, 2],
  [17, 7, 6],
  [20, 8, 7],
  [20, 11, 7],
  [15, 11, 7],
  [10, 10, 3],
  [20, 5, 40],
  [25, 5, 5],
];
const norma = (t, k) => {
  const s = t.reduce((a, r) => a + r[k], 0);
  return t.map(r => r[k] / s);
};
const TRONCO = [0, 1, 2].map(k => norma([...LUMB, ...DORS], k)),
  CUELLO = [0, 1, 2].map(k => norma(CERV, k));

export class Esqueleto {
  constructor(rig) {
    this.J = rig.joints;
    this.SC = rig.SC;
    this.AC = rig.AC;
    this.NM = rig.nm;
    this.NR = this.J.length - this.NM;
    this.n = this.NM + 2 * this.NR;
    this.ix = {};
    this.J.forEach((j, i) => {
      this.ix[j.n] = i;
    });
    this.datos = new Float32Array(this.n * 8);
    this.G = new Array(this.n).fill(REPOSO);
    this.poner({});
  }

  /** posición actual del centro de una articulación */
  punto(nombre, lado = 0) {
    const c = this.J[this.ix[nombre]].c;
    return aplicar(this.G[this.seg(nombre, lado)], lado ? [-c[0], c[1], c[2]] : c);
  }

  /** índice de segmento a partir del nombre de articulación y el lado (0 derecho, 1 izquierdo) */
  seg(nombre, lado = 0) {
    const i = this.ix[nombre];
    return i >= this.NM ? i + lado * this.NR : i;
  }

  /**
   * postura: { tronco:[flex,incl,rot], cuello:[…], mandibula:[apertura,avance,lateral], hioides:cm,
   *            der:{…}, izq:{…} }  — todo en grados salvo los desplazamientos (cm): traslado, hioides, rotula y los cajones
   *            raiz: dónde se coloca todo el cuerpo, como { q, t }, en vez de pelvis y traslado
   *            roto: { articulación: { t: [x,y,z], g: grados, eje, c: centro } }, lo que se desplaza en una fractura o en una luxación.
   *            Va en der o en izq; los niveles de la columna, fuera, y ahí g es flexión
   */
  poner(P) {
    const G = this.G,
      J = this.J,
      X = [1, 0, 0],
      Y = [0, 1, 0],
      Z = [0, 0, 1];
    const [tf, ti, tr] = P.tronco || [0, 0, 0],
      [cf, ci, cr] = P.cuello || [0, 0, 0];
    const vert = (j, f, a, r) => {
      const { g = 0, t } = P.roto?.[j.n] || {};
      return entorno(qMul(qMul(qEje(j.r, r), qEje(j.a, a)), qEje(j.f, f + g)), j.c, t);
    };
    G[0] = REPOSO;
    if (P.pelvis)
      G[0] = entorno(qMul(qEje(X, P.pelvis[0]), qMul(qEje(Z, P.pelvis[1] || 0), qEje(Y, -(P.pelvis[2] || 0)))), [0, 86, -0.5]);
    if (P.traslado) G[0] = { q: G[0].q, t: mas(G[0].t, P.traslado) };
    if (P.raiz) G[0] = P.raiz;
    let k = 0,
      c = 0;
    for (let i = 1; i < this.NM - 2; i++) {
      const j = J[i],
        cer = j.n[0] === 'C';
      const L = cer
        ? vert(j, cf * CUELLO[0][c], ci * CUELLO[1][c], cr * CUELLO[2][c])
        : vert(j, tf * TRONCO[0][k], ti * TRONCO[1][k], tr * TRONCO[2][k]);
      cer ? c++ : k++;
      G[i] = comp(G[this.ix[j.p]], L);
    }
    const craneo = this.ix['C0-C1'];
    {
      // mandíbula: giro alrededor de los cóndilos, que además se deslizan hacia delante y abajo
      const j = J[this.ix.jaw],
        [ab, av, la] = P.mandibula || [0, 0, 0],
        s = Math.min(1, Math.max(0, (ab - 4) / 22));
      G[this.ix.jaw] = comp(
        G[craneo],
        entorno(qMul(qEje(Y, -la * 0.7), qEje(X, ab)), j.c, [-la * 0.04, -0.45 * s - 0.25 * av, 0.95 * s + av]),
      );
      const h = J[this.ix.hyoid],
        e = P.hioides || 0;
      // el hioides y la laringe acompañan a medias a la columna cervical y a la cabeza
      const a = G[this.ix['C5-C6']],
        b = G[craneo],
        q = a.q.map((v, i) => v + b.q[i]),
        l = Math.hypot(...q),
        m = q.map(v => v / l);
      const c = esc(mas(aplicar(a, h.c), aplicar(b, h.c)), 0.5);
      G[this.ix.hyoid] = comp({ q: m, t: menos(c, giro(m, h.c)) }, entorno([0, 0, 0, 1], h.c, [0, e, e * 0.55]));
    }
    for (const lado of [0, 1]) this.#lado(P[lado ? 'izq' : 'der'] || {}, lado);
    // cuaterniones duales con signo continuo (sin corrección de antípodas en el sombreador)
    const o = this.datos;
    for (let i = 0; i < this.n; i++) {
      const { q, t } = G[i],
        k = i * 8;
      o[k] = q[0];
      o[k + 1] = q[1];
      o[k + 2] = q[2];
      o[k + 3] = q[3];
      o[k + 4] = 0.5 * (t[0] * q[3] + t[1] * q[2] - t[2] * q[1]);
      o[k + 5] = 0.5 * (-t[0] * q[2] + t[1] * q[3] + t[2] * q[0]);
      o[k + 6] = 0.5 * (t[0] * q[1] - t[1] * q[0] + t[2] * q[3]);
      o[k + 7] = -0.5 * (t[0] * q[0] + t[1] * q[1] + t[2] * q[2]);
    }
    return o;
  }

  // Se calcula todo como si fuera el lado derecho; el izquierdo es su reflejo en x.
  #lado(p, lado) {
    const { J, ix, NM, NR, G } = this;
    const refl = T => (lado ? { q: [T.q[0], -T.q[1], -T.q[2], T.q[3]], t: [-T.t[0], T.t[1], T.t[2]] } : T);
    const padre = n => refl(G[ix[n]]),
      W = {};
    const pon = (n, T) => {
      const j = J[ix[n]],
        f = p.roto?.[n];
      if (f) {
        const B = W[j.p] || padre(j.p);
        T = comp(comp(comp(B, entorno(qEje(uni(f.eje || j.f), f.g || 0), f.c || j.c, f.t)), inversa(B)), T);
      }
      W[n] = T;
      G[ix[n] + (lado ? NR : 0)] = refl(T);
    };
    const art = (n, f = 0, a = 0, r = 0, d, base) => {
      const j = J[ix[n]];
      const q = qMul(qMul(qEje(j.a, a), qEje(j.f, f)), qEje(j.r, r));
      pon(n, comp(base || W[j.p] || padre(j.p), entorno(q, j.c, d)));
    };
    // ---- cintura escapular
    const T5 = padre('T5-T6'),
      e = p.escapula || {},
      js = J[ix.scap],
      SC = this.SC,
      AC = this.AC;
    let S = entorno(qMul(qEje([0, 1, 0], e.pro || 0), qMul(qEje(js.a, e.rot || 0), qEje([-1, 0, 0], e.inc || 0))), js.c, [
      0,
      e.ele || 0,
      0,
    ]);
    const eje = [-1.5, 0, 0.5]; // la protracción gira alrededor del tórax
    S = {
      q: S.q,
      t: mas(
        menos(S.t, [0, 0, 0]),
        menos(menos(giro(qEje([0, 1, 0], e.pro || 0), menos(js.c, eje)), menos(js.c, eje)), [0, 0, 0]),
      ),
    };
    const L = largo(menos(AC, SC));
    for (let i = 0; i < 2; i++) {
      const a = aplicar(S, AC),
        d = uni(menos(a, SC));
      S = { q: S.q, t: mas(S.t, menos(mas(SC, esc(d, L)), a)) };
    }
    const d0 = uni(menos(AC, SC)),
      d1 = uni(menos(aplicar(S, AC), SC));
    const Q = qMul(entre(d0, d1), qEje(d0, -(e.rot || 0) * 0.55));
    pon('clav', comp(T5, entorno(Q, SC)));
    pon('scap', comp(T5, S));
    // ---- húmero: se orienta respecto al tórax y su centro viaja con la escápula
    const h = p.hombro || {},
      jh = J[ix.gh],
      c1 = aplicar(p.roto?.scap ? comp(inversa(T5), W.scap) : S, jh.c);
    // elevación en un plano: 0 = frontal (abducción), 90 = sagital (flexión)
    const pl = (h.plano ?? 0) * D,
      ax = uni([-Math.sin(pl), 0, -Math.cos(pl)]);
    let q = qMul(qEje(ax, h.elev || 0), [0, 0, 0, 1]);
    if (h.previa) q = qMul(q, qEje([0, 0, -1], h.previa));
    if (h.horiz) q = qMul(qEje([0, 1, 0], h.horiz), q);
    q = qMul(q, qEje(jh.r, h.rot || 0));
    pon('gh', comp(T5, { q, t: menos(c1, giro(q, jh.c)) }));
    // ---- codo, antebrazo, muñeca
    art('elbow', p.codo || 0, p.codoValgo || 0);
    art('prosup', 0, 0, p.pron || 0);
    const m = p.muneca || [0, 0];
    art('wrist', m[0], m[1]);
    // ---- mano: dedos = { f:[mcp,pip,dip], sep:grados, uno:{i:[…]} }
    const de = p.dedos || {},
      f = de.f || [0, 0, 0],
      sep = de.sep || 0;
    const abre = { 2: 1, 3: 0, 4: -0.85, 5: -1.6 };
    art('cmc5', (de.uno?.[5]?.[0] ?? f[0]) * 0.12 + (de.op || 0) * 14, 0, (de.op || 0) * -8);
    for (let i = 2; i <= 5; i++) {
      const u = de.uno?.[i] || f;
      art('mcp' + i, u[0], abre[i] * sep, 0);
      art('pip' + i, u[1]);
      art('dip' + i, u[2]);
    }
    const g = p.pulgar || {};
    art('cmc1', g.cmc || 0, g.abd || 0, g.rot || 0);
    art('mcp1', g.mcp || 0);
    art('ip1', g.ip || 0);
    // ---- cadera, rodilla, rótula, tobillo, pie
    const c = p.cadera || {},
      jc = J[ix.hip];
    const qc = qMul(qMul(qEje(jc.a, c.abd || 0), qEje(jc.f, c.flex || 0)), qEje(jc.r, c.rot || 0));
    pon('hip', comp(padre('root'), entorno(qc, jc.c)));
    const r = p.rodilla || 0,
      jr = J[ix.knee],
      rt = p.rodillaRot || 0,
      qf = qEje(jr.f, r);
    // lo que cede en una exploración: la tibia hacia delante (cm) y hacia fuera (valgo, en grados)
    const cede = giro(qf, [0, 0, p.rodillaCajon || 0]);
    pon(
      'knee',
      comp(
        W.hip,
        entorno(
          qMul(qMul(qf, qEje(jr.r, rt)), qEje([0, 0, -1], p.rodillaValgo || 0)),
          jr.c,
          mas([0, 0, -0.35 * Math.sin(Math.min(90, Math.max(0, r)) * D)], cede),
        ),
      ),
    );
    {
      // la rótula se hunde en la tróclea a medida que rodea los cóndilos
      const jp = J[ix.patella],
        gr = r * 0.66,
        k = Math.min(2.05, 0.0165 * Math.max(0, r));
      art('patella', gr, 0, 0, mas(esc(giro(qEje(jp.f, gr), [0, 0.22, -0.9755]), k), [-(p.rotula || 0), 0, 0]));
    }
    const t = p.tobillo || 0;
    art('ankle', t, 0, 0, [0, 0, p.tobilloCajon || 0]);
    art('subtalar', 0, p.inversion || 0);
    const pd = p.dedosPie || [0, 0, 0],
      ps = p.dedosPieSep || 0;
    art('mtp1', p.hallux?.[0] ?? pd[0], ps);
    art('tip1', p.hallux?.[1] ?? pd[1]);
    for (let i = 2; i <= 5; i++) {
      art('mtp' + i, pd[0], (2 - i) * ps * 0.7);
      art('tpip' + i, pd[1]);
      art('tdip' + i, pd[2]);
    }
    const o = p.ojo || (lado ? [0, 0] : [0, 0]);
    pon('eye', comp(padre('C0-C1'), entorno(qMul(qEje([0, 1, 0], o[0]), qEje([1, 0, 0], -o[1])), J[ix.eye].c)));
  }
}
export { giro, mas, menos, esc, prod, punto, uni, qEje, entorno };
