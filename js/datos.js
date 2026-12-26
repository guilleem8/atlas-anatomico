// Catálogo: nombres, enlaces entre estructuras, buscador y carga de la geometría.
import { json, descomprimir, decodificar, solapar } from './decodificar.js';
import { MOVIMIENTOS, REGIONES } from './movimientos.js';
import { LAMINAS } from './laminas.js';
import { PUNTOS, ZONAS, REGIONES as CUERPO } from './dolor.js';
import { NERVIOS, GRUPOS } from './nervios.js';
import { EXPLORACION, REGIONES as LUGARES, TIPOS } from './exploracion.js';
import { LESIONES, GRUPOS_LESION } from './lesiones.js';

export const CAPAS = [
  { id: 'huesos', n: 'Huesos', color: ['#ead6ab'], sis: ['huesos', 'dientes', 'cartilagos', 'discos', 'senos'] },
  { id: 'musculos', n: 'Músculos', color: ['#b9523d'], sis: ['musculos'] },
  { id: 'nervios', n: 'Nervios y encéfalo', color: ['#e8c23a'], sis: ['nervios', 'encefalo', 'medula'] },
  { id: 'vasos', n: 'Vasos sanguíneos', color: ['#c41f26', '#34589e'], sis: ['arterias', 'venas'] },
  {
    id: 'organos',
    n: 'Órganos',
    color: ['#cf7774'],
    sis: ['corazon', 'digestivo', 'respiratorio', 'urinario', 'genital', 'endocrino'],
  },
  { id: 'ligamentos', n: 'Ligamentos', color: ['#c9b98f'], sis: ['ligamentos'] },
  { id: 'envolturas', n: 'Fascias, bolsas y vainas', color: ['#7fb3bb'], sis: ['fascias', 'bolsas', 'vainas'] },
  { id: 'sentidos', n: 'Ojo y oído', color: ['#4e7f96'], sis: ['ojo', 'oido'] },
  { id: 'linfatico', n: 'Sistema linfático', color: ['#7fa65a'], sis: ['linfatico'] },
  { id: 'piel', n: 'Piel', color: ['#d8a98c'], sis: ['piel'] },
];
export const SISTEMAS = {
  huesos: 'Huesos',
  dientes: 'Dientes',
  cartilagos: 'Cartílagos',
  discos: 'Discos y meniscos',
  senos: 'Senos paranasales',
  musculos: 'Músculos',
  nervios: 'Nervios',
  encefalo: 'Encéfalo',
  medula: 'Médula espinal',
  corazon: 'Corazón',
  arterias: 'Arterias',
  venas: 'Venas',
  digestivo: 'Aparato digestivo',
  respiratorio: 'Aparato respiratorio',
  urinario: 'Aparato urinario',
  genital: 'Aparato genital',
  endocrino: 'Glándulas endocrinas',
  ligamentos: 'Ligamentos',
  fascias: 'Fascias',
  bolsas: 'Bolsas sinoviales',
  vainas: 'Vainas tendinosas',
  ojo: 'Ojo',
  oido: 'Oído',
  linfatico: 'Sistema linfático',
  piel: 'Piel',
};
export const capaDe = {};
CAPAS.forEach((c, k) => {
  c.k = k;
  c.sis.forEach(s => {
    capaDe[s] = c;
  });
});
export const PAPELES = {
  ag: ['Motores principales', 'agonistas', 'Motor principal'],
  si: ['Ayudan', 'sinergistas', 'Ayuda'],
  an: ['Se oponen', 'antagonistas', 'Se opone'],
};

// tildes fuera y todo en minúsculas, para buscar «biceps» y encontrar «Bíceps»
export const llano = t =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export async function abrir(avance) {
  const [A, C] = await Promise.all([json('datos/atlas.json', avance), json('datos/contenido.json', avance)]);
  return new Atlas(A, C);
}

export class Atlas {
  constructor(A, C) {
    Object.assign(this, {
      rig: A.rig,
      pal: A.pal,
      capas: A.capas,
      grupos: C.grupos,
      textos: C.textos,
      regiones: C.regiones,
      musculos: C.musculos,
      accidentes: C.accidentes,
      nervios: C.nervios,
      huesos: C.huesos,
      vecinos: C.vecinos, // qué huesos tocan a cada hueso, diente o ligamento
      cerca: C.cerca, // huesos por los que pasa cada músculo; un número negativo es un grupo entero
    });
    // piezas: registro geométrico + [español, latín, inglés, grupo, texto, sinónimos, nivel]
    this.P = A.piezas.map((p, gi) => ({
      gi,
      en: p[0],
      sys: p[1],
      k: p[2],
      lado: p[3],
      par: p[4],
      nv: p[5],
      nt: p[6],
      s: p[7],
      g: p[8],
      c: p[9],
      f: p[10],
      na: p[11],
      nc: p[12],
      bs: p[13],
      esp: p[14],
      cu: p[15],
      n: null,
      q: C.piezas[gi] || null,
    }));
    // piezas de cada archivo de geometría, en su orden: en[archivo][i] es la pieza y P[pieza].i su puesto
    this.en = {};
    A.capas.forEach((c, k) => {
      this.en[c.f] = this.P.filter(p => p.k === k).map((p, i) => {
        p.i = i;
        return p.gi;
      });
    });
    this.M = {};
    this.deMusculo = new Map(); // id → músculo · pieza → { m, parte }
    C.musculos.forEach(m => {
      m.gis = m.p.flatMap(x => x[2]);
      this.M[m.id] = m;
      m.p.forEach((x, j) =>
        x[2].forEach(gi => {
          if (!this.deMusculo.has(gi)) this.deMusculo.set(gi, { m, parte: j });
        }),
      );
    });
    this.P.forEach(p => {
      if (p.q) p.n = p.q[0];
    });
    CAPAS.forEach(c => {
      c.f = [...new Set(this.P.filter(p => p.q && capaDe[p.sys] === c).map(p => A.capas[p.k].f))];
    }); // archivos que necesita cada capa
    this.porGrupo = C.grupos.map(() => []);
    this.P.forEach(p => {
      if (p.q) this.porGrupo[p.q[3]].push(p.gi);
    });
    // movimientos en los que participa cada músculo
    this.V = {};
    this.movs = {};
    for (const v of MOVIMIENTOS) {
      this.V[v.id] = v;
      for (const papel of ['ag', 'si', 'an'])
        for (const r of v[papel]) {
          const [id, parte] = r.replace(/[~*]$/, '').split('.');
          (this.movs[id] ??= []).push({ v, papel, parte: parte || null });
        }
    }
    for (const id in this.movs) {
      // un movimiento con varias porciones aparece una sola vez, con su papel más importante
      const u = new Map();
      for (const x of this.movs[id]) {
        const y = u.get(x.v.id);
        if (!y) u.set(x.v.id, { ...x, partes: x.parte ? [x.parte] : [] });
        else if (y.papel === x.papel && x.parte) y.partes.push(x.parte);
      }
      this.movs[id] = [...u.values()];
    }
  }
  /** nombre para rótulos: el del músculo completo o el de la pieza */
  nombre(gi) {
    const d = this.deMusculo.get(gi);
    return d ? d.m.n : this.P[gi].n;
  }
  parte(gi) {
    const d = this.deMusculo.get(gi);
    return d && d.m.p.length > 1 ? d.m.p[d.parte][1] : '';
  }
  texto(gi) {
    const q = this.P[gi].q,
      g = this.grupos[q[3]];
    return q[4] >= 0 ? this.textos[q[4]] : null;
  }
  capa(gi) {
    return capaDe[this.P[gi].sys];
  }
  /** ¿la pieza gi, dibujada con el lado l, queda en el lado izquierdo del cuerpo? */
  izq(gi, l) {
    return l === 1 || this.P[gi].lado === 2;
  }
  /** clave (pieza × 2 + reflejo) de la pieza en un lado del cuerpo, o null si ahí no existe */
  clave(gi, izq) {
    const p = this.P[gi];
    return p.par ? gi * 2 + (izq ? 1 : 0) : p.lado === 0 || (p.lado === 2) === izq ? gi * 2 : null;
  }
  claves(gis, izq) {
    const k = gis.map(gi => this.clave(gi, izq)).filter(x => x !== null);
    return k.length ? k : gis.map(gi => gi * 2);
  }

  indice() {
    if (this.ind) return this.ind;
    const I = [],
      mete = (n, otros, sub, peso, dato) => {
        const b = llano(n),
          t = [b, ...otros.filter(Boolean).map(llano)];
        I.push({ n, sub, peso, dato, b, t: ` ${t.join(' · ')} · ` });
      },
      G = this.grupos;
    for (const m of this.musculos)
      mete(
        m.n,
        [m.la, m.s, ...m.p.map(x => x[1]), ...m.gis.map(gi => this.P[gi].n + ' ' + this.P[gi].en)],
        'Músculo · ' + this.regiones[m.r],
        3,
        { musculo: m.id },
      );
    for (const v of MOVIMIENTOS)
      mete(v.n, [v.ej, REGIONES.find(r => r[0] === v.r)[1]], 'Movimiento · ' + REGIONES.find(r => r[0] === v.r)[1], 2.6, {
        movimiento: v.id,
      });
    for (const l of LAMINAS) mete(l.n, [l.s.n], 'Lámina · ' + l.s.n, 2.2, { lamina: l.id });
    mete('¿Dónde duele?', ['dolor', 'dolor referido puntos gatillo mapa del dolor'], 'Dolor referido · Toca la zona', 5.2, {
      duele: '',
    });
    mete('Examen', ['preguntas test repasar estudiar practicar cuestionario'], 'Preguntas para repasar', 2.6, { examen: true });
    for (const id in PUNTOS) {
      const m = this.M[id],
        n = PUNTOS[id].length;
      mete(
        m.n,
        ['dolor referido punto gatillo puntos gatillo miofascial trigger point contractura', m.la, m.s],
        `Dolor referido · ${n} ${n > 1 ? 'puntos' : 'punto'} gatillo`,
        2.3,
        { gatillo: id },
      );
    }
    for (const z in ZONAS) {
      const { n, r, s } = ZONAS[z],
        lugar = CUERPO.find(c => c[0] === r)[1];
      mete(n, [`dolor duele dolor referido ${lugar}`, s], 'Dónde duele · ' + lugar, 2.1, { duele: z });
    }
    mete(
      '¿Dónde se te duerme?',
      ['hormigueo piel dormida dermatoma dermatomas sensibilidad nervio raíz zona'],
      'Nervios y raíces · Toca la zona',
      3.2,
      { caso: 'nervio' },
    );
    for (const id in NERVIOS) {
      const e = NERVIOS[id],
        caso = 'nervio-' + id,
        propio = /^Nervio/.test(e.n);
      mete(
        propio ? `Lesión de${/^Nervios/.test(e.n) ? ' los' : 'l'} ${e.n[0].toLowerCase()}${e.n.slice(1)}` : e.n,
        [e.n, e.la, e.s, e.r, 'lesión parálisis dormido hormigueo fuerza', e.disco && 'dermatoma miotoma hernia de disco'],
        (propio ? 'Nervios · ' : 'Raíces · ') + GRUPOS.find(g => g[0] === e.g)[1],
        2.1,
        { caso },
      );
      if (e.busca) mete(e.busca, [e.n], e.n + ' · Dolor que baja por la pierna', 2.4, { caso });
      e.niveles.forEach((q, j) => {
        if (q.alias) mete(q.alias, [e.n, e.s, q.d], [e.n, q.c].filter(Boolean).join(' · '), 2.4, { caso, j });
      });
    }
    for (const id in EXPLORACION) {
      const e = EXPLORACION[id],
        lugar = LUGARES.find(g => g[0] === e.g)[1],
        [, , , , tipo, palabras] = TIPOS.find(t => t[0] === e.k),
        de = (...campos) => e.niveles.flatMap(q => campos.map(c => q[c]));
      mete(
        e.n,
        [...new Set([e.sub, `${palabras} ${lugar}`, ...de('alias', 'c', 'busca')])],
        [tipo, lugar, e.sub].filter(Boolean).join(' · '),
        2.2,
        { caso: 'explora-' + id },
      );
    }
    for (const id in LESIONES) {
      const e = LESIONES[id],
        lugar = GRUPOS_LESION.find(g => g[0] === e.g)[1];
      mete(
        e.n,
        [e.sub, `lesión lesiones frecuentes ${lugar}`, e.busca, ...e.niveles.map(q => q.c)],
        ['Lesión', lugar, e.sub].filter(Boolean).join(' · '),
        2.7,
        { caso: 'lesion-' + id },
      );
    }
    const vistos = new Set();
    for (const p of this.P) {
      if (!p.q || this.deMusculo.has(p.gi) || vistos.has(p.n + p.sys)) continue;
      vistos.add(p.n + p.sys);
      mete(
        p.n,
        [p.q[1], p.q[2], p.q[5]],
        SISTEMAS[p.sys] + ' · ' + G[p.q[3]][1],
        p.sys === 'huesos' ? 2.8 : p.sys === 'piel' || p.sys === 'linfatico' ? 1 : 1.8,
        { pieza: p.gi },
      );
    }
    for (const gi in this.accidentes.puntos) {
      const p = this.P[gi];
      this.accidentes.puntos[gi].forEach(([k], j) => {
        const a = this.accidentes.nombres[k];
        mete(a[0], [a[1], a[2], p.n], 'Parte · ' + p.n, 1.4, { pieza: +gi, accidente: j });
      });
    }
    for (const c of CAPAS) for (const x of c.sis) mete(SISTEMAS[x], [c.n], 'Sistema', 2.4, { sistema: x });
    G.forEach((g, k) => {
      if (g[0] !== 'musculos' || this.porGrupo[k].length > 1)
        mete(g[1], [SISTEMAS[g[0]]], 'Grupo · ' + SISTEMAS[g[0]], 1.2, { grupo: k });
    });
    return (this.ind = I);
  }
  buscar(texto, max = 40) {
    const q = llano(texto).trim();
    if (q.length < 2) return [];
    const pal = q.split(/\s+/),
      enteras = pal.map(w => new RegExp(`(^|[^a-z0-9])${w.replace(/[^a-z0-9]/g, '\\$&')}([^a-z0-9]|$)`)),
      R = [];
    for (const e of this.indice()) {
      let s = 0;
      for (const [k, w] of pal.entries()) {
        if (!e.t.includes(w)) {
          s = -1;
          break;
        }
        s += e.b.startsWith(w)
          ? 5
          : (' ' + e.b).includes(' ' + w)
            ? 4
            : enteras[k].test(e.t)
              ? 3
              : e.b.includes(w) && w.length > 3 // tres letras sueltas dentro de un nombre dicen poco: «lca» no es el calcáneo
                ? 2
                : e.t.includes(' ' + w)
                  ? 1.6
                  : 0.6;
      }
      if (s < 0) continue;
      if (pal.length > 1 && e.t.includes(' ' + q)) s += 5; // con las palabras seguidas
      if (e.b === q) s += 8;
      else if (e.b.startsWith(q)) s += 3;
      else if (pal.length < 2 && e.t.includes(` · ${q} · `)) s += 2.5; // es otro de sus nombres
      R.push([s / pal.length + e.peso - e.b.length * 0.035, e]);
    }
    const mejor = (a, b) => b[0] - a[0],
      veces = {};
    for (const x of R.sort(mejor)) if ((veces[x[1].b] = (veces[x[1].b] || 0) + 1) > 2) x[0] -= 6; // «Cuello» es parte de muchos huesos
    return R.sort(mejor)
      .slice(0, max)
      .map(x => x[1]);
  }

  /** descarga y descomprime un archivo de geometría; devuelve la capa del motor */
  async cargar(archivo, motor, avance) {
    const k = this.capas.findIndex(c => c.f === archivo),
      ps = this.en[archivo].map(gi => this.P[gi]);
    let geo = await decodificar(await descomprimir(await json(`datos/${archivo}.json`, avance)), this.capas[k], ps);
    if (archivo === 'piel') geo = await solapar(geo, ps);
    if (archivo !== 'musculos') geo.quieta = true;
    return motor.anadir(archivo, geo, ps);
  }
}
