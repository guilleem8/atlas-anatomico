// Cámara: gestos con ratón, dedos y teclado, y vuelos suaves hasta una estructura.
const lim = (x, a, b) => Math.min(b, Math.max(a, x));
const T = Math.tan((13 * Math.PI) / 180); // mitad del campo de visión
export const ENTERO = { az: 0, el: 2, dist: 392, x: 0, y: 86, z: 0 };

export class Camara {
  /** al: { tocar(x, y, doble, con ratón), pasar(x, y) | null al salir, mover() } */
  constructor(lienzo, al) {
    this.c = lienzo;
    this.al = al;
    this.cam = { ...ENTERO };
    this.meta = { ...ENTERO };
    this.k = 14;
    this.minimo = 7; // lo más cerca que se puede llegar; menos con una pieza pequeña a solas
    this.dedos = new Map();
    this.motor = null;
    this.quieto = matchMedia('(prefers-reduced-motion: reduce)');
    const on = (t, f, o) => lienzo.addEventListener(t, f, o);
    on('pointerdown', e => this.#baja(e));
    on('pointermove', e => this.#mueve(e));
    on('pointerup', e => this.#sube(e));
    on('pointercancel', e => this.#sube(e, true));
    on(
      'touchend',
      e => {
        // el clic que el navegador añade tras el toque caería en el nombre o el botón que acaba de aparecer bajo el dedo
        if (!e.cancelable) return;
        e.preventDefault();
        lienzo.focus({ preventScroll: true }); // y cierra el teclado del buscador, como haría ese clic
      },
      { passive: false },
    );
    on('pointerleave', () => {
      if (!this.dedos.size) this.al.pasar(null);
    });
    on(
      'wheel',
      e => {
        e.preventDefault();
        const k = e.deltaMode ? 24 : 1;
        this.acercar(Math.exp(lim(e.deltaY * k, -240, 240) * (e.ctrlKey ? 0.009 : 0.0016)), e.offsetX, e.offsetY);
      },
      { passive: false },
    );
    on('contextmenu', e => e.preventDefault());
    on('keydown', e => this.#tecla(e));
  }
  #libre() {
    this.suelta = true; // la lleva el usuario: nadie la recoloca sin que lo pida
    this.k = 20;
    this.al.mover();
  }
  orbitar(dx, dy) {
    const m = this.meta;
    m.az -= dx * 0.38;
    m.el = lim(m.el + dy * 0.3, -89, 89);
    this.#libre();
  }
  desplazar(dx, dy) {
    const { ejes, escala } = this.motor,
      m = this.meta,
      k = m.dist / escala;
    ['x', 'y', 'z'].forEach((e, i) => {
      m[e] += (-ejes.r[i] * dx + ejes.u[i] * dy) * k;
    });
    m.x = lim(m.x, -75, 75);
    m.y = lim(m.y, -4, 185);
    m.z = lim(m.z, -60, 60);
    this.#libre();
  }
  acercar(f, px, py) {
    const m = this.meta,
      M = this.motor,
      d = lim(m.dist * f, this.minimo, 620),
      k = (m.dist - d) / M.escala;
    if (px !== undefined && M.ejes) {
      // lo que hay bajo el cursor se queda en su sitio
      const g = M.margen,
        dx = px - (g.l + (M.cw - g.r - g.l) / 2),
        dy = py - (g.t + (M.ch - g.b - g.t) / 2);
      ['x', 'y', 'z'].forEach((e, i) => {
        m[e] += (M.ejes.r[i] * dx - M.ejes.u[i] * dy) * k;
      });
    }
    m.dist = d;
    this.#libre();
  }
  #baja(e) {
    if (e.button === 1) e.preventDefault();
    this.c.setPointerCapture?.(e.pointerId);
    this.dedos.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    this.toque =
      this.dedos.size === 1 ? { x: e.offsetX, y: e.offsetY, t: e.timeStamp, b: e.button, fino: e.pointerType === 'mouse' } : null;
    this.al.pasar(null);
  }
  #mueve(e) {
    const p = this.dedos.get(e.pointerId);
    if (!p) {
      if (e.pointerType === 'mouse' && !e.buttons) this.al.pasar(e.offsetX, e.offsetY);
      return;
    }
    const x = e.offsetX,
      y = e.offsetY,
      dx = x - p.x,
      dy = y - p.y,
      q = this.toque;
    if (q) {
      if (Math.hypot(x - q.x, y - q.y) < (q.fino ? 4 : 10)) return;
      this.toque = null;
      p.x = x;
      p.y = y;
      return;
    }
    if (this.dedos.size === 1) {
      if (e.buttons & 6 || e.shiftKey) this.desplazar(dx, dy);
      else this.orbitar(dx, dy);
    } else if (this.dedos.size === 2) {
      // pellizco: acercar y desplazar a la vez
      const o = [...this.dedos.entries()].find(([id]) => id !== e.pointerId)[1],
        d0 = Math.hypot(p.x - o.x, p.y - o.y),
        d1 = Math.hypot(x - o.x, y - o.y);
      this.desplazar(dx / 2, dy / 2);
      if (d0 > 8 && d1 > 8) this.acercar(d0 / d1, (x + o.x) / 2, (y + o.y) / 2);
    }
    p.x = x;
    p.y = y;
  }
  #sube(e, anulado) {
    const q = this.toque;
    this.dedos.delete(e.pointerId);
    this.toque = null;
    if (!q || anulado || q.b === 2 || e.timeStamp - q.t > 600) return;
    const a = this.previo,
      doble = a && q.t - a.t < 380 && Math.hypot(q.x - a.x, q.y - a.y) < 24;
    this.previo = doble ? null : q;
    this.al.tocar(q.x, q.y, !!doble, q.fino);
  }
  #tecla(e) {
    const g = { ArrowLeft: [-34, 0], ArrowRight: [34, 0], ArrowUp: [0, -34], ArrowDown: [0, 34] }[e.key];
    if (g) {
      e.shiftKey ? this.desplazar(...g) : this.orbitar(...g);
      e.preventDefault();
    } else if (e.key === '+' || e.key === '=') this.acercar(0.85);
    else if (e.key === '-') this.acercar(1.18);
  }
  /** vuela hasta otra vista; el giro toma siempre el camino corto */
  ir(v, lento = true) {
    const m = this.meta;
    this.suelta = false;
    for (const k in m) if (v[k] !== undefined) m[k] = v[k];
    if (v.az !== undefined) {
      const d = ((((v.az - this.cam.az + 540) % 360) + 360) % 360) - 180;
      m.az = this.cam.az + d;
    }
    m.dist = lim(m.dist, Math.min(7, this.minimo), 620);
    this.k = lento ? 5.2 : 14;
    if (this.quieto.matches) this.k = 1e4;
    this.al.mover();
  }
  /** encuadra una esfera [x, y, z, r] */
  esfera([x, y, z, r], az, el) {
    this.ir({ x, y, z, dist: lim((r * 1.32) / T, 11, 400), az, el });
  }
  /** ¿está a punto de detenerse? (los rótulos ya pueden aparecer) */
  casi() {
    const a = this.cam,
      b = this.meta,
      g = a.dist * 0.006;
    return (
      Math.abs(a.az - b.az) < 0.8 &&
      Math.abs(a.el - b.el) < 0.8 &&
      Math.abs(a.x - b.x) < g &&
      Math.abs(a.y - b.y) < g &&
      Math.abs(a.z - b.z) < g &&
      Math.abs(a.dist / b.dist - 1) < 0.008
    );
  }
  /** avanza la animación; devuelve true si la cámara se ha movido */
  paso(dt) {
    const a = this.cam,
      b = this.meta,
      f = 1 - Math.exp(-dt * this.k);
    let mov = false;
    for (const k of ['az', 'el', 'x', 'y', 'z']) {
      const d = b[k] - a[k];
      if (Math.abs(d) > 0.004) {
        a[k] += d * f;
        mov = true;
      } else a[k] = b[k];
    }
    const d = Math.log(b.dist / a.dist);
    if (Math.abs(d) > 0.0004) {
      a.dist *= Math.exp(d * f);
      mov = true;
    } else a.dist = b.dist;
    return mov;
  }
}
