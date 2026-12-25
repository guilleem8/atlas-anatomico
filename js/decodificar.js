// Lee los archivos de geometría (datos/huesos.json, datos/musculos.json…): triángulos en cola de aristas y
// atributos guardados como diferencia respecto a una predicción por paralelogramo.

export async function descargar(url, alAvanzar) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No se pudo cargar ${url} (${r.status})`);
  let crudo;
  if (r.body && r.body.getReader) {
    const lector = r.body.getReader(),
      trozos = [];
    let n = 0;
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      trozos.push(value);
      n += value.length;
      alAvanzar?.(value.length);
    }
    crudo = new Uint8Array(n);
    let o = 0;
    for (const t of trozos) {
      crudo.set(t, o);
      o += t.length;
    }
  } else {
    crudo = new Uint8Array(await r.arrayBuffer());
    alAvanzar?.(crudo.length);
  }
  return crudo;
}

export const json = async (url, alAvanzar) => JSON.parse(new TextDecoder().decode(await descargar(url, alAvanzar)));

/** Cada capa viaja como una lista JSON de trozos en base64 de un flujo «deflate»; devuelve los bytes originales. */
export async function descomprimir(trozos) {
  const partes = trozos.map(t => {
    const s = atob(t),
      b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  });
  const flujo = new Blob(partes).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

const dz = z => (z >>> 1) ^ -(z & 1);
const respiro = () => new Promise(r => setTimeout(r, 0));
/** para trabajos largos: cada 12 ms deja pasar lo que esté esperando, como un dedo que arrastra o un fotograma */
const turnos = () => {
  let reloj = performance.now();
  return async () => {
    if (performance.now() - reloj < 12) return;
    await respiro();
    reloj = performance.now();
  };
};

/** Devuelve { vtx: ArrayBuffer intercalado, paso, idx: Uint32Array, clase } y anota en cada pieza su rango. */
export async function decodificar(raw, capa, piezas) {
  const st = capa.st,
    cur = {};
  for (const k in st) cur[k] = st[k][0];
  const musc = !!st.V0,
    hueso = !!st.U,
    paso = musc || hueso ? 28 : 20;
  const buf = new ArrayBuffer(capa.nv * paso);
  const u16 = new Uint16Array(buf),
    u8 = new Uint8Array(buf),
    i8 = new Int8Array(buf),
    i16 = new Int16Array(buf);
  const idx = new Uint32Array(capa.nt * 3);
  const maxV = piezas.reduce((m, p) => Math.max(m, p.nv), 0);
  const R = new Int32Array(maxV * 3),
    X = new Int32Array(maxV),
    sum = new Int32Array(maxV);
  const pesos = new Uint8Array(maxV * 8);
  const E = new Int32Array(48),
    F = new Int32Array(16);
  const turno = turnos();
  let v0 = 0,
    t0 = 0;

  const lee16 = (k, n) => {
    // residuo zigzag en dos planos de bytes
    const a = cur[k + '0'],
      b = cur[k + '1'];
    cur[k + '0'] += n;
    cur[k + '1'] += n;
    return i => dz(raw[a + i] | (raw[b + i] << 8));
  };
  const lee8 = k => {
    const a = cur[k];
    return i => dz(raw[a + i]);
  };
  const media = (res, n) => {
    // predicción: media de los dos vecinos
    X[0] = res(0);
    for (let i = 1; i < n; i++) X[i] = res(i) + ((X[R[3 * i]] + X[R[3 * i + 1]] + 1) >> 1);
  };
  const paral = (res, n) => {
    // predicción: medio paralelogramo
    X[0] = res(0) + 16384;
    for (let i = 1; i < n; i++) {
      const s = X[R[3 * i]] + X[R[3 * i + 1]];
      X[i] = res(i) + ((3 * s - 2 * X[R[3 * i + 2]] + 2) >> 2);
    }
  };

  for (let pi = 0; pi < piezas.length; pi++) {
    const p = piezas[pi],
      nv = p.nv,
      nt = p.nt;
    p.v0 = v0;
    p.i0 = t0 * 3;
    p.ni = nt * 3;
    // ---- triángulos
    let ep = 0,
      fp = 0,
      nx = 0,
      last = 0,
      ci = 0,
      w = t0 * 3;
    E.fill(-1);
    F.fill(-1);
    R[0] = R[1] = R[2] = -1;
    const cA = cur.A,
      C = lee16('C', p.nc);
    const nuevo = (a, b, o) => {
      const c = nx++;
      R[3 * c] = a;
      R[3 * c + 1] = b;
      R[3 * c + 2] = o;
      F[fp & 15] = c;
      fp++;
      return c;
    };
    const lejos = () => {
      const c = nx - C(ci++);
      F[fp & 15] = c;
      fp++;
      return c;
    };
    const arista = (a, b, o) => {
      const e = (ep++ & 15) * 3;
      E[e] = a;
      E[e + 1] = b;
      E[e + 2] = o;
    };
    for (let t = 0; t < nt; t++) {
      const cod = raw[cA + t],
        f = cod >> 4,
        q = cod & 15;
      let a, b, c;
      if (f < 15) {
        const e = ((ep - 1 - f) & 15) * 3;
        a = E[e];
        b = E[e + 1];
        c = q === 0 ? nuevo(a, b, E[e + 2]) : q === 15 ? lejos() : F[(fp - q) & 15];
      } else {
        let pv = last;
        const tri = [0, 0, 0];
        for (let s = 0; s < 3; s++) {
          const k = raw[cur.B++];
          pv = tri[s] = k === 0 ? (nx === 0 ? nuevo(-1, -1, -1) : nuevo(pv, pv, pv)) : k === 15 ? lejos() : F[(fp - k) & 15];
        }
        [a, b, c] = tri;
        arista(b, a, c);
      }
      arista(c, b, a);
      arista(a, c, b);
      last = c;
      idx[w++] = a + v0;
      idx[w++] = b + v0;
      idx[w++] = c + v0;
    }
    cur.A += nt;
    // ---- posición (rejilla de 0,005 cm) y pieza
    const sh = 2 - p.s,
      P = paso >> 1;
    for (let d = 0; d < 3; d++) {
      paral(lee16('P' + d, nv), nv);
      for (let i = 0, o = v0 * P + d; i < nv; i++, o += P) u16[o] = X[i] << sh;
    }
    for (let i = 0, o = v0 * P + 3; i < nv; i++, o += P) u16[o] = pi;
    // ---- normal, oclusión, clase de material
    for (let d = 0; d < 2; d++) {
      media(lee16('N' + d, nv), nv);
      for (let i = 0, o = v0 * paso + 8 + d; i < nv; i++, o += paso) i8[o] = X[i];
    }
    media(lee8('O'), nv);
    cur.O += nv;
    for (let i = 0, o = v0 * paso + 10; i < nv; i++, o += paso) i8[o] = X[i];
    if (typeof p.c === 'number') for (let i = 0, o = v0 * paso + 11; i < nv; i++, o += paso) i8[o] = p.c;
    else {
      const a = cur.M;
      cur.M += nv;
      for (let i = 0, o = v0 * paso + 11; i < nv; i++, o += paso) {
        X[i] = (raw[a + i] + (R[3 * i] >= 0 ? X[R[3 * i]] : 0)) & 255;
        i8[o] = p.c[X[i]];
      }
    }
    // ---- pesos: hasta cuatro segmentos por vértice
    if (typeof p.g === 'number') {
      for (let i = 0, o = v0 * paso + 12; i < nv; i++, o += paso) {
        u8[o] = p.g;
        u8[o + 4] = 255;
      }
    } else {
      sum.fill(255, 0, nv);
      pesos.fill(0, 0, nv * 8);
      for (let k = 1; k < p.g.length; k++) {
        const a = cur.W,
          b = cur.X;
        cur.W += nv;
        cur.X += nv;
        media(i => dz(raw[a + i] | (raw[b + i] << 8)), nv);
        for (let i = 0; i < nv; i++)
          if (X[i] > 0) {
            sum[i] -= X[i];
            for (const j of [1, 2, 3, 0])
              if (!pesos[i * 8 + 4 + j]) {
                pesos[i * 8 + j] = p.g[k];
                pesos[i * 8 + 4 + j] = X[i];
                break;
              }
          }
      }
      for (let i = 0, o = v0 * paso + 12; i < nv; i++, o += paso) {
        if (sum[i] > 0) {
          pesos[i * 8] = p.g[0];
          pesos[i * 8 + 4] = sum[i];
        }
        for (let j = 0; j < 8; j++) u8[o + j] = pesos[i * 8 + j];
      }
    }
    // ---- tendón, recorrido origen→inserción y coordenadas de fibra
    if (st.D) {
      if (musc) {
        media(lee8('D'), nv);
        for (let i = 0, o = v0 * paso + 20; i < nv; i++, o += paso) u8[o] = X[i] * 8.2;
      }
      cur.D += nv;
    }
    if (p.f) {
      media(lee16('V', nv), nv);
      for (let i = 0, o = v0 * paso + 21; i < nv; i++, o += paso) u8[o] = X[i];
      for (let d = 0; d < 2; d++) {
        media(lee16('Q' + d, nv), nv);
        for (let i = 0, o = v0 * P + 11 + d; i < nv; i++, o += P) i16[o] = X[i];
      }
    } else if (musc) for (let i = 0, o = v0 * paso + 21; i < nv; i++, o += paso) u8[o] = 0;
    // ---- hueso: oclusión propia, relieve, rugosidad, poros y dirección del grano
    if (hueso) {
      for (const [d, k, f] of [
        [20, 'U', 8.226],
        [21, 'K', 8.226],
        [22, 'G', 17],
        [23, 'Y', 17],
      ]) {
        media(lee8(k), nv);
        cur[k] += nv;
        for (let i = 0, o = v0 * paso + d; i < nv; i++, o += paso) u8[o] = X[i] * f;
      }
      for (let d = 0; d < 2; d++) {
        media(lee8('T' + d), nv);
        cur['T' + d] += nv;
        for (let i = 0, o = v0 * paso + 24 + d; i < nv; i++, o += paso) i8[o] = X[i];
      }
    }
    v0 += nv;
    t0 += nt;
    await turno();
  }
  return { vtx: buf, paso, idx, clase: musc ? 'musculo' : hueso ? 'hueso' : '' };
}

/** Prolonga un poco el borde de cada región de la piel por debajo de la vecina: así no queda ninguna rendija entre las
    dos por la que asome lo de dentro. Los bordes libres (párpados, labios, orificios de la nariz) se dejan como están. */
export async function solapar({ vtx, paso, idx, clase }, piezas, ancho = 0.05, hondo = 0.08) {
  const P = paso >> 1,
    u16 = new Uint16Array(vtx),
    sitio = v => u16[v * P] + 65536 * (u16[v * P + 1] + 65536 * u16[v * P + 2]),
    pos = v => [0, 1, 2].map(d => u16[v * P + d] * 0.005),
    resta = (a, b) => a.map((x, d) => x - b[d]),
    cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    suma = (a, b) => a.map((x, d) => x + b[d]),
    unidad = a => a.map(x => x / (Math.hypot(...a) || 1)),
    cara = t => cruz(resta(pos(idx[t + 1]), pos(idx[t])), resta(pos(idx[t + 2]), pos(idx[t]))),
    normales = [],
    bordes = [], // de cada pieza, sus aristas de un solo triángulo
    turno = turnos();
  for (const p of piezas) {
    const m = new Map(),
      reparte = cual => {
        const N = new Map();
        for (let t = p.i0; t < p.i0 + p.ni; t += 3) {
          const S = [0, 1, 2].map(j => sitio(idx[t + j])),
            n = cual(t, S);
          for (const s of S) N.set(s, suma(N.get(s) || [0, 0, 0], n));
        }
        return N;
      },
      N = reparte(cara);
    // normal de cada punto: la de los triángulos que lo rodean y la de sus vecinos, para que ninguna astilla del revés la tuerza
    normales.push(reparte((t, S) => S.map(s => N.get(s)).reduce(suma)));
    for (let t = p.i0; t < p.i0 + p.ni; t += 3)
      for (let j = 0; j < 3; j++) {
        const a = idx[t + j],
          b = idx[t + ((j + 1) % 3)],
          A = sitio(a),
          B = sitio(b);
        if (A === B) continue;
        const k = A < B ? A + '_' + B : B + '_' + A;
        m.set(k, m.has(k) ? null : [a, b, t]);
      }
    bordes.push([...m.values()].filter(Boolean));
    await turno();
  }
  // por dónde pasa el borde de cada pieza, en casillas de 3 mm; a la mitad izquierda se llega por el plano medio
  const casillas = new Map(),
    G = 0.3,
    puntos = ([a, b]) => {
      const A = pos(a),
        d = resta(pos(b), A),
        n = Math.ceil(Math.hypot(...d) / G);
      return Array.from({ length: n + 1 }, (_, i) => A.map((x, k) => Math.round((x + (d[k] * i) / n) / G)));
    };
  for (const [pi, L] of bordes.entries()) {
    for (const e of L)
      for (const c of puntos(e)) {
        const k = c.join();
        casillas.set(k, casillas.has(k) && casillas.get(k) !== pi ? -1 : pi);
      }
    await turno();
  }
  const vecina = (c, pi) => {
    if (Math.abs(c[0] - 40 / G) <= 1) return true;
    for (let i = 0; i < 27; i++) {
      const q = casillas.get([c[0] + (i % 3) - 1, c[1] + (((i / 3) | 0) % 3) - 1, c[2] + ((i / 9) | 0) - 1].join());
      if (q !== undefined && q !== pi) return true;
    }
    return false;
  };
  const base = vtx.byteLength / paso,
    nuevos = [],
    tri = [];
  for (const [pi, L] of bordes.entries()) {
    const p = piezas[pi],
      hecho = new Map(), // vértice del borde → [hacia fuera, número del nuevo]
      si = L.filter(e => puntos(e).every(c => vecina(c, pi)));
    for (const e of si) {
      const n = normales[pi].get(sitio(e[0])),
        g = cara(e[2]);
      if (g[0] * n[0] + g[1] * n[1] + g[2] * n[2] < 0) [e[0], e[1]] = [e[1], e[0]];
      const [a, b] = e,
        ab = resta(pos(b), pos(a));
      for (const v of [a, b]) {
        const s = sitio(v),
          x = hecho.get(s) || { v, n: unidad(normales[pi].get(s)), d: [0, 0, 0], i: base + nuevos.push(null) - 1 };
        x.d = suma(x.d, unidad(cruz(ab, x.n)));
        hecho.set(s, x);
      }
    }
    for (const { v, n, d, i } of hecho.values()) nuevos[i - base] = [v, n, unidad(d)];
    tri.push(idx.subarray(p.i0, p.i0 + p.ni));
    const mas = [];
    for (const [a, b] of si) {
      const a2 = hecho.get(sitio(a)).i,
        b2 = hecho.get(sitio(b)).i;
      mas.push(b, a, a2, b, a2, b2);
    }
    tri.push(mas);
    await turno();
  }
  const vtx2 = new Uint8Array(vtx.byteLength + nuevos.length * paso),
    v16 = new Uint16Array(vtx2.buffer),
    idx2 = new Uint32Array(tri.reduce((s, t) => s + t.length, 0));
  vtx2.set(new Uint8Array(vtx));
  nuevos.forEach(([v, n, d], i) => {
    vtx2.set(new Uint8Array(vtx, v * paso, paso), (base + i) * paso);
    for (let k = 0; k < 3; k++) v16[(base + i) * P + k] = u16[v * P + k] + (d[k] * ancho - n[k] * hondo) / 0.005;
  });
  let o = 0;
  piezas.forEach((p, i) => {
    p.i0 = o;
    for (const t of [tri[2 * i], tri[2 * i + 1]]) {
      idx2.set(t, o);
      o += t.length;
    }
    p.ni = o - p.i0;
  });
  return { vtx: vtx2.buffer, paso, idx: idx2, clase };
}
