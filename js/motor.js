// Motor de dibujo: capas de geometría con estado por pieza, rayos X, selección y cámara.
import * as S from './sombreadores.js';
import { tonos } from './pigmentos.js';

const D = Math.PI / 180;
export const OCULTO = 0,
  OPACO = 1,
  VELO = 2;

function mul(a, b) {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k];
      o[i * 4 + j] = s;
    }
  return o;
}

// lo que le puede pasar a una pieza, con el número que lleva en el sombreador
const TIPOS_DANO = { zona: 0, corte: 1, bulto: 2, fractura: 3, aplasta: 4, aparta: 6 };

export class Motor {
  constructor(lienzo, paleta, esq) {
    const gl = (this.gl = lienzo.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('webgl2');
    this.c = lienzo;
    this.esq = esq;
    this.capas = [];
    this.sucio = true;
    this.t = 0;
    this.cam = { az: 0, el: 0, dist: 330, x: 0, y: 88, z: 0 };
    this.meta = { ...this.cam };
    this.margen = { l: 0, r: 0, t: 0, b: 0 };
    this.fov = 26;
    this.aire = 0;
    this.bandas = true;
    this.velo = 1;
    this.tandas = 0; // en los movimientos: solidez que se añade a los huesos translúcidos
    this.cuerpo = 0;
    this.calidad = 3;
    this.reposo = false; // la figura está quieta: se puede gastar más en el acabado
    // papel (centro y bordes), línea de contorno, sombra de contacto y borde de lo elegido
    this.fondo = [
      [1, 1, 1],
      [1, 1, 1],
    ];
    this.tinta = [0.2, 0.125, 0.075];
    this.sombra = [0.5, 0.37, 0.28];
    this.borde = [0.1, 0.09, 0.08];
    this.claro = 1;
    this.trazo = 1; // fuerza de la línea de contorno
    this.quita = [0, 0, 0]; // hacia dónde sale lo que se corta: hacia quien mira y un poco arriba
    this.lejos = 0.3; // cuánto se aclara lo que queda al fondo
    this.solo = 0; // 1: la pieza se ve aislada y no recibe la sombra de las que faltan
    this.elegidas = [];
    this.dolor = null; // mapa de dolor que se pinta sobre la piel (ponDolor)
    this.objetos = null; // lo que acompaña al cuerpo sin ser suyo (ponObjetos)
    this.lienzos = new Map();
    this.objetivos = new Map();
    this.prog = {
      opaco: this.#prog(S.VS, S.FS_OPACO, ['COLOR']),
      opacoM: this.#prog(S.VS, S.FS_OPACO, ['COLOR', 'MUSCULO']),
      opacoH: this.#prog(S.VS, S.FS_OPACO, ['COLOR', 'HUESO']),
      velo: this.#prog(S.VS, S.FS_RAYOSX, ['COLOR']),
      veloM: this.#prog(S.VS, S.FS_RAYOSX, ['COLOR', 'MUSCULO']),
      nada: this.#prog(S.VS, S.FS_NADA, []),
      nadaM: this.#prog(S.VS, S.FS_NADA, ['MUSCULO']),
      id: this.#prog(S.VS, S.FS_ID, []),
      idM: this.#prog(S.VS, S.FS_ID, ['MUSCULO']),
      ao: this.#prog(S.VS_PLANO, S.FS_AO, []),
      final: this.#prog(S.VS_PLANO, S.FS_FINAL, []),
    };
    this.vacio = gl.createVertexArray();
    // paleta: color + rugosidad / sombra + brillo / tinta + envoltura / luz + tipo
    const n = paleta.length,
      px = new Float32Array(n * 16);
    paleta.forEach((m, i) => {
      const [tinta, sombra, color, luz] = tonos(m);
      px.set([...color, m.rug ?? 0.5], i * 4);
      px.set([...sombra, m.esp ?? 0.3], (n + i) * 4);
      px.set([...tinta, m.env ?? 0.15], (2 * n + i) * 4);
      px.set([...luz, m.tipo ?? 0], (3 * n + i) * 4);
    });
    this.texPal = this.#tex(n, 4, gl.RGBA32F, gl.RGBA, gl.FLOAT, px);
    this.carne = new Float32Array(tonos({ id: 'musculo' }).flat());
    this.tendon = new Float32Array(tonos({ id: 'tendon' }).flat());
    this.texHuesos = this.#tex(2, esq.n, gl.RGBA32F, gl.RGBA, gl.FLOAT, esq.datos);
    this.maxMS = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    this.px1 = this.#fboId(5, 5);
    this.ro = new ResizeObserver(() => {
      this.sucio = true;
    });
    this.ro.observe(lienzo);
    gl.enable(gl.DEPTH_TEST);
  }

  #prog(vs, fs, defs) {
    const gl = this.gl,
      d = defs.map(x => `#define ${x} 1\n`).join(''),
      p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s.replace('#version 300 es\n', '#version 300 es\n' + d));
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('GLSL: ' + gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('GLSL: ' + gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, k = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < k; i++) {
      const a = gl.getActiveUniform(p, i);
      u[a.name] = gl.getUniformLocation(p, a.name);
    }
    return { p, u, vs, fs, defs };
  }
  /** la variante de un programa que sabe dibujar daños; se compila la primera vez que hace falta */
  #conDano(q) {
    return (q.dano ??= this.#prog(q.vs, q.fs, [...q.defs, 'DANO']));
  }
  #tex(w, h, fi, f, t, datos, filtro) {
    const gl = this.gl,
      x = gl.createTexture(),
      m = filtro || gl.NEAREST;
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, fi, w, h, 0, f, t, datos || null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, m);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return x;
  }
  #fboId(w, h) {
    const gl = this.gl,
      f = gl.createFramebuffer(),
      a = this.#tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE),
      b = this.#tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE),
      z = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, z);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    return { f, a, b, z, w, h };
  }

  /** piezas: [{i0, ni, par, g, v0, nv, bs, esp}] ya decodificadas */
  anadir(nombre, geo, piezas) {
    const gl = this.gl,
      m = geo.clase === 'musculo',
      vao = gl.createVertexArray(),
      vb = gl.createBuffer(),
      ib = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, geo.vtx, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
    const s = geo.paso,
      at = (i, n, t, no, o) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, t, no, s, o);
      };
    at(0, 4, gl.UNSIGNED_SHORT, false, 0);
    at(1, 4, gl.BYTE, false, 8);
    at(2, 4, gl.UNSIGNED_BYTE, false, 12);
    at(3, 4, gl.UNSIGNED_BYTE, true, 16);
    if (m) {
      at(4, 2, gl.UNSIGNED_BYTE, true, 20);
      at(5, 2, gl.SHORT, false, 22);
    } else if (geo.clase === 'hueso') {
      at(6, 4, gl.UNSIGNED_BYTE, true, 20);
      at(7, 2, gl.BYTE, false, 24);
    }
    gl.bindVertexArray(null);
    const n = piezas.length,
      est = new Uint8Array(n * 5 * 4);
    piezas.forEach((p, i) => {
      est[(4 * n + i) * 4] = Math.min(255, (p.esp || 0) * 127.5);
      est[(4 * n + i) * 4 + 1] = Math.imul(i + 7, 2654435761) >>> 24;
      est[(4 * n + i) * 4 + 2] = (p.cu || 0) * 255;
      est[(4 * n + i) * 4 + 3] = Math.min(255, p.bs[3] * 8); // largo, en cuartos de centímetro
    });
    for (let l = 0; l < 2; l++)
      for (let i = 0; i < n; i++) {
        const o = ((l * 2 + 1) * n + i) * 4;
        est[o + 2] = est[(4 * n + i) * 4 + 1];
      }
    const c = {
      nombre,
      k: this.capas.length,
      m,
      geo,
      vao,
      piezas,
      n,
      est,
      modo: [new Uint8Array(n), new Uint8Array(n)],
      tex: this.#tex(n, 5, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, est),
      centros: this.#tex(n, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, new Float32Array(piezas.flatMap(p => p.bs))),
      sucia: false,
      listas: null,
    };
    this.capas.push(c);
    this.sucio = true;
    return c;
  }

  // ---- estado por pieza (lado 0 = derecho o impar, 1 = reflejo izquierdo)
  modo(c, i, l, m) {
    if (c.modo[l][i] !== m) {
      c.modo[l][i] = m;
      c.listas = null;
      this.sucio = true;
    }
  }
  tinte(c, i, l, rgb, k) {
    const o = (l * 2 * c.n + i) * 4,
      e = c.est;
    const v = rgb ? [rgb[0] * 255, rgb[1] * 255, rgb[2] * 255, k * 255] : [0, 0, 0, 0];
    for (let j = 0; j < 4; j++)
      if (e[o + j] !== (v[j] | 0)) {
        e[o + j] = v[j];
        c.sucia = this.sucio = true;
      }
  }
  /** contracción de un músculo, de 0 a 1; con w = 0, cuánto ha salido ya una pieza que se quita */
  accion(c, i, l, a, w = 1) {
    const o = ((l * 2 + 1) * c.n + i) * 4,
      e = c.est;
    a = (a * 255) | 0;
    w = (w * 255) | 0;
    if (e[o] !== a || e[o + 3] !== w) {
      e[o] = a;
      e[o + 3] = w;
      c.sucia = this.sucio = true;
    }
  }
  senal(c, i, l, on) {
    const o = ((l * 2 + 1) * c.n + i) * 4 + 1;
    if (c.est[o] !== (on ? 255 : 0)) {
      c.est[o] = on ? 255 : 0;
      c.sucia = this.sucio = true;
    }
  }
  /** Pinta un mapa de dolor sobre la piel translúcida, o lo quita (null).
   *  L: trazos { a, b: extremos, r: radio, d: hacia dónde mira la piel }, primero los n de las zonas principales
   *  onda: de dónde sale el dolor y hasta dónde ha llegado [x, y, z, cm] · grano: separación del punteado, en píxeles CSS */
  ponDolor(L, { n = L?.length, color = [0.8, 0.07, 0.13], onda = [0, 0, 0, 1e4], grano = 9 } = {}) {
    L = L?.slice(0, S.TRAZOS);
    this.dolor = L && {
      a: new Float32Array(L.flatMap(t => [...t.a, t.r])),
      b: new Float32Array(L.flatMap(t => t.b)),
      d: new Float32Array(L.flatMap(t => t.d)),
      n: Math.min(n, L.length),
      total: L.length,
      color,
      onda,
      grano,
    };
    if (L) this.prog.dolor ??= this.#prog(S.VS, S.FS_RAYOSX, ['COLOR', 'DOLOR']);
    this.sucio = true;
  }
  /** Dibuja daños sobre las piezas, o los quita (null). Cada uno: { c, i, l: la pieza y su lado, tipo: uno de TIPOS_DANO,
   *  p: sitio en reposo y sin reflejar, r: radio, n: hacia dónde, w: medio ancho del hueco, lo que abulta, lo que se aplasta o la
   *  fuerza del rojo, sigue: segmento con el que se mueve lo que queda al otro lado de la fractura, mueve: { q, t }, lo que se
   *  desplaza ese trozo, h: altura de la vértebra que se aplasta } */
  ponDano(L) {
    if (!L && !this.hayDano) return;
    this.hayDano = !!L;
    this.sucio = true;
    for (const c of this.capas) {
      const D = L?.filter(d => d.c === c) || [];
      c.dano =
        D.length &&
        [0, 1].map(l => {
          const M = D.filter(d => d.l === l).slice(0, S.DANOS);
          return {
            n: M.length,
            q: new Int32Array(M.flatMap(d => [d.i, TIPOS_DANO[d.tipo], d.sigue ?? -1, d.mueve ? 1 : 0])),
            a: new Float32Array(M.flatMap(d => [...d.p, d.r])),
            b: new Float32Array(M.flatMap(d => [...(d.n || [0, 0, 0]), d.w])),
            c: new Float32Array(M.flatMap(d => d.mueve?.q || [0, 0, 0, 1])),
            d: new Float32Array(M.flatMap(d => [...(d.mueve?.t || [d.h || 0, 0, 0]), 0])),
          };
        });
    }
  }
  postura(p) {
    this.esq.poner(p);
    this.huesosSucios = this.sucio = true;
  }
  /** manos, flechas y camilla, ya colocadas: { v: Float32Array con sitio, hacia dónde mira, color y oclusión, i: triángulos }, o null */
  ponObjetos(m) {
    const gl = this.gl;
    this.sucio = true;
    if (!m?.i.length) {
      if (this.objetos) this.objetos.n = 0;
      return;
    }
    let o = this.objetos;
    if (!o) {
      this.prog.objeto = this.#prog(S.VS_OBJETO, S.FS_OBJETO, []);
      this.prog.objetoZ = this.#prog(S.VS_OBJETO, S.FS_NADA, []);
      this.prog.hueco = this.#prog(S.VS_OBJETO, S.FS_HUECO, []);
      o = this.objetos = { vao: gl.createVertexArray(), v: gl.createBuffer(), i: gl.createBuffer() };
      gl.bindVertexArray(o.vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.i);
      gl.bindBuffer(gl.ARRAY_BUFFER, o.v);
      [3, 3, 4].forEach((n, k) => {
        gl.enableVertexAttribArray(k);
        gl.vertexAttribPointer(k, n, gl.FLOAT, false, 40, k * 12);
      });
    }
    gl.bindVertexArray(o.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, o.v);
    gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.DYNAMIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);
    o.n = m.i.length;
  }
  #dibujarObjetos(q) {
    const { gl, objetos: o } = this;
    if (!o?.n) return;
    this.#usar(this.prog[q]);
    gl.bindVertexArray(o.vao);
    gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_INT, 0);
  }

  #listas(c) {
    if (c.listas) return c.listas;
    const L = (c.listas = [[], [], []]); // [modo] -> [lado, inicio, cuenta]
    for (let l = 0; l < 2; l++)
      for (const m of [OPACO, VELO]) {
        let a = -1,
          b = -1;
        for (let i = 0; i <= c.n; i++) {
          const p = c.piezas[i],
            si = i < c.n && c.modo[l][i] === m && (l === 0 || p.par);
          if (si && a >= 0 && p.i0 === b) b = p.i0 + p.ni;
          else {
            if (a >= 0) L[m].push([l, a, b - a]);
            a = -1;
            if (si) {
              a = p.i0;
              b = p.i0 + p.ni;
            }
          }
        }
      }
    return L;
  }
  /** prM y prH: variantes del programa para los músculos y para los huesos */
  #dibujar(modo, pr, prM, prH = pr, capas = this.capas) {
    const gl = this.gl;
    for (const c of capas) {
      const L = this.#listas(c)[modo];
      if (!L.length) continue;
      const piel = c.nombre === 'piel';
      let q = c.m ? prM : c.geo.clase === 'hueso' ? prH : piel && this.dolor && pr === this.prog.velo ? this.prog.dolor : pr;
      if (c.dano && q.fs !== S.FS_RAYOSX) q = this.#conDano(q);
      this.#usar(q);
      if (q.u.uCentro) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, c.centros);
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, c.tex);
      gl.bindVertexArray(c.vao);
      gl.uniform1f(q.u.uDelante, piel ? 0.6 : 0);
      let lado = -1;
      for (const [l, a, n] of L) {
        if (l !== lado) {
          lado = l;
          gl.uniform1f(q.u.uLado, l);
          gl.frontFace(l ? gl.CW : gl.CCW);
          if (q.u.uCapa) gl.uniform1f(q.u.uCapa, c.k * 2 + l);
          if (q.u.uDn) {
            const d = c.dano[l];
            gl.uniform1i(q.u.uDn, d.n);
            if (d.n) {
              gl.uniform4iv(q.u['uDq[0]'], d.q);
              gl.uniform4fv(q.u['uDa[0]'], d.a);
              gl.uniform4fv(q.u['uDb[0]'], d.b);
              if (q.u['uDc[0]']) gl.uniform4fv(q.u['uDc[0]'], d.c);
              if (q.u['uDd[0]']) gl.uniform4fv(q.u['uDd[0]'], d.d);
            }
          }
        }
        gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, a * 4);
      }
    }
    gl.frontFace(gl.CCW);
  }
  #usar(q) {
    const gl = this.gl,
      u = q.u;
    gl.useProgram(q.p);
    gl.uniformMatrix4fv(u.uVP, false, this.VP);
    if (u.uNM) gl.uniform2i(u.uNM, this.esq.NM, this.esq.NR);
    if (u.uHuesos) gl.uniform1i(u.uHuesos, 0);
    if (u.uEstado) gl.uniform1i(u.uEstado, 1);
    if (u.uPal) gl.uniform1i(u.uPal, 2);
    if (u.uAire) gl.uniform4f(u.uAire, this.aire, 0, 0, 0);
    if (u.uQuita) gl.uniform3fv(u.uQuita, this.quita);
    if (u.uOjo) gl.uniform3fv(u.uOjo, this.ojo);
    if (u.uCentro) gl.uniform1i(u.uCentro, 3);
    if (u.uL1) {
      gl.uniform3fv(u.uL1, this.l1);
      gl.uniform3fv(u.uCielo, this.ejes.u);
    }
    if (u.uSolo) gl.uniform1f(u.uSolo, this.solo);
    if (u['uCarne[0]']) {
      gl.uniform3fv(u['uCarne[0]'], this.carne);
      gl.uniform3fv(u['uTendon[0]'], this.tendon);
      gl.uniform1f(u.uPxM, 2 / (this.P[5] * this.H));
      gl.uniform1f(u.uT, this.bandas ? this.t : -1);
    }
    if (u.uVelo) {
      gl.uniform1f(u.uVelo, this.velo);
      gl.uniform1f(u.uClaro, this.claro);
      gl.uniform1f(u.uCuerpo, this.cuerpo);
    }
    if (u.uGrano) {
      const d = this.dolor;
      gl.uniform4fv(u['uZa[0]'], d.a);
      gl.uniform3fv(u['uZb[0]'], d.b);
      gl.uniform3fv(u['uZd[0]'], d.d);
      gl.uniform2i(u.uZn, d.n, d.total);
      gl.uniform3fv(u.uRojo, d.color);
      gl.uniform4fv(u.uOnda, d.onda);
      gl.uniform1f(u.uGrano, (d.grano * this.cam.dist) / this.escala);
      gl.uniform1f(u.uDetras, this.detras ? 1 : 0);
    }
  }
  #preparar() {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texHuesos);
    if (this.huesosSucios) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2, this.esq.n, gl.RGBA, gl.FLOAT, this.esq.datos);
      this.huesosSucios = false;
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.texPal);
    gl.activeTexture(gl.TEXTURE1);
    for (const c of this.capas)
      if (c.sucia) {
        gl.bindTexture(gl.TEXTURE_2D, c.tex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, c.n, 5, gl.RGBA, gl.UNSIGNED_BYTE, c.est);
        c.sucia = false;
      }
  }

  // ---- cámara
  /** ejes de la vista: derecha, arriba y hacia el fondo */
  ejesDe({ az, el }) {
    const ca = Math.cos(az * D),
      sa = Math.sin(az * D),
      ce = Math.cos(el * D),
      se = Math.sin(el * D);
    const f = [-sa * ce, -se, -ca * ce],
      r = [ca, 0, -sa],
      u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    return { r, u, f };
  }
  /** Cámara más cercana, con ese ángulo, que deja todos los puntos dentro de la zona libre de paneles m = { l, r, t, b }.
   *  puntos: [x, y, z, parte del ancho libre que pueden ocupar] · minimo: distancia mínima */
  encuadrar(puntos, vista, m, minimo = 11, aire = 12) {
    const { r, u, f } = this.ejesDe(vista),
      vw = Math.max(80, this.cw - m.l - m.r),
      vh = Math.max(80, this.ch - m.t - m.b),
      S = (vh / 2 / Math.tan((this.fov * D) / 2)) * Math.min(1, (vw / vh) * 1.15),
      en = (e, p) => e[0] * p[0] + e[1] * p[1] + e[2] * p[2];
    const Q = puntos.map(p => [en(r, p), en(u, p), en(f, p), ((vw / 2) * (p[3] ?? 1) - aire) / S]),
      fondo = Q.reduce((s, q) => s + q[2], 0) / Q.length,
      alto = (vh / 2 - aire) / S;
    // a la distancia d, ¿entre qué valores puede estar el centro para que todo quepa?
    const hueco = (d, eje) => {
      let a = -1e9,
        b = 1e9;
      for (const q of Q) {
        const w = (eje ? alto : q[3]) * (d + q[2] - fondo);
        a = Math.max(a, q[eje] - w);
        b = Math.min(b, q[eje] + w);
      }
      return [a, b];
    };
    let d0 = minimo,
      d1 = 620;
    const cabe = d =>
      [0, 1].every(e => {
        const [a, b] = hueco(d, e);
        return a <= b;
      });
    if (cabe(d0)) d1 = d0;
    for (let i = 0; i < 24 && d1 - d0 > 0.2; i++) {
      const d = (d0 + d1) / 2;
      if (cabe(d)) d1 = d;
      else d0 = d;
    }
    const [x, y] = [0, 1].map(e => hueco(d1, e).reduce((a, b) => a + b) / 2),
      c = [0, 1, 2].map(i => r[i] * x + u[i] * y + f[i] * fondo);
    return { ...vista, dist: d1, x: c[0], y: c[1], z: c[2] };
  }
  matrices(w, h) {
    const c = this.cam,
      { r, u, f } = this.ejesDe(c);
    const e = [c.x - f[0] * c.dist, c.y - f[1] * c.dist, c.z - f[2] * c.dist];
    const V = [
      r[0],
      u[0],
      -f[0],
      0,
      r[1],
      u[1],
      -f[1],
      0,
      r[2],
      u[2],
      -f[2],
      0,
      -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]),
      -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]),
      f[0] * e[0] + f[1] * e[1] + f[2] * e[2],
      1,
    ];
    const n = Math.max(0.3, c.dist - 150),
      fa = c.dist + 260,
      m = this.margen,
      t = Math.tan((this.fov * D) / 2);
    // el centro óptico se desplaza al centro de la zona libre de paneles
    const vw = Math.max(80, w - m.l - m.r),
      vh = Math.max(80, h - m.t - m.b),
      k = (t / Math.min(1, (vw / vh) * 1.15)) * (h / vh);
    const sx = (m.l - m.r) / w,
      sy = (m.b - m.t) / h,
      py = 1 / k,
      px = (py * h) / w;
    const P = [px, 0, 0, 0, 0, py, 0, 0, -sx, -sy, -(fa + n) / (fa - n), -1, 0, 0, (-2 * fa * n) / (fa - n), 0];
    this.VP = mul(P, V);
    this.ojo = e;
    this.ejes = { r, u, f };
    this.quita = f.map((x, i) => (u[i] * 0.4 - x) * c.dist * 0.05);
    this.P = P;
    this.cp = [-(fa + n) / (fa - n), (-2 * fa * n) / (fa - n)];
    this.escala = (h * py) / 2;
    const L = (a, b, d) => {
      const v = [0, 1, 2].map(i => r[i] * a + u[i] * b - f[i] * d),
        l = Math.hypot(...v);
      return v.map(x => x / l);
    };
    this.l1 = L(-0.62, 0.72, 0.62); // la luz entra por arriba a la izquierda, como en los atlas dibujados
  }
  proyectar(p) {
    const m = this.VP,
      w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [
      ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) * 0.5 + 0.5,
      0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * 0.5,
      w,
    ];
  }

  // ---- tamaños y texturas intermedias
  #medidas() {
    const gl = this.gl,
      r = this.c.getBoundingClientRect(),
      dpr = Math.min(window.devicePixelRatio || 1, [1, 1.25, 1.6, 2][this.calidad]);
    const W = Math.max(2, Math.round(r.width * dpr)),
      H = Math.max(2, Math.round(r.height * dpr));
    this.cw = r.width;
    this.ch = r.height;
    this.dpr = dpr;
    if (this.W === W && this.H === H && this.q === this.calidad) return;
    this.W = W;
    this.H = H;
    this.q = this.calidad;
    this.c.width = W;
    this.c.height = H;
    const clave = `${W}x${H}x${this.calidad > 0}`,
      ya = this.objetivos.get(clave);
    if (ya) {
      this.objetivos.delete(clave);
      this.objetivos.set(clave, ya);
      this.obj = ya;
      return;
    }
    for (const [k, o] of this.objetivos) {
      if (this.objetivos.size < 2) break;
      [o.fm, o.fc, o.fz, o.fa, o.fs, o.f2].forEach(f => f && gl.deleteFramebuffer(f));
      [o.c, o.z, o.a, o.s, o.z2].forEach(t => t && gl.deleteTexture(t));
      [o.rc, o.rz].forEach(b => gl.deleteRenderbuffer(b));
      this.objetivos.delete(k);
    }
    const ms = this.calidad > 0 ? this.maxMS : Math.min(2, this.maxMS),
      n = (this.obj = { ms });
    const rb = f => {
      const b = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, f, W, H);
      return b;
    };
    const fb = (t, at) => {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, t, 0);
      return f;
    };
    n.rc = rb(gl.RGBA8);
    n.rz = rb(gl.DEPTH_COMPONENT24);
    n.fm = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, n.fm);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, n.rc);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, n.rz);
    n.c = this.#tex(W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR);
    n.fc = fb(n.c, gl.COLOR_ATTACHMENT0);
    n.z = this.#tex(W, H, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
    n.fz = fb(n.z, gl.DEPTH_ATTACHMENT);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    const k = dpr > 1.3 ? 2 : 1;
    n.aw = Math.ceil(W / k);
    n.ah = Math.ceil(H / k);
    n.a = this.#tex(n.aw, n.ah, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    n.fa = fb(n.a, gl.COLOR_ATTACHMENT0);
    n.s = this.#tex(W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR);
    n.fs = fb(n.s, gl.COLOR_ATTACHMENT0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.objetivos.set(clave, n);
  }

  pintar() {
    const gl = this.gl;
    this.#medidas();
    const { W, H, obj: o } = this;
    this.matrices(this.cw, this.ch);
    this.#preparar();
    this.sucio = false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fm);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthFunc(gl.LEQUAL);
    this.#dibujar(OPACO, this.prog.opaco, this.prog.opacoM, this.prog.opacoH);
    this.#dibujarObjetos('objeto');
    const ao = this.calidad > 0;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o.fm);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, o.fz);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    // con la figura quieta, la línea de contorno se busca al doble de resolución
    const doble = this.reposo && this.calidad > 1 && W * H <= 2.6e6;
    if (doble) {
      if (!o.z2) {
        o.z2 = this.#tex(W * 2, H * 2, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
        o.f2 = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, o.f2);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, o.z2, 0);
        gl.drawBuffers([gl.NONE]);
        gl.readBuffer(gl.NONE);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.f2);
      gl.viewport(0, 0, W * 2, H * 2);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.#dibujar(OPACO, this.prog.nada, this.prog.nadaM);
      this.#dibujarObjetos('objetoZ');
      gl.viewport(0, 0, W, H);
    }
    // rayos X: primero la profundidad, luego solo la superficie más próxima
    const velados = this.capas.filter(c => this.#listas(c)[VELO].length);
    // en los movimientos van por tandas: así un hueso translúcido se ve a través de un músculo translúcido, y los dos a través de la piel
    const tandas = this.tandas
      ? [velados.filter(c => !c.m && c.nombre !== 'piel'), velados.filter(c => c.m), velados.filter(c => c.nombre === 'piel')]
      : [velados];
    let otra = false;
    for (const t of tandas) {
      if (!t.length) continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.fm);
      gl.colorMask(false, false, false, false);
      if (otra) {
        gl.clear(gl.DEPTH_BUFFER_BIT);
        this.#dibujar(OPACO, this.prog.nada, this.prog.nadaM);
        this.#dibujarObjetos('objetoZ');
      }
      this.#dibujar(VELO, this.prog.nada, this.prog.nadaM, this.prog.nada, t);
      gl.colorMask(true, true, true, true);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      this.cuerpo = t[0].m ? 0 : this.tandas;
      this.#dibujar(VELO, this.prog.velo, this.prog.veloM, this.prog.velo, t);
      // las zonas de dolor que quedan detrás del cuerpo, o de un brazo, se adivinan a través
      const piel = this.dolor && t.find(c => c.nombre === 'piel');
      if (piel) {
        this.detras = true;
        gl.depthFunc(gl.GREATER);
        this.#dibujar(VELO, this.prog.velo, this.prog.veloM, this.prog.velo, [piel]);
        gl.depthFunc(gl.LEQUAL);
        this.detras = false;
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      otra = true;
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o.fm);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, o.fc);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // silueta de lo elegido
    const hayM = this.elegidas.length > 0;
    if (hayM) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.fs);
      gl.viewport(0, 0, W, H);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      for (const { c, i, l } of this.elegidas) {
        const q = c.m ? this.prog.nadaM : this.prog.nada,
          p = c.piezas[i];
        this.#usar(q);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, c.tex);
        gl.bindVertexArray(c.vao);
        gl.uniform1f(q.u.uLado, l);
        gl.drawElements(gl.TRIANGLES, p.ni, gl.UNSIGNED_INT, p.i0 * 4);
      }
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.vacio);
    const un = (q, k, t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(q.u[k], i);
    };
    if (ao) {
      const q = this.prog.ao;
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.fa);
      gl.viewport(0, 0, o.aw, o.ah);
      gl.useProgram(q.p);
      un(q, 'uZ', o.z, 3);
      gl.uniform4f(q.u.uProy, 1 / this.P[0], 1 / this.P[5], this.P[8], this.P[9]);
      gl.uniform2f(q.u.uCP, this.cp[0], this.cp[1]);
      gl.uniform2f(q.u.uTam, o.aw, o.ah);
      gl.uniform1f(q.u.uRad, Math.min(2.6, Math.max(0.05, this.cam.dist * 0.016)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const q = this.prog.final;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(q.p);
    un(q, 'uC', o.c, 3);
    un(q, 'uA', o.a, 4);
    un(q, 'uM', o.s, 5);
    un(q, 'uZ', o.z, 6);
    un(q, 'uZF', doble ? o.z2 : o.z, 7);
    gl.uniform2f(q.u.uPx, 1 / W, 1 / H);
    gl.uniform2f(q.u.uPxA, 1 / o.aw, 1 / o.ah);
    gl.uniform1f(q.u.uHayAO, ao ? 1 : 0);
    gl.uniform1f(q.u.uHayM, hayM ? 1 : 0);
    gl.uniform2f(q.u.uCP, this.cp[0], this.cp[1]);
    gl.uniform3fv(q.u.uF1, this.fondo[0]);
    gl.uniform3fv(q.u.uF2, this.fondo[1]);
    gl.uniform3fv(q.u.uBorde, this.borde);
    gl.uniform3fv(q.u.uTinta, this.tinta);
    gl.uniform3fv(q.u.uSombra, this.sombra);
    gl.uniform1f(q.u.uGrosor, 0.85 * this.dpr);
    gl.uniform1f(q.u.uTrazo, this.trazo);
    gl.uniform1f(q.u.uFina, doble ? 2 : this.calidad > 1 ? 1 : 0);
    gl.uniform3f(q.u.uLejos, this.cam.dist - 2, 1 / 26, this.lejos);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }

  // ---- identificación por color
  #pasadaId(f, VP) {
    const gl = this.gl,
      g = this.VP;
    this.VP = VP;
    this.#preparar();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f.f);
    gl.viewport(0, 0, f.w, f.h);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    return () => {
      this.VP = g;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
  }
  /** pieza bajo un punto en píxeles CSS → { c, i, l, p: punto de la superficie } o null.
   *  Lo translúcido solo cuenta si no hay nada opaco; con antes = VELO, al revés */
  senalar(x, y, antes = OPACO) {
    if (!this.VP) return null;
    const gl = this.gl,
      n = 5,
      f = this.px1,
      nx = (x / this.cw) * 2 - 1,
      ny = 1 - (y / this.ch) * 2,
      sx = this.cw / n / 1.4,
      sy = this.ch / n / 1.4;
    const K = new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, -nx * sx, -ny * sy, 0, 1]),
      fin = this.#pasadaId(f, mul(K, this.VP)),
      b = new Uint8Array(n * n * 4);
    const lee = () => {
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, b);
      let m = null,
        d = 99;
      for (let i = 0; i < n * n; i++)
        if (b[i * 4 + 3]) {
          const e = Math.hypot((i % n) - 2, ((i / n) | 0) - 2);
          if (e < d) {
            d = e;
            m = i * 4;
          }
        }
      return m;
    };
    this.#dibujarObjetos('hueco');
    this.#dibujar(antes, this.prog.id, this.prog.idM);
    let m = lee();
    if (m === null) {
      this.#dibujar(antes === VELO ? OPACO : VELO, this.prog.id, this.prog.idM);
      m = lee();
    }
    const z = new Uint8Array(4);
    if (m !== null) {
      gl.readBuffer(gl.COLOR_ATTACHMENT1);
      gl.readPixels((m / 4) % n, (m / 4 / n) | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, z);
    }
    fin();
    if (m === null) return null;
    const c = this.capas[b[m] >> 1];
    if (!c) return null;
    const p = this.desproyectar(x / this.cw, y / this.ch, z[0] / 255 + z[1] / 65025 + z[2] / 16581375);
    return { c, i: b[m + 1] * 256 + b[m + 2], l: b[m] & 1, p };
  }
  #lienzoId(w, h) {
    const gl = this.gl,
      k = w + 'x' + h;
    let f = this.lienzos.get(k);
    if (f) return f;
    if (this.lienzos.size > 2) {
      const [v, o] = this.lienzos.entries().next().value;
      gl.deleteFramebuffer(o.f);
      gl.deleteTexture(o.a);
      gl.deleteTexture(o.b);
      gl.deleteRenderbuffer(o.z);
      this.lienzos.delete(v);
    }
    this.lienzos.set(k, (f = this.#fboId(w, h)));
    return f;
  }
  /** cuánto se vería lo elegido desde una cámara: { sola: píxeles sin nada delante, vista: píxeles con todo lo demás }.
   *  libre: no hay nada más en la escena, así que basta con lo primero */
  medir(cam, elegidas, ancho = 110, libre = false) {
    const gl = this.gl,
      antes = this.cam,
      w = ancho,
      h = Math.max(8, Math.round((ancho * this.ch) / this.cw)),
      f = this.#lienzoId(w, h),
      b = new Uint8Array(w * h * 4);
    this.cam = { ...antes, ...cam };
    this.matrices(this.cw, this.ch);
    const claves = new Set(elegidas.map(({ c, i, l }) => ((c.k * 2 + l) << 16) | i));
    const cuenta = () => {
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
      let n = 0;
      for (let o = 0; o < b.length; o += 4) if (b[o + 3] && claves.has((b[o] << 16) | (b[o + 1] << 8) | b[o + 2])) n++;
      return n;
    };
    let fin = this.#pasadaId(f, this.VP);
    for (const { c, i, l } of elegidas) {
      const q = c.m ? this.prog.idM : this.prog.id,
        p = c.piezas[i];
      this.#usar(q);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, c.tex);
      gl.bindVertexArray(c.vao);
      gl.uniform1f(q.u.uLado, l);
      gl.uniform1f(q.u.uCapa, c.k * 2 + l);
      gl.drawElements(gl.TRIANGLES, p.ni, gl.UNSIGNED_INT, p.i0 * 4);
    }
    const sola = cuenta();
    let vista = sola;
    fin();
    if (!libre) {
      fin = this.#pasadaId(f, this.VP);
      this.#dibujar(OPACO, this.prog.id, this.prog.idM);
      vista = cuenta();
      fin();
    }
    this.cam = antes;
    this.matrices(this.cw, this.ch);
    return { sola, vista };
  }
  /** ¿hay algo delante de este punto? (según la última llamada a visibles) */
  tapado(p, margen = 1) {
    const u = this.ult;
    if (!u) return false;
    const [x, y, w] = this.proyectar(p),
      i = Math.floor(x * u.w),
      j = Math.floor((1 - y) * u.h);
    if (i < 0 || j < 0 || i >= u.w || j >= u.h) return true;
    const o = (j * u.w + i) * 4;
    return !!u.b[o + 3] && this.#hondo(o) < w - margen;
  }
  #hondo(o) {
    const { z, cp } = this.ult,
      d = z[o] / 255 + z[o + 1] / 65025 + z[o + 2] / 16581375;
    return cp[1] / (d * 2 - 1 + cp[0]);
  }
  /** qué parte del entorno de un punto queda libre de otras piezas por delante, de 0 a 1 (según la última llamada a visibles) */
  despejado(p, { c, i, l }, radio = 10) {
    const u = this.ult,
      [x, y, w] = this.proyectar(p),
      cx = x * u.w,
      cy = (1 - y) * u.h;
    let n = 0,
      libre = 0;
    for (let b = Math.max(0, Math.ceil(cy - radio)); b <= Math.min(u.h - 1, cy + radio); b++)
      for (let a = Math.max(0, Math.ceil(cx - radio)); a <= Math.min(u.w - 1, cx + radio); a++) {
        if ((a - cx) ** 2 + (b - cy) ** 2 > radio * radio) continue;
        const o = (b * u.w + a) * 4,
          propia = u.b[o] === c.k * 2 + l && u.b[o + 1] * 256 + u.b[o + 2] === i;
        n++;
        if (!u.b[o + 3] || propia || this.#hondo(o) > w - 0.6) libre++;
      }
    return n ? libre / n : 0;
  }
  /** ¿es esa la pieza que se ve donde cae el punto, esté o no en su cara de delante? (según la última llamada a visibles) */
  asoma(p, { c, i, l }) {
    const { w, h, K } = this.ult,
      [x, y] = this.proyectar(p),
      a = Math.floor(x * w),
      b = Math.floor((1 - y) * h);
    return a >= 0 && b >= 0 && a < w && b < h && K[b * w + a] === (((c.k * 2 + l) << 16) | i) + 1;
  }
  /** ¿hay figura opaca dentro de este rectángulo en píxeles CSS? (según la última llamada a visibles) */
  cubre(x0, y0, x1, y1) {
    const u = this.ult;
    if (!u) return false;
    const kx = u.w / this.cw,
      ky = u.h / this.ch,
      a = Math.max(0, Math.floor(x0 * kx)),
      b = Math.min(u.w - 1, Math.floor(x1 * kx));
    for (let y = Math.max(0, Math.floor((this.ch - y1) * ky)); y <= Math.min(u.h - 1, (this.ch - y0) * ky); y++)
      for (let x = a; x <= b; x++) if (u.b[(y * u.w + x) * 4 + 3]) return true;
    return false;
  }
  /** la pieza que hay detrás de un número de K */
  #pieza(k) {
    return { c: this.capas[(k - 1) >> 17], i: (k - 1) & 0xffff, l: ((k - 1) >> 16) & 1 };
  }
  /** lo que enseña cada pieza en la zona que dejan libre unos márgenes, en píxeles CSS (según la última llamada a visibles) */
  superficies({ l, r, t, b }) {
    const { w, h, K } = this.ult,
      kx = this.cw / w,
      ky = this.ch / h,
      R = new Map();
    for (let j = Math.ceil(b / ky); j < h - t / ky; j++)
      for (let i = Math.ceil(l / kx); i < w - r / kx; i++) {
        const k = K[j * w + i];
        if (k) R.set(k, (R.get(k) || 0) + kx * ky);
      }
    return [...R].map(([k, s]) => ({ ...this.#pieza(k), s }));
  }
  /** piezas a menos de «radio» píxeles CSS de un punto, de la más cercana a la más lejana (según la última llamada a visibles) */
  alrededor(x, y, radio) {
    const { w, h, K } = this.ult,
      kx = this.cw / w,
      ky = this.ch / h,
      R = new Map();
    for (let j = Math.max(0, Math.floor((this.ch - y - radio) / ky)); j < Math.min(h, (this.ch - y + radio) / ky); j++)
      for (let i = Math.max(0, Math.floor((x - radio) / kx)); i < Math.min(w, (x + radio) / kx); i++) {
        const k = K[j * w + i],
          d = Math.hypot((i + 0.5) * kx - x, this.ch - (j + 0.5) * ky - y);
        if (k && d <= radio && !(R.get(k) <= d)) R.set(k, d);
      }
    return [...R].sort((a, b) => a[1] - b[1]).map(([k]) => this.#pieza(k));
  }
  /** contorno horizontal de la figura en píxeles CSS, entre dos alturas (según la última llamada a visibles) */
  silueta(y0 = 0, y1 = this.ch) {
    const u = this.ult;
    if (!u) return null;
    let a = u.w,
      b = -1;
    const j0 = Math.max(0, Math.floor((1 - y1 / this.ch) * u.h)),
      j1 = Math.min(u.h, Math.ceil((1 - y0 / this.ch) * u.h));
    for (let j = j0; j < j1; j++)
      for (let i = 0; i < u.w; i++)
        if (u.b[(j * u.w + i) * 4 + 3]) {
          if (i < a) a = i;
          if (i > b) b = i;
        }
    return b < 0 ? null : [(a / u.w) * this.cw, ((b + 1) / u.w) * this.cw];
  }
  /** posición en la postura actual de un vértice: el mismo cálculo que hace el sombreador */
  vertice(c, v, l) {
    const { vtx, paso } = c.geo,
      u = (c.u16 ??= new Uint16Array(vtx)),
      b = (c.u8 ??= new Uint8Array(vtx)),
      o = v * paso,
      k = o >> 1,
      e = this.esq,
      H = e.datos;
    const p = [(l ? -1 : 1) * (u[k] * 0.005 - 40), u[k + 1] * 0.005 - 1, u[k + 2] * 0.005 - 20],
      r = [0, 0, 0, 0],
      d = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const w = b[o + 16 + i];
      if (!w) continue;
      let s = b[o + 12 + i];
      if (l && s >= e.NM && s < e.NM + e.NR) s += e.NR;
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
    const X = (a, q) => [a[1] * q[2] - a[2] * q[1], a[2] * q[0] - a[0] * q[2], a[0] * q[1] - a[1] * q[0]],
      t = X(r, p),
      g = X(r, [t[0] + r[3] * p[0], t[1] + r[3] * p[1], t[2] + r[3] * p[2]]),
      m = X(r, d);
    return [0, 1, 2].map(i => p[i] + 2 * g[i] + 2 * (r[3] * d[i] - d[3] * r[i] + m[i]));
  }
  /** vértice de una pieza más próximo a un punto de la postura actual */
  vecino(c, i, l, p) {
    const z = c.piezas[i],
      paso = Math.max(1, Math.floor(z.nv / 700));
    let m = z.v0,
      d = 1e9;
    for (let v = z.v0; v < z.v0 + z.nv; v += paso) {
      const q = this.vertice(c, v, l),
        e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2;
      if (e < d) {
        d = e;
        m = v;
      }
    }
    return m;
  }
  /** piezas visibles con su área en pantalla y un punto de anclaje en el espacio; velos: cuenta también lo translúcido */
  visibles(ancho = 220, velos = false) {
    const gl = this.gl,
      w = ancho,
      h = Math.max(8, Math.round((ancho * this.ch) / this.cw));
    const fin = this.#pasadaId(this.#lienzoId(w, h), this.VP);
    this.#dibujarObjetos('hueco'); // lo que tapa una mano no se ve
    this.#dibujar(OPACO, this.prog.id, this.prog.idM);
    if (velos) this.#dibujar(VELO, this.prog.id, this.prog.idM);
    const b = new Uint8Array(w * h * 4),
      z = new Uint8Array(w * h * 4);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
    gl.readBuffer(gl.COLOR_ATTACHMENT1);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, z);
    fin();
    // K: qué pieza hay en cada píxel · D: a cuántos píxeles queda del borde de esa pieza
    const K = new Uint32Array(w * h),
      D = new Uint16Array(w * h),
      M = new Map();
    this.ult = { w, h, b, z, K, D, VP: this.VP, cp: this.cp };
    for (let i = 0; i < K.length; i++) {
      const o = i * 4;
      if (!b[o + 3]) continue;
      const k = (K[i] = ((b[o] << 16) | (b[o + 1] << 8) | b[o + 2]) + 1),
        x = i % w,
        y = (i / w) | 0;
      D[i] = 1 + Math.min(x && K[i - 1] === k ? D[i - 1] : 0, y && K[i - w] === k ? D[i - w] : 0);
      let e = M.get(k);
      if (!e) M.set(k, (e = { n: 0, x: 0, y: 0, D: 0, nota: -1e9 }));
      e.n++;
      e.x += x;
      e.y += y;
    }
    for (let i = K.length; i--; ) {
      const k = K[i];
      if (!k) continue;
      const x = i % w,
        d = 1 + Math.min(x < w - 1 && K[i + 1] === k ? D[i + 1] : 0, i + w < K.length && K[i + w] === k ? D[i + w] : 0);
      if (d < D[i]) D[i] = d;
      const e = M.get(k);
      if (D[i] > e.D) e.D = D[i];
    }
    for (const e of M.values()) {
      e.x /= e.n;
      e.y /= e.n;
      e.r = Math.sqrt(e.n / Math.PI);
    }
    // el ancla, cerca del centro pero también lejos del borde: en una pieza curva el centro puede caer fuera de ella
    for (let i = 0; i < K.length; i++) {
      if (!K[i]) continue;
      const e = M.get(K[i]),
        nota = D[i] / e.D - (0.55 * Math.hypot((i % w) - e.x, ((i / w) | 0) - e.y)) / e.r;
      if (nota > e.nota) {
        e.nota = nota;
        e.i = i;
      }
    }
    const out = [];
    for (const [k, e] of M) {
      const c = this.capas[(k - 1) >> 17];
      if (c) out.push({ c, i: (k - 1) & 0xffff, l: ((k - 1) >> 16) & 1, n: e.n / (w * h), p: this.#enPixel(e.i) });
    }
    return out.sort((a, b) => b.n - a.n);
  }
  /** punto de anclaje de una pieza dentro de una franja vertical de la pantalla (px CSS), o null si ahí no se ve (tras visibles) */
  anclar({ c, i, l }, x0, x1) {
    const { w, h, K, D } = this.ult,
      k = (((c.k * 2 + l) << 16) | i) + 1,
      a0 = Math.max(0, Math.ceil((x0 / this.cw) * w)),
      a1 = Math.min(w - 1, Math.floor((x1 / this.cw) * w)),
      Q = [];
    for (let y = 0; y < h; y++) for (let x = a0; x <= a1; x++) if (K[y * w + x] === k) Q.push(y * w + x);
    if (Q.length < 5) return null;
    const mx = Q.reduce((s, q) => s + (q % w), 0) / Q.length,
      my = Q.reduce((s, q) => s + ((q / w) | 0), 0) / Q.length,
      hondo = Q.reduce((m, q) => Math.max(m, D[q]), 0),
      r = Math.sqrt(Q.length / Math.PI),
      nota = q => D[q] / hondo - (0.55 * Math.hypot((q % w) - mx, ((q / w) | 0) - my)) / r;
    return this.#enPixel(Q.reduce((m, q) => (nota(q) > nota(m) ? q : m)));
  }
  /** punto del espacio que se ve en un píxel de la última llamada a visibles */
  #enPixel(i) {
    const { w, h, z } = this.ult,
      o = i * 4;
    return this.desproyectar(
      ((i % w) + 0.5) / w,
      1 - (((i / w) | 0) + 0.5) / h,
      z[o] / 255 + z[o + 1] / 65025 + z[o + 2] / 16581375,
    );
  }
  desproyectar(x, y, d) {
    const z = this.cp[1] / (d * 2 - 1 + this.cp[0]),
      P = this.P,
      vx = ((x * 2 - 1 + P[8]) / P[0]) * z,
      vy = ((1 - y * 2 + P[9]) / P[5]) * z,
      { r, u, f } = this.ejes,
      e = this.ojo;
    return [0, 1, 2].map(i => e[i] + r[i] * vx + u[i] * vy + f[i] * z);
  }
}
