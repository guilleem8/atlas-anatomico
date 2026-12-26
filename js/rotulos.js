// Rótulos de lámina: nombres a los lados de la figura con una línea hasta cada estructura.
const NS = 'http://www.w3.org/2000/svg';
const svg = (t, a, padre) => {
  const e = document.createElementNS(NS, t);
  for (const k in a) e.setAttribute(k, a[k]);
  padre?.append(e);
  return e;
};

// guiones opcionales en las palabras muy largas: «esternocleido-mastoideo» no cabe entero en un móvil.
// «L4-L5», en cambio, no se parte
const partir = t =>
  t
    .replace(/(\p{Lu}\d+)-(?=\p{Lu}\d)/gu, '$1\u2060-\u2060')
    .replace(/\p{L}{15,}/gu, w => w.replace(/o(?=(?:[bcdfgpt][lr]|[bcdfgklmnprstvz])[aeiouáéíóú]\p{L}{4,})/gu, 'o\u00AD'));

// coloca los nombres de una columna, en el orden dado, lo más cerca posible de su altura ideal y sin solaparse
function apilar(L, y0, y1, sep) {
  const G = [];
  for (const r of L) {
    const y = r.ay - r.alto / 2;
    G.push({ L: [r], h: r.alto, s: y, n: 1, y });
    while (G.length > 1) {
      // funde los bloques que chocan y los centra en la media de sus alturas ideales
      const b = G[G.length - 1],
        a = G[G.length - 2];
      if (a.y + a.h + sep <= b.y) break;
      a.s += b.s - b.n * (a.h + sep);
      a.n += b.n;
      a.h += sep + b.h;
      a.L.push(...b.L);
      a.y = a.s / a.n;
      G.pop();
    }
  }
  let y = y0;
  for (const g of G) {
    y = Math.max(y, g.y);
    for (const r of g.L) {
      r.y = y;
      y += r.alto + sep;
    }
  }
  y = y1;
  for (let i = L.length; i--; ) {
    const r = L[i];
    if (r.y + r.alto > y) r.y = y - r.alto;
    y = r.y - sep;
  }
}

// ¿se cortan los segmentos ab y cd?
const giro = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const cortan = (a, b, c, d) => giro(a, b, c) * giro(a, b, d) < 0 && giro(c, d, a) * giro(c, d, b) < 0;

export class Rotulos {
  constructor(caja, motor, tocar) {
    this.caja = caja;
    this.M = motor;
    this.tocar = tocar;
    this.L = [];
    this.marcas = [];
    this.svg = caja.querySelector('svg');
    this.sombra = svg('g', { class: 'halo' }, this.svg);
    this.lineas = svg('g', { class: 'guia' }, this.svg);
    this.flecha = svg('g', { class: 'flecha' }, this.svg);
    this.marca = svg('g', { class: 'marca' }, this.svg);
  }
  vaciar() {
    for (const r of this.L) {
      r.b.remove();
      r.p1.remove();
      r.p2.remove();
      r.o.remove();
    }
    this.L = [];
  }
  #quitar(r) {
    [r.b, r.p1, r.p2, r.o].forEach(e => e.remove());
    this.L.splice(this.L.indexOf(r), 1);
  }
  /** items, del más al menos importante: [{ clave, texto, sub, tono, elegido, p:[x,y,z] | punto:()=>[x,y,z], pieza:{c,i,l} }]
   *  lado: 0 o 1 si el nombre tiene que ir a la izquierda o a la derecha · mueve: aunque tenga tono, puede señalar otro punto de su pieza
   *  zona: { x0, x1, y0, y1 } en px · figura: [izquierda, derecha] en px */
  poner(items, zona, figura) {
    this.vaciar();
    this.zona = zona;
    this.figura = figura;
    const estrecho = zona.x1 - zona.x0 < 520,
      cx = figura ? (figura[0] + figura[1]) / 2 : (zona.x0 + zona.x1) / 2;
    const lados = [[], []];
    items.forEach((it, orden) => {
      const donde = p => {
          const [x, y] = this.M.proyectar(p);
          return [x * this.M.cw, y * this.M.ch];
        },
        fuera = ([x, y]) => x < zona.x0 || x > zona.x1 || y < zona.y0 || y > zona.y1;
      let [ax, ay] = donde(it.p || it.punto());
      if (fuera([ax, ay])) {
        // lo que señala queda tapado por el panel: vale otro punto de la pieza que esté a la vista
        const p = it.mueve && it.pieza && this.M.anclar(it.pieza, zona.x0 + 30, zona.x1 - 30);
        if (!p || fuera(donde(p))) return;
        it.p = p;
        [ax, ay] = donde(p);
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      b.className = 'rotulo' + (it.elegido || it.fuerte ? ' elegido' : '') + (it.fondo ? ' encima' : '');
      b.textContent = partir(it.texto);
      if (it.tono) b.dataset.tono = it.tono;
      const sub = estrecho ? it.sub?.replace(/ \(.*\)$/, '') : it.sub;
      if (sub) {
        const s = document.createElement('small');
        s.textContent = partir(sub);
        b.append(s);
      }
      b.addEventListener('click', () => this.tocar(it));
      lados[it.lado ?? (ax < cx ? 0 : 1)].push({ it, b, ax, ay, orden });
    });
    // si un lado va muy cargado, pasa al otro lo que quede más cerca del centro
    const cabe = Math.max(2, Math.floor((zona.y1 - zona.y0) / (estrecho ? 34 : 30))),
      corto = r => Math.abs(r.ax - cx);
    for (const s of [0, 1]) {
      const a = lados[s],
        o = lados[1 - s];
      a.sort((p, q) => corto(q) - corto(p));
      while (a.length > cabe || a.length > o.length + 4) {
        const r = a.pop();
        if (o.length < cabe) o.push(r);
        else break;
      }
    }
    lados.forEach((A, s) => {
      for (const r of A) {
        r.s = s;
        this.L.push(r);
      }
    });
    // cada columna, del ancho que deja libre la figura; si no deja nada, los nombres van encima
    const w = zona.x1 - zona.x0,
      aparte = estrecho ? 12 : 22,
      hueco = s => (figura ? (s ? zona.x1 - figura[1] : figura[0] - zona.x0) - aparte : 0),
      max = [0, 1].map(s => Math.min(170, hueco(s) > 60 ? Math.max(hueco(s), estrecho ? 92 : 112) : w * (estrecho ? 0.3 : 0.26)));
    for (const r of this.L) {
      r.b.style.maxWidth = max[r.s] + 'px';
      this.caja.append(r.b);
      r.p1 = svg('path', {}, this.sombra);
      r.p2 = svg('path', r.it.tono ? { 'data-tono': r.it.tono } : {}, this.lineas);
      r.o = svg('circle', { r: 1.9, ...(r.it.tono ? { 'data-tono': r.it.tono } : {}) }, this.lineas);
    }
    for (const r of this.L) {
      const q = r.b.getBoundingClientRect();
      r.alto = q.height;
      r.ancho = q.width;
    }
    // cada columna, solo con lo que cabe a lo alto: lo menos importante se queda sin nombre
    for (const s of [0, 1]) {
      const A = this.L.filter(r => r.s === s).sort((p, q) => q.orden - p.orden);
      let h = A.reduce((t, r) => t + r.alto + 3, 0);
      for (const r of A) {
        if (h <= zona.y1 - zona.y0) break;
        if (r.it.elegido) continue;
        h -= r.alto + 3;
        this.#quitar(r);
      }
    }
    // columnas pegadas a la figura si hay sitio; si no, a los bordes
    const f = figura || [zona.x0 + w * 0.3, zona.x1 - w * 0.3],
      mayor = s => this.L.reduce((m, r) => (r.s === s ? Math.max(m, r.ancho) : m), 0),
      columnas = () => {
        this.xi = Math.max(zona.x0 + mayor(0), f[0] - aparte);
        this.xd = Math.min(zona.x1 - mayor(1), f[1] + aparte);
      };
    columnas();
    // un nombre no puede tapar lo que señala: se busca otro punto de la pieza entre las dos columnas
    for (const r of [...this.L]) {
      if ((r.it.tono && !r.it.mueve) || (r.ax > this.xi + 8 && r.ax < this.xd - 8)) continue;
      const p = r.it.pieza && this.M.anclar(r.it.pieza, this.xi + 12, this.xd - 12);
      if (p) {
        r.it.p = p;
        r.ay = this.M.proyectar(p)[1] * this.M.ch;
      } else if (!r.it.elegido && !r.it.mueve) this.#quitar(r);
    }
    columnas();
    this.L.sort((p, q) => p.ay - q.ay);
    this.#ordenar(); // el orden ya no cambia al moverse
    this.colocar(1);
    this.caja.classList.remove('fuera');
    const m = this.punto?.t.getBoundingClientRect(),
      c = this.caja.getBoundingClientRect();
    if (m)
      for (const r of [...this.L]) {
        // el nombre de la parte señalada manda: fuera los que lo pisan
        const x = c.left + (r.s ? this.xd : this.xi - r.ancho),
          y = c.top + r.y;
        if (x < m.right + 4 && x + r.ancho > m.left - 4 && y < m.bottom + 2 && y + r.alto > m.top - 2) this.#quitar(r);
      }
    for (const r of this.L) {
      const x = r.s ? this.xd : this.xi - r.ancho;
      if (this.M.cubre(x, r.y, x + r.ancho, r.y + r.alto)) r.b.classList.add('encima');
    } // fondo claro para leer sobre el cuerpo
  }
  /** cambia de sitio los nombres vecinos cuyas líneas se cruzan */
  #ordenar() {
    this.L = [0, 1].flatMap(s => {
      const A = this.L.filter(r => r.s === s),
        x = s ? this.xd - 13 : this.xi + 13,
        cruces = () => {
          apilar(A, this.zona.y0, this.zona.y1, 3);
          const G = A.map(r => [
            [x, r.y + r.alto / 2],
            [r.ax, r.ay],
          ]);
          let n = 0;
          for (let i = 1; i < G.length; i++) for (let j = 0; j < i; j++) n += cortan(...G[i], ...G[j]);
          return n;
        };
      let n = cruces();
      for (let vuelta = 0; n && vuelta < 4; vuelta++)
        for (let i = 1; n && i < A.length; i++) {
          [A[i - 1], A[i]] = [A[i], A[i - 1]];
          const m = cruces();
          if (m < n) n = m;
          else [A[i - 1], A[i]] = [A[i], A[i - 1]];
        }
      return A;
    });
  }
  /** vuelve a proyectar los anclajes; suave < 1 amortigua el movimiento de los nombres */
  colocar(suave = 1) {
    const { M, zona: z } = this;
    if (this.L.length) {
      for (const r of this.L) {
        const [x, y, w] = M.proyectar(r.it.punto ? r.it.punto() : r.it.p);
        r.ax = x * M.cw;
        r.ay = y * M.ch;
        r.w = w;
      }
      for (const s of [0, 1])
        apilar(
          this.L.filter(r => r.s === s),
          z.y0,
          z.y1,
          3,
        );
      for (const r of this.L) {
        r.ys = r.ys === undefined ? r.y : r.ys + (r.y - r.ys) * suave;
        const x = r.s ? this.xd : this.xi - r.ancho,
          yc = r.ys + r.alto / 2;
        r.b.style.transform = `translate(${x.toFixed(1)}px,${r.ys.toFixed(1)}px)`;
        r.b.style.textAlign = r.s ? 'left' : 'right';
        const xe = r.s ? this.xd - 4 : this.xi + 4,
          xq = xe + (r.s ? -9 : 9),
          d = `M${xe.toFixed(1)} ${yc.toFixed(1)}H${xq.toFixed(1)}L${r.ax.toFixed(1)} ${r.ay.toFixed(1)}`;
        r.p1.setAttribute('d', d);
        r.p2.setAttribute('d', d);
        r.o.setAttribute('cx', r.ax.toFixed(1));
        r.o.setAttribute('cy', r.ay.toFixed(1));
      }
    }
    if (this.ruta) this.#trazar();
    if (this.punto) this.#marcar();
    for (const { b, p, n } of this.marcas) {
      const [x, y] = M.proyectar(p),
        d = p.map((q, i) => M.ojo[i] - q);
      b.style.transform = `translate(${(x * M.cw).toFixed(1)}px,${(y * M.ch).toFixed(1)}px)`;
      b.classList.toggle('detras', n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0);
    }
  }
  ocultar(si = true) {
    this.caja.classList.toggle('fuera', si);
  }

  // ---- puntos gatillo: [{ p: sitio, n: hacia dónde mira, texto: su número, activo, titulo, al: al tocarlo }]; sin número, un aspa
  ponePuntos(L) {
    for (const { b } of this.marcas) b.remove();
    this.marcas = L.map(({ p, n, texto, activo, titulo, al }) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      b.className = 'gatillo' + (activo ? ' activo' : '');
      b.title = titulo;
      if (texto && !activo) b.textContent = texto;
      else svg('path', { d: 'M5 5l14 14M19 5L5 19' }, svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, b));
      b.addEventListener('click', al);
      this.caja.append(b);
      return { b, p, n };
    });
    if (L.length && this.M.VP) this.colocar();
  }

  // ---- flecha del recorrido (una por lado)
  poneRuta(rutas) {
    this.flecha.replaceChildren();
    this.ruta = rutas?.length
      ? rutas.map(L => ({
          L,
          a: svg('path', { class: 'fondo' }, this.flecha),
          b: svg('path', { class: 'hecho' }, this.flecha),
          c: svg('path', { class: 'punta' }, this.flecha),
          d: svg('circle', { r: 5.5 }, this.flecha),
        }))
      : null;
    this.avance = 0;
  }
  #trazar() {
    const M = this.M;
    for (const r of this.ruta) {
      const Q = r.L.map(p => {
          const q = M.proyectar(p);
          return [q[0] * M.cw, q[1] * M.ch];
        }),
        n = Q.length - 1,
        t = Math.min(1, Math.max(0, this.avance)) * n,
        i = Math.min(n - 1, Math.floor(t)),
        f = t - i;
      const ya = [Q[i][0] + (Q[i + 1][0] - Q[i][0]) * f, Q[i][1] + (Q[i + 1][1] - Q[i][1]) * f],
        S = L => L.map((q, k) => (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
      const largo = Q.reduce((s, q, k) => (k ? s + Math.hypot(q[0] - Q[k - 1][0], q[1] - Q[k - 1][1]) : 0), 0),
        chico = largo < 26;
      let k = n;
      while (k > 0 && Math.hypot(Q[n][0] - Q[k][0], Q[n][1] - Q[k][1]) < 13) k--; // dirección final, medida unos píxeles antes de la punta
      const a = Math.atan2(Q[n][1] - Q[k][1], Q[n][0] - Q[k][0]),
        h = 12,
        P = [
          [Q[n][0] + Math.cos(a) * 3, Q[n][1] + Math.sin(a) * 3],
          ...[2.6, -2.6].map(g => [Q[n][0] + Math.cos(a + g) * h, Q[n][1] + Math.sin(a + g) * h]),
        ];
      r.a.setAttribute('d', chico ? '' : S(Q));
      r.b.setAttribute('d', chico ? '' : S([...Q.slice(0, i + 1), ya]));
      r.c.setAttribute('d', chico ? '' : `M${P[1]}L${P[0]}L${P[2]}`);
      r.d.setAttribute('cx', ya[0].toFixed(1));
      r.d.setAttribute('cy', ya[1].toFixed(1));
      r.d.style.display = chico || Math.hypot(Q[n][0] - ya[0], Q[n][1] - ya[1]) < 9 ? 'none' : ''; // al llegar deja ver la punta
    }
  }
  // ---- marca de una parte concreta de un hueso; mas: otras que la acompañan, { p, texto, tono }
  ponePunto(p, texto, tono, mas = []) {
    this.marca.replaceChildren();
    const nueva = ({ p, texto, tono }) => {
      const d = tono ? { 'data-tono': tono } : {},
        t = svg('text', {}, this.marca);
      t.textContent = texto || '';
      return {
        p,
        a: svg('circle', { r: 13, class: 'aro', ...d }, this.marca),
        b: svg('circle', { r: 4.5, ...d }, this.marca),
        t,
      };
    };
    this.otros = p ? mas.map(nueva) : [];
    this.punto = p ? nueva({ p, texto, tono }) : null;
    if (p) this.#marcar();
  }
  #marcar() {
    const { M } = this,
      alturas = [];
    for (const { p, a, b, t } of [this.punto, ...this.otros]) {
      const q = M.proyectar(p),
        x = q[0] * M.cw,
        y = q[1] * M.ch;
      for (const c of [a, b]) {
        c.setAttribute('cx', x.toFixed(1));
        c.setAttribute('cy', y.toFixed(1));
      }
      // si dos marcas están casi juntas, el texto de la segunda va debajo
      const junto = alturas.some(([u, v]) => Math.abs(u - x) < 130 && Math.abs(v - y) < 24);
      alturas.push([x, y]);
      t.setAttribute('x', x.toFixed(1));
      t.setAttribute('y', (y + (junto ? 32 : -20)).toFixed(1));
    }
  }
}
