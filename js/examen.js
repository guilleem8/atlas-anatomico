// Examen: qué se pregunta de cada zona del cuerpo, con qué respuestas y cuándo vuelve lo fallado.
// Aquí no se dibuja nada: las preguntas las monta y las corrige aula.js.
import { LAMINAS, clavesDe } from './laminas.js';
import { MOVIMIENTOS } from './movimientos.js';
import { llano } from './datos.js';

const lista = t => t.split(/\s+/).filter(Boolean);
const LAM = new Map(LAMINAS.map(l => [l.id, l]));

// ───────────────────────── lo que se puede elegir
const CODO = 110,
  RODILLA = 45; // en las láminas del brazo o de la pierna enteros, alturas por las que se reparten entre dos zonas (cm)
/** zonas · l: láminas de las que salen las preguntas · r, m: regiones y otros músculos sueltos · desde, hasta: alturas que entran */
export const ZONAS = [
  { id: 'todo', n: 'Todo el cuerpo' },
  {
    id: 'cabeza',
    n: 'Cabeza',
    l: `craneo-frente craneo-perfil base-craneo cara masticacion ojo oido dientes salivales senos encefalo encefalo-medio
      encefalo-base nucleos arterias-cerebro arterias-cabeza nervios-cabeza`,
    r: [0, 1, 2],
    m: 'geniogloso hiogloso',
  },
  { id: 'cuello', n: 'Cuello', l: 'atlas-axis cuello faringe laringe nuca', r: [3, 4, 5] },
  {
    id: 'espalda',
    n: 'Espalda',
    l: 'columna vertebras sacro ligamentos-columna espalda erectores medula',
    r: [6, 7],
    m: 'serrato-post-sup serrato-post-inf cuadrado-lumbar',
  },
  { id: 'torax', n: 'Tórax', l: 'caja-toracica pecho diafragma pulmones corazon grandes-vasos', r: [8] },
  {
    id: 'abdomen',
    n: 'Abdomen y pelvis',
    l: `pared-abdomen pared-posterior digestivo higado arterias-abdomen porta rinones pelvis-osea suelo-pelvico
      pelvis-masculina`,
    r: [9, 10],
    m: 'diafragma iliaco psoas-mayor',
  },
  {
    id: 'hombro',
    n: 'Hombro y brazo',
    l: `escapula-humero escapula-humero-detras hombro-ligamentos hombro manguito brazo-anterior brazo-posterior
      plexo-braquial arterias-brazo venas-brazo`,
    r: [11, 12],
    m: `trapecio dorsal-ancho elevador-escapula romboides-mayor romboides-menor serrato-anterior pectoral-mayor
      pectoral-menor subclavio`,
    desde: CODO,
  },
  {
    id: 'antebrazo',
    n: 'Antebrazo y mano',
    l: `codo radio-cubito antebrazo-anterior antebrazo-posterior mano-huesos muneca palma dorso-mano plexo-braquial
      arterias-brazo venas-brazo`,
    r: [13, 14, 15],
    hasta: CODO + 3,
  },
  {
    id: 'cadera',
    n: 'Cadera y muslo',
    l: `pelvis-osea femur femur-detras cadera gluteos muslo-anterior muslo-posterior nervios-pierna arterias-pierna
      venas-pierna`,
    r: [16, 17, 18, 19],
    desde: RODILLA,
  },
  {
    id: 'pierna',
    n: 'Pierna y pie',
    l: `rodilla tibia-perone tibia-perone-detras pierna-anterior pierna-posterior pie-huesos tobillo planta dorso-pie
      nervios-pierna arterias-pierna venas-pierna`,
    r: [20, 21, 22, 23],
    hasta: RODILLA + 2,
  },
];
export const TEMAS = [
  { id: 'musculos', n: 'Músculos', sis: ['musculos'] },
  { id: 'huesos', n: 'Huesos', sis: ['huesos', 'dientes', 'cartilagos'] },
  { id: 'articulaciones', n: 'Articulaciones', sis: ['ligamentos', 'discos'] },
  { id: 'nervios', n: 'Nervios y encéfalo', sis: ['nervios', 'encefalo', 'medula'] },
  { id: 'vasos', n: 'Vasos', sis: ['arterias', 'venas'] },
  {
    id: 'organos',
    n: 'Órganos',
    sis: ['corazon', 'digestivo', 'respiratorio', 'urinario', 'genital', 'endocrino', 'ojo', 'oido', 'senos'],
  },
];
/** peso: cuánto sale cada tipo · tema: el que tiene que estar elegido para que salga */
export const TIPOS = [
  { id: 'toca', n: 'Localizar', d: 'Lees un nombre y lo tocas en el cuerpo', peso: 3 },
  { id: 'nombre', n: 'Reconocer', d: 'Se señala algo y eliges cómo se llama', peso: 3 },
  { id: 'nervio', n: 'Nervios', d: 'Qué nervio mueve cada músculo', peso: 1.6, tema: 'musculos' },
  { id: 'sujecion', n: 'Origen e inserción', d: 'Dónde nace y dónde se inserta', peso: 1.6, tema: 'musculos' },
  { id: 'funcion', n: 'Movimientos', d: 'Qué hace cada músculo', peso: 1.8, tema: 'musculos' },
];
const temaDe = {};
for (const t of TEMAS) for (const s of t.sis) temaDe[s] = t.id;

/** láminas de una zona: las suyas o, si la zona es «lamina-…», solo esa */
export function laminasDe(zona) {
  if (zona.startsWith('lamina-')) return [LAM.get(zona.slice(7))].filter(Boolean);
  const z = ZONAS.find(x => x.id === zona);
  return z?.l ? lista(z.l).map(id => LAM.get(id)) : LAMINAS.filter(l => l.s.id !== 'general');
}
export const nombreZona = zona => (zona.startsWith('lamina-') ? LAM.get(zona.slice(7)).n : ZONAS.find(x => x.id === zona).n);
export const valeZona = zona => (zona.startsWith('lamina-') ? LAM.has(zona.slice(7)) : ZONAS.some(x => x.id === zona));

// ───────────────────────── cosas que se ven en una lámina
// demasiado menudo, o repetido, para un examen
const MENUDO = new RegExp(
  [
    '^Ramas? ',
    '^Raíz (anterior|posterior) del nervio cutáneo|^Raíz (sensitiva|motora) del nervio trigémino',
    '^División |^Red |^Anastomosis |^Bifurcación |^Tenia |^Valva |^Músculo papilar|^Bronquio segmentario|^Núcleo pulposo',
    '^Disco (intervertebral|interpúbico)|^Cartílago (costal|corniculado)|^Ligamento intercornual',
    '^(Arterias|Venas) (digitales|metacarpianas|metatarsianas|femorales|intercapitulares|perforantes|circunflejas|cardíacas|de la)',
    '^Vena (posterior|inferior) del ventrículo|^Arterias sigmoideas|^Venas sigmoideas',
    '^Giros? y surco|^Giros |^Giro (occipital|del cíngulo)|^Plano temporal|^Ínsula|^Fosa interpeduncular|^Pedúnculo del flóculo',
    '^(Lobulillo (?!parietal)|Folium|Declive|Culmen|Túber|Nódulo|Língula|Ala del lobulillo)|del vermis$',
    '^Núcleos? (coclear|salival|ambiguo|vestibular|septal|del|posterior|motor|accesorio|lentiforme)',
    '^(Segmento|Cámara) (anterior|posterior) del globo|^Cuerpo vítreo|^Zónula',
    '^Estría|^Sínfisis sacrococcígea|^Arco tendinoso|^Conducto pancreático accesorio|^Glándula parótida accesoria',
  ].join('|'),
);
// en las láminas de la muñeca y del tobillo hay decenas de ligamentos: estos son los que se estudian
const SOLO = {
  muneca:
    /escafosemilunar|semilunopiramidal interóseo|colateral (radial|cubital) del carpo|transverso profundo|radioescafocapitado|radiocarpiano dorsal|pisiganchoso|pisimetacarpiano/,
  tobillo:
    /astragaloperoneo|calcaneoperoneo|tibioperoneo (anterior|posterior)|tibionavicular|tibiocalcáneo|tibioastragalino|calcaneonavicular plantar|plantar largo|^Membrana|transverso profundo/,
};
/** el nombre con el que se pregunta: las porciones de una misma cosa cuentan como una sola */
const juntar = (n, p, l) => {
  if (p.sys === 'ligamentos') return n.replace(/, porción .*$/, '');
  if (p.sys === 'arterias') return n.replace(/, segmento .*$/, '');
  if (p.sys === 'venas') return n.replace(/ \(porción .*\)$/, '');
  if (!/ del hígado( |$)/.test(n)) return n;
  return l.id === 'digestivo' ? 'Hígado' : n.replace(/ \(.*\)$/, '');
};
/** lo que se puede preguntar de una lámina: id → { id, n: nombre, sys, tema, claves, m: músculo } */
export function cosasDe(l, T) {
  if (l.cosas) return l.cosas;
  const R = (l.cosas = new Map()),
    muda = p => l.mudas?.some(x => (typeof x === 'number' ? p.q[3] === x : x.test(p.q[2])));
  for (const k of clavesDe(l, T.P).ver) {
    const p = T.P[k >> 1],
      m = T.deMusculo.get(p.gi)?.m,
      n = m ? m.n : juntar(p.n, p, l);
    if (muda(p) || MENUDO.test(n) || (SOLO[l.id] && !SOLO[l.id].test(n)) || !temaDe[p.sys]) continue;
    if (l.id === 'higado' && n === 'Hígado') continue; // ahí se preguntan sus segmentos
    const id = m ? 'm:' + m.id : 'p:' + p.sys + '/' + n;
    if (!R.has(id)) R.set(id, { id, n, sys: p.sys, tema: temaDe[p.sys], claves: [], m, l: l.id });
    R.get(id).claves.push(k);
  }
  return R;
}
/** temas de los que hay algo que preguntar en una zona */
export function temasDe(zona, T) {
  const S = new Set();
  for (const l of laminasDe(zona)) for (const c of cosasDe(l, T).values()) S.add(c.tema);
  return S;
}
/** músculos que entran en una zona */
function musculosDe(zona, T) {
  if (zona.startsWith('lamina-'))
    return [...new Set([...cosasDe(LAM.get(zona.slice(7)), T).values()].map(c => c.m).filter(Boolean))];
  const z = ZONAS.find(x => x.id === zona),
    sueltos = new Set(lista(z.m || ''));
  return T.musculos.filter(m => m.id !== 'tendon-aquiles' && (!z.r || z.r.includes(m.r) || sueltos.has(m.id)));
}
/** ¿queda dentro de la zona, por su altura? */
export function enZona(zona, claves, T) {
  const { desde = -1e9, hasta = 1e9 } = ZONAS.find(x => x.id === zona) || {};
  return claves.some(k => {
    const [, y, , r] = T.P[k >> 1].bs;
    return y + r * 0.5 > desde && y - r * 0.5 < hasta;
  });
}

// el todo y sus partes: tocar una parte vale por el todo y ninguna es respuesta falsa de la otra
const TODOS = [
  [/^Hígado/, / del hígado/],
  [/^Nervio trigémino/, /nervio trigémino$/],
  [/^Nervio vestibulococlear/, /^Nervio (coclear|vestibular)$/],
  [/^Mesencéfalo/, /^(Colículo|Base del pedúnculo)/],
  [/^Bulbo raquídeo/, /^(Oliva|Pirámide del bulbo)/],
  [/^Raíces del plexo/, /^Tronco .* del plexo/],
  [/^Tronco pulmonar/, /^Bifurcación del tronco pulmonar/],
  [/^Tálamo/, /^Estría medular|^Cuerpo geniculado/],
  [/^Lengua/, /^Úvula/],
];
const parteDe = (todo, parte) => TODOS.some(([a, b]) => a.test(todo) && b.test(parte));
const sinLado = n => n.replace(/ (derech|izquierd)[oa]s?\b/, '');
// en el corazón, la derecha y la izquierda son cosas distintas, no la misma a cada lado
const CORAZON = /^(Aurícula|Ventrículo|Arteria coronaria) /;
const chocanNombres = (a, b) => a === b || (sinLado(a) === sinLado(b) && !CORAZON.test(a)) || parteDe(a, b) || parteDe(b, a);
/** ¿tocar esa pieza es acertar? */
export function vale(q, gi, T) {
  const p = T.P[gi],
    l = LAM.get(q.r.l),
    m = T.deMusculo.get(gi)?.m;
  return m ? 'm:' + m.id === q.r.c : juntar(p.n, p, l) === q.bien || parteDe(q.bien, p.n);
}

// vértebras y costillas: contiguas no se distinguen a ojo, así que las respuestas van separadas y solo se hacen tocar las que
// tienen algo propio
const ORDINALES = 'Primera Segunda Tercera Cuarta Quinta Sexta Séptima Octava Novena Décima Undécima Duodécima'.split(' ');
const serie = n => {
  const [, z, k] = n.match(/^Vértebra ([CTL])(\d+)/) || [];
  if (z) return ['v', { C: 0, T: 7, L: 19 }[z] + +k];
  if (/^(Atlas|Axis)/.test(n)) return ['v', n.startsWith('Atlas') ? 1 : 2];
  return / costilla$/.test(n) ? ['c', ORDINALES.indexOf(n.split(' ')[0]) + 1] : null;
};
const contiguas = (a, b) => {
  const x = serie(a),
    y = serie(b);
  return x && y && x[0] === y[0] && Math.abs(x[1] - y[1]) < (x[0] === 'v' ? 4 : 3);
};
const anonima = n => serie(n) && !/^(Atlas|Axis|Vértebra (C7|L5))|^(Primera|Duodécima) costilla/.test(n);

const PREGUNTA = [
  [/^(Atlas|Axis|Vértebra)/, '¿Qué vértebra es esta?'],
  [/ costilla$/, '¿Qué costilla es esta?'],
  [/^Falange/, '¿Qué falange es esta?'],
  [/^Cartílago/, '¿Qué cartílago es este?'],
  [/^(Incisivo|Canino|Primer (pre)?molar|Segundo (pre)?molar)/, '¿Qué diente es este?'],
  [/^Nervio /, '¿Qué nervio es este?'],
  [/^Arteria /, '¿Qué arteria es esta?'],
  [/^Vena /, '¿Qué vena es esta?'],
  [/^Ligamento /, '¿Qué ligamento es este?'],
  [/^Giro /, '¿Qué giro es este?'],
];
/** «¿Qué ligamento es este?», salvo que esa palabra descubra la respuesta por ser la única que la lleva */
function queEs(c, ops) {
  const nada = '¿Qué es esto?',
    p = PREGUNTA.find(([x]) => x.test(c.n));
  if (c.m) return c.m.id === 'tendon-aquiles' ? nada : '¿Qué músculo es este?';
  if (p) return ops.filter(o => p[0].test(o.n)).length > 1 ? p[1] : nada;
  return c.sys === 'huesos' && !/^(Cuerpo|Manubrio|Apófisis)/.test(c.n) ? '¿Qué hueso es este?' : nada;
}

// ───────────────────────── nervios
/** Qué nervio mueve cada músculo. z: grupos entre los que se buscan respuestas falsas; otros, si no son los suyos ·
 *  tienta: respuesta falsa que sale siempre · tres: las tres falsas, si el músculo tiene dos nervios ·
 *  no: nervios que no son falsos del todo, porque uno sale del otro o porque también llega ahí */
const NERVIOS = [
  { n: 'Nervio axilar', z: 'brazo', m: 'deltoides redondo-menor' },
  { n: 'Nervio supraescapular', z: 'brazo', m: 'supraespinoso infraespinoso' },
  { n: 'Nervio subescapular inferior', z: 'brazo', m: 'redondo-mayor', no: ['Nervio toracodorsal'] },
  { n: 'Nervio toracodorsal', z: 'brazo espalda', m: 'dorsal-ancho' },
  { n: 'Nervio dorsal de la escápula', z: 'brazo espalda', m: 'elevador-escapula romboides-mayor romboides-menor' },
  { n: 'Nervio torácico largo', z: 'brazo tronco', m: 'serrato-anterior' },
  { n: 'Nervio accesorio (XI)', z: 'brazo espalda cuello', m: 'trapecio esternocleidomastoideo' },
  { n: 'Nervio musculocutáneo', z: 'brazo mano', m: 'biceps-braquial coracobraquial' },
  { n: 'Nervio musculocutáneo', z: 'brazo mano', m: 'braquial', no: ['Nervio radial'] }, // el radial le da una rama
  {
    n: 'Nervio radial',
    z: 'brazo mano',
    m: 'triceps anconeo braquiorradial extensor-radial-largo extensor-radial-corto supinador',
    no: ['Nervio interóseo posterior (del radial)'],
  },
  {
    n: 'Nervio interóseo posterior (del radial)',
    z: 'mano',
    m: `extensor-dedos extensor-menique extensor-cubital-carpo abductor-largo-pulgar extensor-corto-pulgar
      extensor-largo-pulgar extensor-indice`,
    no: ['Nervio radial'],
    tienta: 'Nervio interóseo anterior (del mediano)',
  },
  {
    n: 'Nervio mediano',
    z: 'brazo mano',
    m: `pronador-redondo flexor-radial-carpo palmar-largo flexor-superficial-dedos abductor-corto-pulgar oponente-pulgar`,
    no: ['Nervio interóseo anterior (del mediano)'],
  },
  {
    n: 'Nervio interóseo anterior (del mediano)',
    z: 'mano',
    m: 'pronador-cuadrado flexor-largo-pulgar',
    no: ['Nervio mediano'],
    tienta: 'Nervio interóseo posterior (del radial)',
  },
  {
    n: 'Nervio cubital',
    z: 'brazo mano',
    m: `flexor-cubital-carpo aductor-pulgar abductor-menique flexor-menique oponente-menique interoseos-dorsales-mano
      interoseos-palmares`,
  },
  {
    n: 'Nervios mediano y cubital',
    m: 'flexor-profundo-dedos flexor-corto-pulgar lumbricales-mano',
    tres: ['Solo el nervio mediano', 'Solo el nervio cubital', 'Nervio radial'],
  },
  { n: 'Nervio femoral', z: 'pierna', m: 'iliaco recto-femoral vasto-lateral vasto-medial vasto-intermedio sartorio' },
  { n: 'Nervio femoral', z: 'pierna', m: 'pectineo', no: ['Nervio obturador'] },
  { n: 'Nervio obturador', z: 'pierna', m: 'aductor-largo aductor-corto gracil' },
  {
    n: 'Nervios obturador y ciático',
    m: 'aductor-mayor',
    tres: ['Solo el nervio obturador', 'Solo el nervio ciático', 'Nervio femoral'],
  },
  {
    n: 'Nervio glúteo superior',
    z: 'pierna',
    m: 'gluteo-medio gluteo-menor tensor-fascia-lata',
    tienta: 'Nervio glúteo inferior',
  },
  { n: 'Nervio glúteo inferior', z: 'pierna', m: 'gluteo-mayor', tienta: 'Nervio glúteo superior' },
  {
    n: 'Nervio ciático',
    z: 'pierna',
    m: 'biceps-femoral semitendinoso semimembranoso',
    no: ['Nervio tibial', 'Nervio peroneo profundo', 'Nervio peroneo superficial'],
  },
  {
    n: 'Nervio tibial',
    z: 'pierna pie',
    m: 'gastrocnemio soleo plantar popliteo tibial-posterior flexor-largo-dedos-pie flexor-largo-gordo',
    no: ['Nervio plantar medial', 'Nervio plantar lateral'],
  },
  {
    n: 'Nervio peroneo profundo',
    z: 'pierna pie',
    m: `tibial-anterior extensor-largo-dedos-pie extensor-largo-gordo tercer-peroneo extensor-corto-dedos-pie
      extensor-corto-gordo`,
    tienta: 'Nervio peroneo superficial',
  },
  { n: 'Nervio peroneo superficial', z: 'pierna pie', m: 'peroneo-largo peroneo-corto', tienta: 'Nervio peroneo profundo' },
  { n: 'Nervio plantar medial', z: 'pie', m: 'abductor-gordo flexor-corto-dedos-pie', tienta: 'Nervio plantar lateral' },
  { n: 'Nervio plantar medial', z: 'pie', m: 'flexor-corto-gordo', no: ['Nervio plantar lateral'] },
  {
    n: 'Nervio plantar lateral',
    z: 'pie',
    tienta: 'Nervio plantar medial',
    m: `aductor-gordo cuadrado-plantar abductor-quinto-pie flexor-quinto-pie oponente-quinto-pie interoseos-dorsales-pie
      interoseos-plantares`,
  },
  {
    n: 'Nervios plantares medial y lateral',
    m: 'lumbricales-pie',
    tres: ['Solo el nervio plantar medial', 'Solo el nervio plantar lateral', 'Nervio peroneo profundo'],
  },
  {
    n: 'Nervio facial (VII)',
    z: 'cabeza cuello',
    m: `platisma estilohioideo frontal temporoparietal orbicular-ojo corrugador procero nasal depresor-tabique
      elevador-labio-ala elevador-labio cigomatico-mayor cigomatico-menor elevador-angulo risorio orbicular-boca buccinador
      depresor-angulo depresor-labio mentoniano`,
  },
  {
    n: 'Nervio mandibular (V3)',
    z: 'cabeza cuello',
    m: 'temporal masetero pterigoideo-medial pterigoideo-lateral milohioideo',
  },
  {
    n: 'Nervios trigémino (V) y facial (VII)',
    m: 'digastrico',
    tres: ['Solo el nervio facial (VII)', 'Solo el nervio trigémino (V)', 'Nervio hipogloso (XII)'],
  },
  { n: 'Nervio maxilar (V2)', z: 'cabeza', m: '' },
  { n: 'Nervio hipogloso (XII)', z: 'cabeza cuello', m: 'geniogloso hiogloso' },
  { n: 'Nervio glosofaríngeo (IX)', z: 'cabeza cuello laringe', m: 'estilofaringeo' },
  {
    n: 'Nervio vago (X), por el plexo faríngeo',
    z: '',
    m: 'palatofaringeo constrictores',
    otros: 'cuello',
    no: ['Nervio glosofaríngeo (IX)', 'Nervio accesorio (XI)', 'Nervio laríngeo recurrente (X)'],
  },
  {
    n: 'Asa cervical (C1-C3)',
    z: 'cuello',
    m: 'esternohioideo esternotiroideo omohioideo',
    no: ['Nervio hipogloso (XII)'],
  },
  { n: 'Nervio laríngeo superior (X)', z: 'laringe', m: 'cricotiroideo', tienta: 'Nervio laríngeo recurrente (X)' },
  {
    n: 'Nervio laríngeo recurrente (X)',
    z: 'laringe cuello',
    otros: 'laringe',
    m: 'cricoaritenoideo-posterior cricoaritenoideo-lateral tiroaritenoideo',
    tienta: 'Nervio laríngeo superior (X)',
  },
  { n: 'Nervio hipogloso (XII)', z: 'laringe', m: '' },
  { n: 'Nervio facial (VII)', z: 'laringe', m: '' },
  { n: 'Nervio oculomotor (III)', z: 'ojo', m: 'recto-superior recto-inferior recto-medial oblicuo-inferior elevador-parpado' },
  { n: 'Nervio troclear (IV)', z: 'ojo', m: 'oblicuo-superior' },
  { n: 'Nervio abducens (VI)', z: 'ojo', m: 'recto-lateral' },
  { n: 'Nervio óptico (II)', z: 'ojo', m: '' },
  { n: 'Nervio facial (VII)', z: 'ojo', m: '' },
  { n: 'Nervio frénico (C3-C5)', z: 'tronco', m: 'diafragma' },
  {
    n: 'Nervios intercostales',
    z: 'tronco espalda',
    m: 'serrato-post-sup serrato-post-inf transverso-torax recto-abdomen oblicuo-externo oblicuo-interno transverso-abdomen',
  },
  { n: 'Nervio vago (X)', z: 'tronco', m: '' },
  { n: 'Nervio femoral', z: 'tronco', m: '' },
  {
    n: 'Ramos posteriores de los nervios espinales',
    z: 'espalda tronco',
    m: 'esplenio-cabeza esplenio-cuello longisimo iliocostal espinal semiespinoso multifidos rotadores interespinosos',
  },
  {
    n: 'Nervio suboccipital (C1)',
    z: 'nuca',
    m: 'recto-post-mayor recto-post-menor oblicuo-sup-cabeza oblicuo-inf-cabeza',
    no: ['Ramos posteriores de los nervios espinales'],
  },
  { n: 'Nervio accesorio (XI)', z: 'nuca', m: '' },
  { n: 'Nervio occipital menor', z: 'nuca', m: '' },
  { n: 'Nervio dorsal de la escápula', z: 'nuca', m: '' },
  { n: 'Nervio pudendo', z: 'suelo', m: 'esfinter-anal' },
  { n: 'Nervio obturador', z: 'suelo', m: '' },
  { n: 'Nervio ciático', z: 'suelo', m: '' },
  { n: 'Nervio glúteo inferior', z: 'suelo', m: '' },
].map(x => ({ ...x, z: lista(x.z || ''), otros: lista(x.otros || x.z || ''), m: lista(x.m), no: new Set(x.no || []) }));
const nervioDe = id => NERVIOS.find(x => x.m.includes(id));
const seExcluyen = (a, b) => a.n === b.n || a.no.has(b.n) || b.no.has(a.n);

// ───────────────────────── orígenes e inserciones
const VACIAS = new Set(lista('de del la las el los y e en por con a al su sus un una que se mas o hueso apofisis lado junto'));
/** palabras que cuentan, en singular y en orden; los nombres distintos de un mismo sitio se igualan */
const palabras = t =>
  llano(t)
    .replace(/isquiopubiana/g, 'rama inferior pubis')
    .replace(/fosa trocanterica/g, 'fosa trocanter mayor')
    .replace(/costilla inmediatamente inferior/g, 'costilla siguiente')
    .split(/[^a-z]+/)
    .filter(w => w.length > 1 && !VACIAS.has(w))
    .map(w => (w.length > 4 ? w.replace(/(es|s)$/, '') : w));
// dos sitios que solo se distinguen en una de estas palabras son dos sitios distintos…
const OPUESTOS = [
  'medial lateral',
  'anterior posterior',
  'superior inferior media',
  'mayor menor',
  'interna externa',
  'proximal media distal',
  'primera segunda',
  'primer segundo tercer cuarto quinto',
  'anterosuperior anteroinferior',
  'radial cubital',
].map(lista);
const HUESOS = new Set(lista('escapula humero clavicula radio cubito femur tibia perone calcaneo'));
/** vértebras (C1 = 1) o costillas y dedos que nombra un texto: [primera, última] */
const niveles = (t, x, n) => {
  const L = [...t.matchAll(x)].map(n);
  return L.length ? [Math.min(...L), Math.max(...L)] : null;
};
const VERTEBRAS = [/\b([CTL])(\d+)/g, m => ({ C: 0, T: 7, L: 19 })[m[1]] + +m[2]],
  NUMEROS = [/(\d+)\.(?:[ªº]|er)/g, m => +m[1]];
/** ¿podrían darse por buenos los dos a la vez? */
function seParecen(a, b) {
  const A = palabras(a),
    B = palabras(b),
    comunes = new Set(A.filter(w => B.includes(w))),
    parte = comunes.size / Math.min(new Set(A).size, new Set(B).size);
  if (comunes.has('cintilla')) return true;
  const ha = A.filter(w => HUESOS.has(w)),
    hb = B.filter(w => HUESOS.has(w));
  if (ha.length && hb.length && !ha.some(w => hb.includes(w))) return false;
  // …si califican a lo mismo: «epicóndilo medial» y «epicóndilo lateral»
  for (const g of OPUESTOS)
    for (const [i, x] of A.entries())
      for (const [j, y] of B.entries())
        if (x !== y && g.includes(x) && g.includes(y) && !A.includes(y) && !B.includes(x))
          if ((i && A[i - 1] === B[j - 1]) || (A[i + 1] && A[i + 1] === B[j + 1])) return false;
  for (const x of [VERTEBRAS, NUMEROS]) {
    const p = niveles(a, ...x),
      q = niveles(b, ...x);
    if (p && q && (p[1] < q[0] || q[1] < p[0])) return false;
  }
  return parte >= 0.4;
}
const ADJETIVOS =
  /^(later|media|anter|poste|super|infer|mayor|menor|largo|corto|profu|dorsa|exter|inter|prime|terce|segun|ante|abdom|torax|cuell|cabez)/;
// «dedos», «pulgar»… se repiten en el nombre y en el sitio: valen si también están en alguna respuesta falsa
const DEDOS = /^(dedo|pulga|meniq|gordo|quint|indic)/;
const raices = t =>
  llano(t)
    .split(/[^a-z]+/)
    .filter(w => w.length > 4 && !ADJETIVOS.test(w) && !DEDOS.test(w))
    .map(w => w.slice(0, 5));
/** ¿el texto descubre la respuesta porque repite una palabra del nombre, o el nombre una del texto? */
const delata = (texto, nombre) =>
  raices(nombre).some(w => llano(texto).includes(w)) || raices(texto).some(w => llano(nombre).includes(w));
const dedosDe = t =>
  llano(t)
    .split(/[^a-z]+/)
    .filter(w => DEDOS.test(w))
    .map(w => w.slice(0, 4));
// el nombre ya lo dice, aunque con otra palabra
const SABIDO = new Set(
  lista('pectineo/o hiogloso/o hiogloso/i geniogloso/i palatofaringeo/o cricotiroideo/o oblicuo-sup-cabeza/i'),
);
const sinPunto = t => t.replace(/\.$/, '');
/** texto de un origen o una inserción que se puede poner de respuesta, o null */
function sitio(m, k) {
  const t = sinPunto(m[k]);
  return t.length > 92 || /: |; el|El semiespinoso|\bes[oa]s\b|\((superior|vientre|frontal)/.test(t) ? null : t;
}

// ───────────────────────── movimientos
const RANGO = ['ag', 'si', 'an'];
/** papel de un músculo, o de una de sus partes, en un movimiento: el mejor de los que tenga */
const papel = (v, id, parte) =>
  RANGO.find(k =>
    v[k].some(x => {
      const [i, p] = x.replace(/[~*]$/, '').split('.');
      return i === id && (!p || !parte || p === parte);
    }),
  );
/** ¿lo hace el músculo entero, y no solo una parte? */
const entero = (v, id, k) => v[k].some(x => x.replace(/[~*]$/, '') === id);
const V = Object.fromEntries(MOVIMIENTOS.map(v => [v.id, v]));
// respuestas falsas sin discusión: movimientos en los que esos músculos (o los de esa región) no participan
const AJENOS = {
  1: 'cuello-flexion cuello-extension cuello-rotacion',
  4: 'mandibula-apertura escapula-elevacion tronco-flexion',
  5: 'escapula-elevacion tronco-extension tronco-rotacion',
  7: 'cadera-extension hombro-extension',
  9: 'cadera-flexion cadera-extension cuello-flexion',
  11: 'codo-flexion hombro-rotexterna hombro-rotinterna',
  12: 'pronacion supinacion',
  13: 'dedos-extension supinacion codo-extension',
  14: 'dedos-flexion muneca-flexion muneca-extension',
  15: 'muneca-flexion muneca-extension pronacion supinacion',
  16: 'cadera-flexion rodilla-extension rodilla-flexion',
  17: 'cadera-flexion cadera-extension tobillo-dorsiflexion',
  18: 'rodilla-extension tobillo-plantar cadera-extension',
  19: 'tobillo-plantar tobillo-dorsiflexion',
  20: 'dedospie-flexion tobillo-plantar rodilla-extension',
  21: 'tobillo-dorsiflexion dedospie-flexion',
  22: 'pie-eversion dedospie-extension',
  23: 'tobillo-plantar tobillo-dorsiflexion',
  deltoides: 'escapula-elevacion escapula-depresion codo-extension',
  supraespinoso: 'hombro-extension escapula-elevacion escapula-rotsup',
  infraespinoso: 'escapula-retraccion escapula-elevacion',
  'redondo-menor': 'escapula-retraccion escapula-elevacion',
  subescapular: 'escapula-protraccion escapula-retraccion hombro-horizontal-abd',
  subclavio: 'hombro-flexion hombro-abduccion hombro-rotexterna',
  braquial: 'hombro-flexion supinacion pronacion',
  coracobraquial: 'codo-flexion codo-extension supinacion',
  anconeo: 'supinacion muneca-extension hombro-extension',
  'tensor-fascia-lata': 'tobillo-plantar tobillo-dorsiflexion',
  'gluteo-mayor': 'rodilla-flexion tobillo-plantar',
  'gluteo-medio': 'rodilla-extension rodilla-flexion',
  'gluteo-menor': 'rodilla-extension rodilla-flexion',
  'obturador-externo': 'cadera-rotinterna cadera-abduccion rodilla-flexion',
  iliaco: 'cadera-rotinterna cadera-aduccion rodilla-extension',
  'psoas-mayor': 'cadera-rotinterna cadera-aduccion rodilla-extension',
  piriforme: 'cadera-flexion cadera-aduccion rodilla-flexion',
  'obturador-interno': 'cadera-flexion cadera-aduccion rodilla-flexion',
  'gemelo-superior': 'cadera-flexion cadera-aduccion rodilla-flexion',
  'gemelo-inferior': 'cadera-flexion cadera-aduccion rodilla-flexion',
  'cuadrado-femoral': 'cadera-flexion cadera-abduccion rodilla-flexion',
  pectineo: 'cadera-extension rodilla-extension rodilla-flexion',
  sartorio: 'rodilla-extension cadera-aduccion cadera-rotinterna',
  gastrocnemio: 'pie-eversion dedospie-extension',
  soleo: 'rodilla-flexion pie-eversion',
  popliteo: 'rodilla-extension tobillo-plantar tobillo-dorsiflexion',
  digastrico: 'cuello-extension cuello-rotacion cuello-inclinacion',
  milohioideo: 'cuello-extension cuello-rotacion cuello-inclinacion',
  genihioideo: 'cuello-extension cuello-rotacion cuello-inclinacion',
};
// y al revés: músculos que no mueven esa región
const NO_MUEVEN = {
  cuello: 'masetero digastrico romboides-mayor serrato-post-sup',
  mandibula: 'esternocleidomastoideo escaleno-medio buccinador',
  ojo: 'recto-superior recto-inferior recto-lateral recto-medial',
  tronco: 'trapecio serrato-anterior gluteo-medio',
  escapula: 'supraespinoso infraespinoso redondo-mayor deltoides',
  hombro: 'braquial pectoral-menor elevador-escapula anconeo',
  codo: 'coracobraquial deltoides pronador-cuadrado',
  antebrazo: 'braquial coracobraquial triceps',
  muneca: 'braquial biceps-braquial triceps supinador',
  dedos: 'braquiorradial pronador-redondo supinador',
  pulgar: 'braquiorradial pronador-redondo flexor-cubital-carpo',
  cadera: 'vasto-lateral vasto-medial soleo tibial-anterior',
  rodilla: 'gluteo-medio psoas-mayor soleo aductor-largo',
  tobillo: 'vasto-lateral semitendinoso aductor-largo popliteo',
  dedospie: 'soleo gastrocnemio tibial-anterior peroneo-largo',
};
// se oponen, pero no del todo: una parte suya, o según la postura, también lo hace; no se ponen de respuesta falsa
const DUDAS = {
  esternocleidomastoideo: 'cuello-extension',
  'gluteo-medio': 'cadera-rotexterna',
  'gluteo-menor': 'cadera-rotexterna',
  'aductor-mayor': 'cadera-flexion',
  'abductor-largo-pulgar': 'pulgar-oposicion',
};
const duda = (id, v) => (DUDAS[id] || '').split(' ').includes(v.id);
// «flexor» → flexión: el nombre del músculo ya contesta
const DICE = { flexor: 'Flex', extensor: 'Exten', abductor: 'Abduc|Separar', aductor: 'Aduc|Juntar', pronador: 'Pron' };
Object.assign(DICE, { supinador: 'Supin', oponente: 'Opos', elevador: 'Elev', radial: '.*radial', cubital: '.*cubital' });
const loDice = (m, v) => Object.keys(DICE).some(k => llano(m.n).includes(k) && RegExp('^(' + DICE[k] + ')').test(v.n));
const SIN_FUNCION = new Set(['tendon-aquiles', 'piramidal-abdomen', 'flexor-menique']);
const SIN_HACE = new Set(['deglucion', 'inspiracion', 'espiracion', 'ojo-arriba', 'ojo-abajo', 'ojo-lateral']), // pocos con los que confundirlos
  SIN_QUIEN = new Set(['deglucion', 'inspiracion', 'espiracion', 'ojo-lateral', 'dedos-nudillos']);
// músculos sin movimiento propio en el atlas: se pregunta por lo que hacen, con sus palabras; los de un mismo grupo hacen casi lo mismo
const GESTOS = [0, 2, 3];
const IGUALES = [
  'elevador-labio cigomatico-menor elevador-labio-ala',
  'elevador-angulo cigomatico-mayor',
  'cricoaritenoideo-lateral aritenoideos',
  'palatofaringeo estilofaringeo constrictores',
  'temporoparietal frontal',
].map(lista);
const POR_PARTES = ['deltoides', 'trapecio', 'pectoral-mayor'];

// ───────────────────────── frases
const PLURAL =
  /^(Intercostales|Elevadores|Lumbricales|Interóseos|Interespinosos|Intertransversos|Rotadores|Multífidos|Aritenoideos|Constrictores)/;
const bajo = t => t[0].toLowerCase() + t.slice(1);
/** «el sartorio», «los lumbricales de la mano» */
export const conArticulo = n => (PLURAL.test(n) ? 'los ' : 'el ') + bajo(n);
const verbo = (n, uno, varios) => (PLURAL.test(n) ? varios : uno);
const de = t => (t.startsWith('el ') ? 'del ' + t.slice(3) : 'de ' + t);

// ───────────────────────── preguntas
const mezclar = (L, azar) => {
  const R = [...L];
  for (let i = R.length; i-- > 1; ) {
    const j = Math.floor(azar() * (i + 1));
    [R[i], R[j]] = [R[j], R[i]];
  }
  return R;
};
/** la respuesta buena y tres que no chocan con ella ni entre sí, desordenadas; null si no hay bastantes */
function opciones(bien, malas, choca, azar) {
  const R = [bien];
  for (const x of malas) {
    if (R.length > 3) break;
    if (R.every(y => !choca(x, y))) R.push(x);
  }
  return R.length < 4 ? null : mezclar(R, azar).map(n => ({ n, ok: n === bien }));
}

/**
 * Una pregunta a partir de su receta { t: tipo, l: lámina, c: cosa o músculo, x: lo que haga falta además }.
 * Devuelve { r, t, pre, txt: enunciado, ops: respuestas [{ n, ok }] o null si se contesta tocando, bien, dato, ficha: lo que se
 * abre para saber más, y lo que necesita la escena: claves, musculo, mov, nervio, parte } o null si no sale nada bueno.
 */
export function crear(r, T, zona = 'todo', azar = Math.random) {
  const l = LAM.get(r.l);
  if (r.c.startsWith('a:')) return preguntaParte(r, l, T, azar);
  if (r.t === 'toca' || r.t === 'nombre') return preguntaCosa(r, l, T, zona, azar);
  const m = T.M[r.c.slice(2)];
  return !m ? null : { nervio: preguntaNervio, sujecion: preguntaSitio, funcion: preguntaFuncion }[r.t](r, m, T, azar);
}
function preguntaCosa(r, l, T, zona, azar) {
  const c = l && cosasDe(l, T).get(r.c);
  if (!c || (r.t === 'toca' && anonima(c.n))) return null;
  const q = {
    r,
    t: r.t,
    claves: c.claves,
    bien: c.n,
    musculo: c.m?.id,
    ficha: c.m ? { musculo: c.m.id } : { pieza: c.claves[0] >> 1 },
    dato: c.m ? c.m.a : T.texto(c.claves[0] >> 1) || '',
  };
  if (r.t === 'toca') return { ...q, pre: 'Toca en el cuerpo:', txt: c.n, ops: null };
  // respuestas falsas: de lo más parecido y cercano a lo menos
  const primera = n => n.split(' ')[0],
    centro = o => T.P[o.claves[0] >> 1].bs,
    [x, y, z] = centro(c),
    lejos = o => {
      const p = centro(o);
      return Math.min(4, Math.hypot(Math.abs(p[0]) - Math.abs(x), p[1] - y, p[2] - z) / 12);
    },
    parecido = o =>
      (o.sys === c.sys ? 0 : 2) + (primera(o.n) === primera(c.n) ? 0 : 1) + (o.l === c.l ? 0 : 1) + lejos(o) + azar() * 1.4,
    vistos = new Set([c.id]),
    otras = [],
    vecinas = ZONAS.filter(z => z.l && lista(z.l).includes(l.id)).flatMap(z => laminasDe(z.id));
  for (const L of [[l], laminasDe(zona), l.s.laminas, vecinas])
    for (const o of L)
      for (const x of cosasDe(o, T).values())
        if (x.tema === c.tema && !vistos.has(x.id)) {
          vistos.add(x.id);
          otras.push([parecido(x), x.n]);
        }
  const ops = opciones(
    c.n,
    otras.sort((a, b) => a[0] - b[0]).map(x => x[1]),
    (a, b) => chocanNombres(a, b) || contiguas(a, b),
    azar,
  );
  return ops && { ...q, pre: '', txt: queEs(c, ops), ops };
}
/** partes de los huesos que se buscan tocando: puntos, no superficies ni bordes */
const EXTENSA =
  /^(Fosa|Cresta|Líneas?|Borde|Cara|Cuerpo|Ala|Rama|Surco|Canal|Porción|Masa|Arco|Base|Lámina|Eminencia|Agujeros|Extremidad|Espina de la|Ángulo superior|Pedículo|Epífisis|Escotadura (inferior|mastoidea))/;
export const parteLarga = n => EXTENSA.test(n);
/** partes que están dentro de otra, o pegadas a ella: no son respuesta falsa una de la otra */
const DENTRO = [
  [/^Diente del axis/, /del diente/],
  [/^Masa lateral/, /^Cara articular superior del atlas|^Tubérculo del ligamento transverso/],
  [/^Arco posterior del atlas/, /^Tubérculo posterior del atlas|^Surco de la arteria vertebral/],
  [/^Canal de la arteria vertebral/, /^Surco de la arteria vertebral/],
  [/^Cuerpo vertebral/, /^Epífisis anular/],
  [/^Lámina del arco/, /^Porción interarticular/],
  [/^(Pedículo|Agujero intervertebral)/, /^Escotadura (inferior|superior) de la vértebra/],
  [/^Base del sacro/, /^Promontorio|^Ala del sacro|^Apófisis articular superior del sacro/],
  [/^Porción lateral del sacro/, /^Ala del sacro|^Cara auricular/],
  [/^Cara pélvica/, /^Líneas transversas|^Agujeros sacros|^Ala del sacro|^Porción lateral|^Promontorio/],
  [/^Base del cóccix/, /^Asta del cóccix/],
  [/^Cresta ilíaca/, /^Espina ilíaca anterosuperior/],
  [/^Acetábulo/, /^(Fosa|Escotadura|Borde) acetabular|^Cara semilunar/],
  [/^Agujero obturador/, /^(Surco|Tubérculo) obturador|^Cresta obturadora/],
  [/^Agujero magno/, /^Surco del seno marginal/],
  [/^Protuberancia mentoniana/, /^Gnation|^Sínfisis de la mandíbula|^Tubérculo mentoniano/],
  [/^Gancho de la apófisis pterigoides/, /^Surco del gancho/],
  [/^Apófisis transversa/, /de la apófisis transversa$|^Surco del nervio espinal|^Agujero transverso/],
  [/^Apófisis articular superior/, /^Cara articular superior de la vértebra/],
  [/^Acromion/, /^Ángulo acromial|^Carilla articular para la clavícula/],
  [/^Rama de la mandíbula/, /^Ángulo de la mandíbula|^Apófisis (condilar|coronoides de la mandíbula)/],
  [/^Apófisis mastoides/, /^Escotadura mastoidea/],
  [/^Cuerpo del húmero/, /^Surco del nervio radial|^Tuberosidad deltoidea/],
  [/^Epicóndilo medial$/, /^Surco del nervio cubital/],
  [/^Cuerpo del radio/, /^Borde (interóseo|anterior) del radio/],
  [/^Cuerpo del cúbito/, /^Borde interóseo del cúbito/],
  [/^Apófisis coronoides del cúbito/, /^Escotadura (radial|troclear)|^Tuberosidad del cúbito|^Tubérculo sublime/],
  [/^Olécranon/, /^Escotadura troclear/],
  [/^Cabeza del (radio|cúbito|peroné)/, /de la cabeza del (radio|cúbito|peroné)$/],
  [/^Cabeza del fémur/, /^Fóvea/],
  [/^Cuerpo del fémur/, /^Línea (áspera|pectínea)|^Cara poplítea|^Tuberosidad glútea/],
  [/^Trocánter mayor/, /^Fosa trocantérica/],
  [/^Tuberosidad glútea/, /^Tercer trocánter/],
  [/^(Cóndilo|Epicóndilo) medial del fémur/, /^Epicóndilo medial del fémur|^Tubérculo aductor/],
  [/^Cóndilo lateral del fémur/, /^Epicóndilo lateral del fémur|^Surco del músculo poplíteo/],
  [/^Cóndilo lateral de la tibia/, /^Tubérculo de la cintilla|del cóndilo lateral$|^Carilla articular para el peroné/],
  [/^Cóndilo medial de la tibia/, /^Cara articular del cóndilo medial/],
  [/^Maléolo medial/, /^Carilla articular del maléolo medial|^Surco maleolar/],
  [/^Maléolo lateral/, /del maléolo lateral$|^Surco maleolar del peroné/],
  [/^Cara posterior de la tibia/, /^Línea del sóleo/],
  [/^Cuerpo del peroné/, /^Cara posterior del peroné/],
];
// nombres de una zona entera, que no dicen qué se ha tocado dentro de ella
const GENERICA =
  /^(Paleta humeral|Meseta tibial|Caras articulares superiores|Área intercondilar$|Arco vertebral|Isquion|Pubis$|Cuerpo del (ilion|isquion|pubis))/;
export const generica = n => GENERICA.test(n);
/** ¿está esa parte dentro de la otra? Entonces, tocarla también vale */
export const dentroDe = (todo, parte) => DENTRO.some(([a, b]) => a.test(todo) && b.test(parte));
function preguntaParte(r, l, T, azar) {
  // a:nombre de la parte
  const n = r.c.slice(2),
    corto = x => x.replace(/ \(.*\)$/, ''),
    todas = (l?.partes || []).map(x => [x].flat()[0]);
  if (!todas.includes(n) || (r.t === 'toca' && parteLarga(n))) return null;
  const q = {
    r,
    t: r.t,
    parte: n,
    claves: [],
    bien: corto(n),
    dato: '',
  };
  if (r.t === 'toca') return { ...q, pre: 'Toca en el hueso:', txt: corto(n), ops: null };
  const ops = opciones(
    corto(n),
    mezclar(todas.map(corto), azar),
    (a, b) => a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ') || dentroDe(a, b) || dentroDe(b, a),
    azar,
  );
  return ops && { ...q, pre: '', txt: '¿Qué parte del hueso es esta?', ops };
}
function preguntaNervio(r, m, T, azar) {
  const x = nervioDe(m.id);
  if (!x) return null;
  const q = { r, t: 'nervio', musculo: m.id, claves: [], nervio: m.nv, dato: m.v + '.', ficha: { musculo: m.id } };
  if (r.x === 'inerva') {
    // al revés: se da el nervio y se busca el músculo
    if (x.tres || !m.nv.length || !x.z.length) return null;
    const otros = NERVIOS.filter(o => o.z.some(z => x.z.includes(z)) && !o.tres && !seExcluyen(x, o)).flatMap(o => o.m);
    const ops = opciones(
      m.n,
      mezclar(otros, azar).map(id => T.M[id].n),
      (a, b) => a === b,
      azar,
    );
    const suyos = NERVIOS.filter(o => o.n === x.n).flatMap(o => o.m.map(id => T.M[id].n));
    return (
      ops && {
        ...q,
        inversa: true,
        pre: '',
        txt: /^Nervios|^Ramos/.test(x.n)
          ? `¿Cuál de estos músculos mueven los ${bajo(x.n)}?`
          : `¿Cuál de estos músculos mueve el ${bajo(x.n)}?`,
        ops: ops.map(o => ({ ...o, musculo: T.musculos.find(z => z.n === o.n).id })),
        bien: m.n,
        dato:
          suyos.length > 1
            ? `También mueve: ${suyos
                .filter(n => n !== m.n)
                .slice(0, 6)
                .map(bajo)
                .join(', ')}.`
            : m.v + '.',
      }
    );
  }
  const otros = NERVIOS.filter(o => o.z.some(z => x.otros.includes(z)) && !o.tres && !seExcluyen(x, o)).map(o => o.n),
    malas = x.tres || [x.tienta, ...mezclar(otros, azar)].filter(Boolean),
    ops = opciones(x.n, malas, (a, b) => a === b, azar);
  return ops && { ...q, pre: '', txt: `¿Qué nervio mueve ${conArticulo(m.n)}?`, ops, bien: x.n };
}
function preguntaSitio(r, m, T, azar) {
  const k = r.x,
    bien = sitio(m, k);
  if (!bien || delata(bien, m.n) || SABIDO.has(m.id + '/' + k)) return null;
  const cerca = T.musculos.filter(o => o !== m && zonaMusculo(o.r) === zonaMusculo(m.r)),
    dedos = dedosDe(bien).filter(w => dedosDe(m.n).includes(w)),
    propias = dedos.filter(w => w !== 'dedo'), // «dedo gordo» se busca por «gordo»
    pistas = propias.length ? propias : dedos,
    pista = t => pistas.some(w => dedosDe(t).includes(w)),
    malas = [
      ...mezclar(
        cerca.filter(o => o.r === m.r),
        azar,
      ),
      ...mezclar(
        cerca.filter(o => o.r !== m.r),
        azar,
      ),
    ]
      .map(o => sitio(o, k))
      .filter(t => t && !delata(t, m.n))
      .sort((a, b) => pista(b) - pista(a)),
    ops = opciones(bien, malas, seParecen, azar);
  return (
    ops &&
    (!pistas.length || ops.some(o => !o.ok && pista(o.n))) && {
      r,
      t: 'sujecion',
      musculo: m.id,
      claves: [],
      extremo: k,
      pre: '',
      txt:
        k === 'o'
          ? `¿Dónde ${verbo(m.n, 'nace', 'nacen')} ${conArticulo(m.n)}?`
          : `¿Dónde se ${verbo(m.n, 'inserta', 'insertan')} ${conArticulo(m.n)}?`,
      ops,
      bien,
      dato: k === 'o' ? 'Se inserta en: ' + bajo(m.i) : 'Nace en: ' + bajo(m.o),
      ficha: { musculo: m.id },
    }
  );
}
// regiones cuyos orígenes e inserciones se pueden confundir entre sí
const VECINAS = [[0, 1], [2], [3, 4], [5, 6, 7], [8], [9, 10], [11, 12], [13, 14, 15], [16, 17, 18, 19], [20, 21, 22, 23]];
const zonaMusculo = r => VECINAS.findIndex(x => x.includes(r));
function preguntaFuncion(r, m, T, azar) {
  const q = { r, t: 'funcion', musculo: m.id, claves: [], dato: m.a, ficha: { musculo: m.id } },
    [modo, idMov, parte] = (r.x || '').split('/');
  if (modo === 'gesto') {
    const iguales = IGUALES.find(g => g.includes(m.id)) || [];
    if (delata(m.a, m.n) || PLURAL.test(m.n)) return null; // en plural, el verbo descubriría la respuesta
    const ops = opciones(
      sinPunto(m.a),
      mezclar(
        T.musculos.filter(o => o !== m && o.r === m.r && !iguales.includes(o.id) && !PLURAL.test(o.n) && !delata(o.a, m.n)),
        azar,
      ).map(o => sinPunto(o.a)),
      (a, b) => a === b || IGUALES.some(g => [a, b].every(t => g.some(id => sinPunto(T.M[id].a) === t))),
      azar,
    );
    return (
      ops && {
        ...q,
        pre: '',
        txt: `¿Qué ${verbo(m.n, 'hace', 'hacen')} ${conArticulo(m.n)}?`,
        ops,
        bien: sinPunto(m.a),
        dato: `Nace en: ${bajo(m.o)} Se inserta en: ${bajo(m.i)}`,
      }
    );
  }
  const v = V[idMov];
  if (!v) return null;
  if (modo === 'quien') {
    // al revés: se ve el movimiento y se busca el músculo
    if (papel(v, m.id) !== 'ag' || loDice(m, v)) return null;
    const contra = v.an.map(x => x.split(/[.~*]/)[0]).filter(id => papel(v, id) === 'an' && !duda(id, v)),
      lejos = lista(NO_MUEVEN[v.r] || '').filter(id => !papel(v, id)),
      ops = opciones(
        m.n,
        [...mezclar(contra, azar).slice(0, 2), ...mezclar(lejos, azar), ...contra].map(id => T.M[id].n),
        (a, b) => a === b,
        azar,
      ),
      motores = [...new Set(v.ag.map(x => T.M[x.split(/[.~*]/)[0]].n))].filter(n => n !== m.n);
    return (
      ops && {
        ...q,
        inversa: true,
        mov: v.id,
        pre: '¿Qué músculo es motor principal de este movimiento?',
        txt: v.n,
        ops: ops.map(o => ({ ...o, musculo: T.musculos.find(z => z.n === o.n).id })),
        bien: m.n,
        dato: motores.length
          ? `Otros motores principales: ${motores.slice(0, 5).map(bajo).join(', ')}.`
          : 'Es el motor principal.',
      }
    );
  }
  const k = papel(v, m.id, parte),
    P = parte && m.p.find(x => x[0] === parte);
  if (!['ag', 'si'].includes(k) || loDice(m, v)) return null;
  const contra = MOVIMIENTOS.filter(o => o.r !== 'gestos' && papel(o, m.id, parte) === 'an' && !duda(m.id, o)),
    lejos = lista(AJENOS[m.id] || AJENOS[m.r] || '')
      .map(id => V[id])
      .filter(o => !papel(o, m.id));
  const ops = opciones(
      v.n,
      [...mezclar(contra, azar).slice(0, 2), ...mezclar(lejos, azar), ...contra].map(o => o.n),
      (a, b) => a === b,
      azar,
    ),
    quien = P ? `la ${bajo(P[1])} ${de(conArticulo(m.n))}` : conArticulo(m.n),
    plural = !P && PLURAL.test(m.n);
  return (
    ops && {
      ...q,
      mov: v.id,
      porcion: parte || undefined,
      pre: '',
      txt:
        k === 'ag'
          ? `¿Qué movimiento ${plural ? 'hacen' : 'hace'} ${quien}?`
          : `¿A qué movimiento ${plural ? 'ayudan' : 'ayuda'} ${quien}?`,
      ops,
      bien: v.n,
    }
  );
}
/** preguntas sueltas que admite un músculo de cada tipo (el campo x de su receta) */
export function variantes(t, m, T) {
  if (t === 'nervio') return nervioDe(m.id) ? ['', ...(m.nv.length ? ['inerva'] : [])] : [];
  if (t === 'sujecion') return ['o', 'i'];
  const R = [];
  if (SIN_FUNCION.has(m.id)) return R;
  if (GESTOS.includes(m.r)) R.push('gesto');
  for (const { v, papel: k } of T.movs[m.id] || []) {
    if (v.r === 'gestos' || k === 'an') continue;
    if (POR_PARTES.includes(m.id) && k === 'ag')
      for (const [parte] of m.p) if (v.ag.includes(m.id + '.' + parte)) R.push(`parte/${v.id}/${parte}`);
    if (!entero(v, m.id, k)) continue;
    const motor = T.movs[m.id].some(o => o.papel === 'ag' && o.v.r !== 'gestos' && !SIN_HACE.has(o.v.id));
    if (!SIN_HACE.has(v.id) && (k === 'ag' || !motor)) R.push('hace/' + v.id); // si es motor de algo, no se pregunta a qué ayuda
    if (k === 'ag' && !SIN_QUIEN.has(v.id)) R.push('quien/' + v.id);
  }
  return R;
}

// ───────────────────────── una ronda
const FINOS = /^(nervios|arterias|venas)$/;
export class Examen {
  /** op: { zona, temas, tipos, total, recetas: las preguntas, si ya están elegidas } */
  constructor(T, op) {
    Object.assign(this, { T, zona: 'todo', temas: [], tipos: [], total: 10, recetas: null, azar: Math.random }, op);
    this.n = 0; // preguntas nuevas que han salido
    this.paso = 0; // preguntas que han salido, contando los repasos
    this.hechas = []; // { r, bien } de cada pregunta nueva
    this.cola = []; // las falladas que tienen que volver: { r, cuando }
    this.uso = {};
    this.vistas = new Set();
    this.ultimos = [];
    if (this.recetas) this.total = this.recetas.length;
  }
  get aciertos() {
    return this.hechas.filter(x => x.bien).length;
  }
  get falladas() {
    return this.hechas.filter(x => !x.bien);
  }
  #cuenta(k, n = 1) {
    this.uso[k] = (this.uso[k] || 0) + n;
  }
  #gasto(k) {
    return this.uso[k] || 0;
  }
  /** la siguiente pregunta, o null si se ha acabado. ver(l, lo que se busca) dice qué se ve de una lámina: Map id → superficie */
  async siguiente(ver) {
    const { cola } = this,
      toca = cola.findIndex(x => x.cuando <= this.paso || this.n >= this.total);
    let q = null;
    if (toca >= 0) {
      const [x] = cola.splice(toca, 1);
      q = crear(x.r, this.T, this.zona, this.azar);
      if (q) q.repaso = true;
    }
    if (!q && this.n < this.total) {
      q = this.recetas ? crear(this.recetas[this.n], this.T, this.zona, this.azar) : await this.#nueva(ver);
      if (q || this.recetas) this.n++;
      if (!q && this.recetas && this.n < this.total) return this.siguiente(ver);
    }
    if (!q) {
      if (!cola.length) return null;
      this.total = this.n; // no queda nada nuevo que preguntar: se acaba con lo pendiente
      return this.siguiente(ver);
    }
    this.paso++;
    return (this.q = q);
  }
  async #nueva(ver) {
    const { T, zona, azar } = this,
      tipos = TIPOS.filter(t => this.tipos.includes(t.id) && (!t.tema || this.temas.includes(t.tema)))
        .map(t => ({ t, orden: (this.#gasto('t:' + t.id) + azar() * 0.9) / t.peso }))
        .sort((a, b) => a.orden - b.orden)
        .map(x => x.t.id);
    for (const t of tipos) {
      const q = t === 'toca' || t === 'nombre' ? await this.#visual(t, ver) : this.#deMusculo(t, musculosDe(zona, T));
      if (!q) continue;
      this.#cuenta('t:' + t);
      this.vistas.add(q.r.t + q.r.c + (q.r.x || ''));
      this.ultimos.unshift(q.r.c);
      this.ultimos.length = Math.min(this.ultimos.length, 4);
      return q;
    }
    return null;
  }
  /** ni repetida en esta ronda ni sobre lo que se acaba de preguntar */
  #sirve(r) {
    return !this.vistas.has(r.t + r.c + (r.x || '')) && !this.ultimos.includes(r.c);
  }
  #deMusculo(t, MM) {
    const { T, azar, zona } = this;
    // primero los músculos menos preguntados y las preguntas y respuestas que aún no han salido
    const L = mezclar(MM, azar).sort((a, b) => this.#gasto('c:' + a.id) - this.#gasto('c:' + b.id));
    let peor = null;
    for (const m of L)
      for (const x of mezclar(variantes(t, m, T), azar)) {
        const r = { t, c: 'm:' + m.id, x };
        if (!this.#sirve(r)) continue;
        const q = crear(r, T, zona, azar);
        if (!q) continue;
        if (this.#gasto('b:' + q.bien) || this.#gasto('q:' + q.txt)) {
          peor ||= q;
          continue;
        }
        return this.#queda(q, m.id);
      }
    return peor && this.#queda(peor, peor.musculo);
  }
  #queda(q, id) {
    this.#cuenta('c:' + id);
    this.#cuenta('b:' + q.bien);
    this.#cuenta('q:' + q.txt); // el mismo nervio o el mismo movimiento, una sola vez
    return q;
  }
  async #visual(t, ver) {
    const { T, zona, azar } = this,
      pares = [];
    for (const l of laminasDe(zona)) {
      const S = new Set([...cosasDe(l, T).values()].filter(c => enZona(zona, c.claves, T)).map(c => c.tema));
      for (const tema of S) if (this.temas.includes(tema)) pares.push({ l, tema });
      if (l.partes && this.temas.includes('huesos')) pares.push({ l, tema: 'huesos', partes: true });
    }
    for (const p of pares)
      p.orden = this.#gasto('m:' + p.tema) + this.#gasto('l:' + p.l.id) * 1.5 + (p.partes ? 0.25 : 0) + azar() * 1.6;
    pares.sort((a, b) => a.orden - b.orden);
    for (const { l, tema, partes } of pares.slice(0, 14)) {
      const visto = await ver(l, { partes, zona }),
        L = partes
          ? [...visto.partes].map(n => ({ id: 'a:' + n, peso: 1 }))
          : [...visto.cosas]
              .filter(([id, s]) => {
                const c = cosasDe(l, T).get(id);
                if (c?.tema !== tema) return false;
                const fino = FINOS.test(T.P[c.claves[0] >> 1].sys);
                return s > (t === 'toca' ? (fino ? 150 : 200) : fino ? 60 : 220);
              })
              .sort((a, b) => b[1] - a[1])
              .slice(0, 24)
              .map(([id]) => ({ id }));
      for (const { id } of mezclar(L, azar)) {
        const r = { t, l: l.id, c: id };
        if (!this.#sirve(r)) continue;
        const q = crear(r, T, zona, azar);
        if (!q) continue;
        // para reconocer algo tiene que verse una buena parte; en lo demás se dibuja su contorno, así que basta con menos
        if (t === 'nombre' && !partes && visto.asoma?.(id) < (FINOS.test(T.P[q.claves[0] >> 1].sys) ? 0.45 : 0.2)) continue;
        this.#cuenta('m:' + tema);
        this.#cuenta('l:' + l.id);
        this.#cuenta('c:' + id.slice(2));
        return q;
      }
    }
    return null;
  }
  /** apunta una respuesta; lo fallado vuelve a salir una vez, tres preguntas después */
  responder(bien) {
    const { q } = this;
    if (q.repaso) return;
    this.hechas.push({ r: q.r, bien, n: q.bien, txt: q.txt, ficha: q.ficha });
    if (!bien) this.cola.push({ r: q.r, cuando: this.paso + 2 });
  }
}
