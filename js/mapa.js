// Cuentas de los mapas de la piel: lleva las zonas de dolor.js y de nervios.js a la piel del modelo y busca desde dónde se ven mejor.
import { ZONAS, PUNTOS } from './dolor.js';

/** puntos gatillo que mandan dolor a una zona, primero los que la tienen de zona principal: [{ musculo, j, principal }] */
export function origenes(zona) {
  const R = [];
  for (const musculo in PUNTOS)
    PUNTOS[musculo].forEach((q, j) => {
      const principal = q.principal.includes(zona);
      if (principal || q.posible.includes(zona)) R.push({ musculo, j, principal });
    });
  return R.sort((a, b) => b.principal - a.principal);
}
/** el mismo punto en el lado que toca: los datos son del derecho */
export const enLado = ([x, y, z], izq) => [izq ? -x : x, y, z];

/** distancia de un punto de la piel, que mira hacia n, al borde de un trazo; negativa por dentro */
function borde({ a, b, r, d }, x, y, z, nx, ny, nz) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    qx = x - a[0],
    qy = y - a[1],
    qz = z - a[2],
    t = Math.min(1, Math.max(0, (qx * ux + qy * uy + qz * uz) / Math.max(ux * ux + uy * uy + uz * uz, 1e-5))),
    otra = Math.min(1, Math.max(0, -1.1 - 4 * (nx * d[0] + ny * d[1] + nz * d[2]))); // la otra cara de un brazo o de un dedo no cuenta
  return Math.hypot(qx - ux * t, qy - uy * t, qz - uz * t) - r + otra * 2.5 * r;
}

/** la piel de la mitad derecha, en reposo; la otra mitad es su reflejo */
export class Piel {
  constructor({ geo: { vtx, paso, idx } }) {
    const n = vtx.byteLength / paso,
      u = new Uint16Array(vtx),
      s = new Int8Array(vtx),
      V = (this.V = new Float32Array(n * 3)),
      N = (this.N = new Float32Array(n * 3));
    for (let v = 0; v < n; v++) {
      const k = (v * paso) >> 1;
      V.set([u[k] * 0.005 - 40, u[k + 1] * 0.005 - 1, u[k + 2] * 0.005 - 20], v * 3);
      let x = s[v * paso + 8] / 127,
        y = s[v * paso + 9] / 127;
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
      const l = Math.hypot(x, y, z);
      N.set([x / l, y / l, z / l], v * 3);
    }
    // de cada triángulo: centro, normal y superficie
    const T = idx.length / 3;
    this.C = new Float32Array(T * 3);
    this.D = new Float32Array(T * 3);
    this.A = new Float32Array(T);
    for (let t = 0; t < T; t++) {
      const [a, b, c] = [idx[t * 3] * 3, idx[t * 3 + 1] * 3, idx[t * 3 + 2] * 3],
        e = [0, 1, 2].map(i => V[b + i] - V[a + i]),
        f = [0, 1, 2].map(i => V[c + i] - V[a + i]);
      this.A[t] = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2;
      const m = [0, 1, 2].map(i => N[a + i] + N[b + i] + N[c + i]),
        l = Math.hypot(...m) || 1;
      for (let i = 0; i < 3; i++) {
        this.C[t * 3 + i] = (V[a + i] + V[b + i] + V[c + i]) / 3;
        this.D[t * 3 + i] = m[i] / l;
      }
    }
    this.hechos = new Map();
  }
  /** a qué cara del cuerpo da un punto de dentro: la media de la piel que tiene más cerca */
  cara(p) {
    const { C, D, A } = this,
      q = enLado(p, p[0] > 0),
      L = A.map((_, t) => Math.hypot(C[t * 3] - q[0], C[t * 3 + 1] - q[1], C[t * 3 + 2] - q[2])),
      cerca = L.reduce((a, b) => Math.min(a, b)),
      n = [0, 0, 0];
    L.forEach((l, t) => {
      const peso = A[t] * Math.max(0, 1 - (l - cerca) / 3) ** 2;
      if (peso) for (let i = 0; i < 3; i++) n[i] += peso * D[t * 3 + i];
    });
    const largo = Math.hypot(...n) || 1;
    return enLado(
      n.map(x => x / largo),
      p[0] > 0,
    );
  }
  /** el sitio de la piel más próximo a un punto: { p: dónde está, n: hacia dónde mira } */
  sitio([x, y, z]) {
    const { V, N } = this,
      k = x > 0 ? -1 : 1;
    let m = 0,
      d = 1e9;
    for (let i = 0; i < V.length; i += 3) {
      const e = (V[i] - x * k) ** 2 + (V[i + 1] - y) ** 2 + (V[i + 2] - z) ** 2;
      if (e < d) {
        d = e;
        m = i;
      }
    }
    return { p: [V[m] * k, V[m + 1], V[m + 2]], n: [N[m] * k, N[m + 1], N[m + 2]] };
  }
  /** los trazos de una zona, { t } o una de las ZONAS: [{ a, b: extremos, r: radio, d: hacia dónde mira ahí la piel }] */
  trazos(zona, izq = false) {
    if (!zona.t) zona = ZONAS[zona];
    let L = this.hechos.get(zona);
    if (!L) {
      L = zona.t.flatMap(([r, ...q]) => {
        const P = [];
        for (let i = 0; i < q.length; i += 3) P.push(q.slice(i, i + 3));
        if (P.length < 2) P.push(P[0]);
        return P.slice(1).map((b, i) => {
          const [m, n] = [this.sitio(P[i]).n, this.sitio(b).n],
            s = m.map((x, k) => x + n[k]),
            l = Math.hypot(...s) || 1;
          return { a: P[i], b, r, d: s.map(x => x / l) };
        });
      });
      this.hechos.set(zona, L);
    }
    return izq ? L.map(t => ({ a: enLado(t.a, true), b: enLado(t.b, true), r: t.r, d: enLado(t.d, true) })) : L;
  }
  /** trozos de piel que quedan dentro de unos trazos: [{ p: centro, n: normal, s: superficie }] */
  dentro(L) {
    const { C, D, A } = this,
      R = [],
      caja = [0, 1, 2].map(i => [
        Math.min(...L.map(t => Math.min(t.a[i], t.b[i]) - t.r)),
        Math.max(...L.map(t => Math.max(t.a[i], t.b[i]) + t.r)),
      ]);
    for (const k of [1, -1])
      for (let t = 0; t < A.length; t++) {
        const x = C[t * 3] * k,
          y = C[t * 3 + 1],
          z = C[t * 3 + 2];
        if (x < caja[0][0] || x > caja[0][1] || y < caja[1][0] || y > caja[1][1] || z < caja[2][0] || z > caja[2][1]) continue;
        const n = [D[t * 3] * k, D[t * 3 + 1], D[t * 3 + 2]];
        if (L.some(q => borde(q, x, y, z, ...n) < 0)) R.push({ p: [x, y, z], n, s: A[t] });
      }
    return R;
  }
  /** la zona de una tabla que hay en un sitio de la piel o, si no hay ninguna, la más próxima a menos de «fuera» centímetros */
  zonaEn(p, fuera = 3.5, tabla = ZONAS) {
    const q = enLado(p, p[0] > 0),
      { n } = this.sitio(q);
    let zona = null,
      nota = 1 + fuera;
    for (const z in tabla)
      for (const t of this.trazos(tabla[z])) {
        // entre dos que se pisan gana aquella a la que el toque cae más al centro
        const e = borde(t, ...q, ...n),
          m = e < 0 ? 1 + e / t.r : 1 + e;
        if (m < nota) {
          nota = m;
          zona = z;
        }
      }
    return zona;
  }
}

/** hacia dónde mira la superficie de una pieza en un vértice, en el lado que toca y sin postura */
export function normalDe({ geo: { vtx, paso } }, v, izq) {
  const s = new Int8Array(vtx, v * paso + 8, 2),
    [x, y] = [s[0] / 127, s[1] / 127],
    z = 1 - Math.abs(x) - Math.abs(y),
    n = z < 0 ? [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1), z] : [x, y, z],
    l = Math.hypot(...n);
  return enLado(
    n.map(q => q / l),
    izq,
  );
}

const de = (n, f) => -(n[0] * f[0] + n[1] * f[1] + n[2] * f[2]); // 1 si mira hacia quien ve, -1 si da la espalda
/** ¿se ve ese trozo de superficie? Mira hacia la cámara y no tiene nada delante (tras M.visibles) */
export function aLaVista(M, { p, n }, fondo = 1.6, minimo = 0.15) {
  const d = p.map((x, i) => x - M.ojo[i]),
    l = Math.hypot(...d);
  return de(n, d) > minimo * l && !M.tapado(p, fondo);
}
/** Busca desde dónde se ve mejor algo y devuelve { az, el }.
 *  muestras: { p, n: hacia dónde mira, s: cuánto cuenta, velo: si lo translúcido lo tapa } · marco(vista): la cámara que lo encuadra
 *  velos: lo que vale «velo» cuando no se dice
 *  desde: la vista que ya hay, que gana si las otras no son claramente mejores */
export function mirador(M, muestras, marco, velos = true, desde = null) {
  const paso = Math.ceil(muestras.length / 260),
    Q = muestras.filter((_, i) => i % paso === 0),
    total = Q.reduce((t, q) => t + q.s, 0) || 1,
    nota = (f, vale, G = Q) => G.reduce((t, q) => t + (vale(q) ? q.s * Math.max(0, de(q.n, f)) : 0), 0) / total,
    grupos = [true, false].map(velo => [velo, Q.filter(q => (q.velo ?? velos) === velo)]).filter(g => g[1].length),
    V = [];
  // primero, cuánto quedaría de cara desde cada dirección; luego, de mejor a peor, cuánto de eso no lo tapa nada
  for (const el of [4, 32, -26, 62, -62])
    for (let az = -150; az <= 180; az += 30) {
      const { f } = M.ejesDe({ az, el }),
        pega = Math.abs(el) / 240 + (az % 90 ? 0.05 : 0);
      V.push({ az, el, f, pega, n: nota(f, () => true) - pega });
    }
  if (desde) {
    const { f } = M.ejesDe(desde);
    V.push({ ...desde, f, pega: -0.25, n: nota(f, () => true) + 0.25 });
  }
  V.sort((a, b) => b.n - a.n);
  const antes = M.cam;
  let mejor = null;
  for (const v of V.slice(0, 10)) {
    if (mejor?.n >= v.n) break; // ni sin nada delante ganaría
    M.cam = marco({ az: v.az, el: v.el });
    M.matrices(M.cw, M.ch);
    v.n = -v.pega;
    for (const [velo, G] of grupos) {
      M.visibles(128, velo);
      v.n += nota(v.f, q => !M.tapado(q.p, velo ? 1.6 : 0.8), G);
    }
    if (!(mejor?.n >= v.n)) mejor = v;
  }
  M.cam = antes;
  M.matrices(M.cw, M.ch);
  return { az: mejor.az, el: mejor.el };
}
