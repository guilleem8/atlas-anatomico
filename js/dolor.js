// Mapa de dolor referido: a qué zonas del cuerpo suele mandar el dolor cada punto gatillo.
// Los patrones son los clásicos de Travell y Simons, resumidos con textos y dibujos propios sobre este modelo.
//
// Para añadir un punto a un músculo, copia una línea de PUNTOS y cambia sus datos:
//   n          dónde está el punto, tal como se lee en la ficha
//   p          su sitio en el cuerpo: [x, y, z]
//   principal  zonas en las que duele sobre todo (se pintan lisas)
//   posible    zonas a las que a veces llega (se pintan punteadas)
// Cada zona se nombra con su clave de ZONAS, y cada músculo, con su «id» de datos/contenido.json.
//
// Para añadir una zona, copia una línea de ZONAS:
//   n  su nombre
//   r  la región en la que sale en las listas, una de REGIONES
//   s  otras palabras con las que alguien la buscaría (se puede dejar sin poner)
//   t  su forma: uno o varios trazos gruesos sobre la piel, cada uno [radio, x, y, z, x, y, z…]
//
// Todo va en centímetros y se da solo para el lado derecho; el izquierdo sale como en un espejo. Con el cuerpo de pie
// y los brazos colgando: x es 0 en el centro y negativa hacia el lado derecho, y es la altura desde el suelo,
// y z crece hacia delante.
export const REGIONES = [
  ['cabeza', 'Cabeza y cara'],
  ['cuello', 'Cuello'],
  ['hombro', 'Hombro'],
  ['brazo', 'Brazo y codo'],
  ['mano', 'Antebrazo y mano'],
  ['torax', 'Pecho'],
  ['espalda', 'Espalda'],
  ['abdomen', 'Abdomen'],
  ['cadera', 'Pelvis y cadera'],
  ['muslo', 'Muslo y rodilla'],
  ['pierna', 'Pierna y tobillo'],
  ['pie', 'Pie'],
];

// prettier-ignore
export const ZONAS = {
  // cabeza y cara
  coronilla: { n: 'Coronilla', r: 'cabeza', s: 'vértex dolor de cabeza cefalea', t: [[2.7, -1.8, 170.7, -2.6]] },
  frente: { n: 'Frente', r: 'cabeza', s: 'dolor de cabeza cefalea', t: [[1.9, -1.6, 165.4, 8.6, -4.6, 164.8, 7.2]] },
  'frente-ambos': { n: 'Frente, los dos lados', r: 'cabeza', s: 'dolor de cabeza cefalea', t: [[1.9, -4.8, 164.9, 7, -2.4, 164.9, 8.6, 0, 164.9, 8.9, 2.4, 164.9, 8.6, 4.8, 164.9, 7]] },
  'frente-centro': { n: 'Centro de la frente', r: 'cabeza', s: 'dolor de cabeza cefalea', t: [[1.1, -.4, 162.8, 9.3, -.4, 166.2, 8.3]] },
  ceja: { n: 'Encima del ojo', r: 'cabeza', s: 'ceja dolor de cabeza cefalea', t: [[.85, -1.3, 161.7, 9.4, -3.1, 161.6, 9.1, -4.9, 161.5, 7.8]] },
  ojo: { n: 'Detrás del ojo', r: 'cabeza', s: 'ocular dolor de cabeza cefalea', t: [[1.05, -1.9, 159.9, 7.9, -3.2, 160.7, 8.4, -4.6, 159.9, 7.4, -4.4, 158.8, 7.1, -3.1, 158.2, 7.9, -1.7, 158.8, 7.7]] },
  sien: { n: 'Sien', r: 'cabeza', s: 'temporal dolor de cabeza cefalea tensional migraña jaqueca', t: [[1.7, -6.2, 160.6, 5.2, -6.6, 163, 4.4]] },
  'sobre-oreja': { n: 'Lado de la cabeza, encima de la oreja', r: 'cabeza', s: 'temporal dolor de cabeza cefalea', t: [[1.6, -8, 163.6, -2.4, -7.4, 164.2, 2.2]] },
  occipucio: { n: 'Parte de atrás de la cabeza', r: 'cabeza', s: 'occipital dolor de cabeza cefalea', t: [[2.1, -2.8, 161.2, -10.6, -3.2, 158.9, -9.5]] },
  'tras-oreja': { n: 'Detrás de la oreja', r: 'cabeza', s: 'mastoides', t: [[1.15, -7.1, 158.8, -3.3, -6.2, 155.9, -2.8]] },
  oido: { n: 'Oído', r: 'cabeza', s: 'oreja otalgia', t: [[1.8, -6.9, 158, -.4]] },
  atm: { n: 'Articulación de la mandíbula', r: 'cabeza', s: 'ATM temporomandibular mandíbula', t: [[1.15, -6.9, 157.6, 2.3]] },
  pomulo: { n: 'Pómulo', r: 'cabeza', s: 'cara cigoma', t: [[1.15, -3.4, 157.2, 8, -5, 157, 7.4]] },
  mejilla: { n: 'Mejilla', r: 'cabeza', s: 'cara carrillo', t: [[1.7, -6, 154.9, 5.2]] },
  mandibula: { n: 'Mandíbula', r: 'cabeza', s: 'cara maxilar', t: [[1.1, -5.5, 152.4, 2.4, -5, 151.6, 4.5, -3.7, 150.7, 6.6]] },
  'angulo-mandibula': { n: 'Ángulo de la mandíbula', r: 'cabeza', s: 'cara maxilar', t: [[1.3, -5.4, 152.8, 1.4]] },
  barbilla: { n: 'Barbilla', r: 'cabeza', s: 'mentón cara', t: [[1.3, 0, 150.6, 8.9]] },
  'muelas-arriba': { n: 'Muelas de arriba', r: 'cabeza', s: 'dientes dental', t: [[.95, -3.5, 155.2, 8.2]] },
  'muelas-abajo': { n: 'Muelas de abajo', r: 'cabeza', s: 'dientes dental', t: [[.95, -3.7, 151.9, 7.3]] },
  'incisivos-arriba': { n: 'Incisivos de arriba', r: 'cabeza', s: 'dientes dental paletas', t: [[.6, -1, 154.5, 9.7, 1, 154.5, 9.7]] },
  'incisivos-abajo': { n: 'Incisivos de abajo', r: 'cabeza', s: 'dientes dental', t: [[.6, -1, 151.9, 9.2, 0, 151.9, 9.5, 1, 151.9, 9.2]] },
  nariz: { n: 'Lado de la nariz', r: 'cabeza', s: 'cara', t: [[.8, -1.2, 158.8, 8.2, -1.6, 156.4, 8.9]] },
  labio: { n: 'Labio superior', r: 'cabeza', s: 'boca cara', t: [[.6, -1.7, 154.5, 9.3, -.4, 154.7, 9.8]] },
  // cuello
  garganta: { n: 'Garganta', r: 'cuello', s: 'faringe tragar', t: [[1.6, -1.2, 148, 4.7, -1.4, 145.5, 4]] },
  'lado-cuello': { n: 'Lado del cuello', r: 'cuello', s: 'cervical', t: [[1.6, -5.8, 154.2, -2.4, -5.1, 152.2, -2.8, -5, 150.2, -3.2, -5.7, 148.4, -3.7, -6.6, 147.5, -4]] },
  nuca: { n: 'Nuca', r: 'cuello', s: 'cervical cervicales cervicalgia', t: [[1.6, -2.1, 154, -6.5, -2.1, 150.7, -6, -2.1, 148.5, -6.7]] },
  'base-craneo': { n: 'Justo debajo del cráneo', r: 'cuello', s: 'cervical suboccipital nuca', t: [[1.5, -2.7, 156, -7.3]] },
  'angulo-cuello': { n: 'Unión del cuello con el hombro', r: 'cuello', s: 'cervical tortícolis', t: [[1.8, -5.6, 148, -5, -8, 146, -7.4]] },
  // hombro
  'hombro-arriba': { n: 'Parte alta del hombro (acromion)', r: 'hombro', s: 'acromioclavicular', t: [[2.3, -17, 142.7, -4.5]] },
  'hombro-delante': { n: 'Cara anterior del hombro', r: 'hombro', t: [[2.7, -18.8, 139, 1.2, -20.2, 133.5, 2]] },
  'hombro-lado': { n: 'Cara lateral del hombro', r: 'hombro', s: 'deltoides', t: [[2.9, -23, 138, -4, -24.1, 131.5, -4]] },
  'hombro-detras': { n: 'Cara posterior del hombro', r: 'hombro', t: [[2.7, -18.6, 138.2, -9.1, -20.5, 133.5, -10]] },
  'hombro-punto': { n: 'Un punto profundo detrás del hombro', r: 'hombro', t: [[1.5, -20, 134.5, -10.1]] },
  // brazo y codo
  'brazo-delante': { n: 'Cara anterior del brazo', r: 'brazo', s: 'bíceps', t: [[2.1, -20.6, 129, 1.1, -21.1, 121.1, 1.2, -21.5, 115.5, .5]] },
  'brazo-fuera': { n: 'Cara lateral del brazo', r: 'brazo', t: [[2, -23.9, 129, -4, -23.8, 125.5, -4.1, -25.3, 115, -4.3]] },
  'brazo-detras': { n: 'Cara posterior del brazo', r: 'brazo', s: 'tríceps', t: [[2.1, -20.6, 129, -9.7, -21.6, 115.5, -8.3]] },
  'brazo-dentro': { n: 'Cara medial del brazo', r: 'brazo', s: 'interna', t: [[1.8, -16.5, 124.9, -3.6, -16.7, 120.1, -3.6, -17.6, 114.5, -3.6]] },
  'codo-delante': { n: 'Pliegue del codo', r: 'brazo', s: 'fosa del codo', t: [[1.9, -22.3, 111.3, -.6]] },
  epicondilo: { n: 'Epicóndilo lateral del codo', r: 'brazo', s: 'codo de tenista epicondilitis lateral externo', t: [[1.8, -26.6, 111.2, -4]] },
  epitroclea: { n: 'Epicóndilo medial del codo', r: 'brazo', s: 'epitróclea codo de golfista epitrocleitis interno', t: [[1.7, -18.1, 111, -4]] },
  olecranon: { n: 'Punta del codo (olécranon)', r: 'brazo', t: [[1.6, -21.5, 110.8, -8.2]] },
  // antebrazo y mano
  'antebrazo-radial': { n: 'Antebrazo, lado del pulgar', r: 'mano', s: 'radio', t: [[1.6, -27.9, 107, -2, -28.3, 102.5, -1, -27.9, 94.5, .6, -28.5, 90, 1.6]] },
  'antebrazo-cubital': { n: 'Antebrazo, lado del meñique', r: 'mano', s: 'cúbito ulnar', t: [[1.6, -18.2, 107, -3.5, -19.1, 101.3, -2.2, -22.3, 90, .5]] },
  'antebrazo-delante': { n: 'Cara anterior del antebrazo', r: 'mano', t: [[1.7, -23.6, 106, 1, -24.6, 100.2, 2.2, -26.3, 91, 3.1]] },
  'antebrazo-detras': { n: 'Cara posterior del antebrazo', r: 'mano', t: [[1.7, -24.6, 106, -6.6, -25.4, 99.1, -5.1, -26.3, 91, -2]] },
  'muneca-palmar': { n: 'Muñeca, por la palma', r: 'mano', t: [[.95, -28.3, 86, 3.8, -26.3, 86, 3.9, -24.3, 86, 3.3]] },
  'muneca-palmar-radial': { n: 'Muñeca, por la palma, lado del pulgar', r: 'mano', t: [[1.15, -28.2, 86, 3.9]] },
  'muneca-palmar-cubital': { n: 'Muñeca, por la palma, lado del meñique', r: 'mano', t: [[1.15, -24.6, 85.8, 3.6]] },
  'muneca-dorsal': { n: 'Dorso de la muñeca', r: 'mano', t: [[.95, -28.3, 85.6, .3, -26.3, 85.6, -.3, -24.3, 85.6, 0]] },
  'muneca-dorsal-radial': { n: 'Dorso de la muñeca, lado del pulgar', r: 'mano', t: [[1.1, -28.2, 85.3, .3]] },
  'muneca-dorsal-cubital': { n: 'Dorso de la muñeca, lado del meñique', r: 'mano', t: [[1.1, -24.5, 85.6, 0]] },
  palma: { n: 'Palma de la mano', r: 'mano', t: [[1.9, -26.8, 82, 4.8, -26.9, 80, 4.6]] },
  tenar: { n: 'Base del pulgar, por la palma', r: 'mano', s: 'eminencia tenar', t: [[1.5, -29.8, 82.6, 5.9]] },
  'base-pulgar': { n: 'Base del pulgar, por el dorso', r: 'mano', s: 'tabaquera anatómica', t: [[1.2, -30.6, 83.2, 2.1]] },
  'primer-espacio': { n: 'Dorso de la mano, entre el pulgar y el índice', r: 'mano', s: 'comisura', t: [[1.4, -30, 81.2, 1.8]] },
  'dorso-mano': { n: 'Dorso de la mano', r: 'mano', s: 'nudillos', t: [[1.9, -27, 82, .8, -27, 79.5, 1.6]] },
  'borde-cubital': { n: 'Borde de la mano, lado del meñique', r: 'mano', s: 'canto', t: [[1.1, -22.7, 82.5, 3.6, -22.8, 79, 4.6]] },
  pulgar: { n: 'Pulgar', r: 'mano', s: 'dedo gordo de la mano', t: [[1.05, -31.9, 81.4, 6, -33.3, 77.4, 7.8], [1.05, -31.9, 81.4, 3.3, -32.9, 78.4, 5, -33.3, 77.4, 6]] },
  indice: { n: 'Índice', r: 'mano', s: 'segundo dedo de la mano', t: [[.95, -30.6, 77.2, 5, -31.4, 73.8, 6.6, -31.9, 71.6, 9.1], [.95, -30.6, 77.2, 2.6, -31.4, 73.8, 4.4, -31.9, 71.6, 6.8]] },
  medio: { n: 'Dedo medio', r: 'mano', s: 'corazón tercer dedo de la mano', t: [[.95, -28.3, 77, 5.3, -28.3, 76, 5.4, -28.4, 72.9, 7.2, -28.5, 70.9, 9.7], [.95, -28.3, 77, 2.4, -28.4, 75, 3.6, -28.5, 70.9, 7.1]] },
  anular: { n: 'Anular', r: 'mano', s: 'cuarto dedo de la mano', t: [[.95, -26.1, 77, 5.3, -25.9, 72.8, 7.8, -25.8, 71.8, 9.9], [.95, -26.1, 77, 2.9, -25.9, 73.9, 4.7, -25.8, 71.8, 6.6]] },
  menique: { n: 'Meñique', r: 'mano', s: 'quinto dedo de la mano', t: [[.9, -23.7, 77.6, 5.4, -23.2, 74.2, 7.2, -23.1, 73, 8.5], [.9, -23.7, 77.6, 3.2, -23.2, 74.2, 5.5, -23.1, 73, 6.7]] },
  'pulgar-palmar': { n: 'Pulgar, por la palma', r: 'mano', t: [[.95, -31.4, 82, 5.8, -33.3, 77.4, 7.8]] },
  'medio-palmar': { n: 'Dedo medio, por la palma', r: 'mano', t: [[.9, -28.3, 77, 5.3, -28.3, 76, 5.4, -28.4, 72.9, 7.2, -28.5, 70.9, 9.7]] },
  'anular-palmar': { n: 'Anular, por la palma', r: 'mano', t: [[.9, -26.1, 77, 5.3, -25.9, 72.8, 7.8, -25.8, 71.8, 9.9]] },
  'menique-palmar': { n: 'Meñique, por la palma', r: 'mano', t: [[.85, -23.7, 77.6, 5.4, -23.2, 74.2, 7.2, -23.1, 73, 8.5]] },
  'medio-dorsal': { n: 'Dedo medio, por el dorso', r: 'mano', t: [[.9, -28.3, 77.4, 2.2, -28.4, 75.2, 3.4, -28.5, 70.9, 7.1]] },
  'anular-dorsal': { n: 'Anular, por el dorso', r: 'mano', t: [[.9, -26.1, 77.4, 2.6, -25.9, 72.9, 5.4, -25.8, 71.8, 6.6]] },
  'menique-dorsal': { n: 'Meñique, por el dorso', r: 'mano', t: [[.85, -23.7, 78, 2.9, -23.1, 73, 6.7]] },
  // pecho
  infraclavicular: { n: 'Debajo de la clavícula', r: 'torax', t: [[1.4, -4.5, 139.8, 6.2, -9.1, 139.9, 4.7, -12.5, 140, 1.5]] },
  pecho: { n: 'Pecho', r: 'torax', s: 'tórax', t: [[3.6, -7.5, 133.5, 10.2, -9.5, 131, 10.9]] },
  'pecho-franjas': { n: 'Pecho, en franjas hacia el pezón', r: 'torax', s: 'tórax', t: [[1.15, -4.8, 139.5, 6.4, -5.1, 135.2, 9.6, -5.4, 131, 11.8], [1.15, -8.8, 139.5, 5.2, -9.2, 136.3, 8, -9.8, 131, 10.8]] },
  mama: { n: 'Zona de la mama', r: 'torax', s: 'seno pezón', t: [[3.6, -11, 128.6, 11.7]] },
  esternon: { n: 'Esternón', r: 'torax', s: 'centro del pecho', t: [[1.5, -.8, 137.5, 7.8, -.8, 135.2, 9.2, -.8, 130.5, 11.2, -.8, 129.3, 11.6, -.8, 127, 11.6]] },
  'esternon-alto': { n: 'Parte alta del esternón', r: 'torax', t: [[1.5, -.3, 139.5, 6.2, -.3, 134.5, 9.4]] },
  costado: { n: 'Costado del tórax', r: 'torax', s: 'costillas', t: [[2.7, -16, 127.5, .5, -16.2, 119.5, -.5]] },
  'reborde-costal': { n: 'Reborde de las costillas', r: 'torax', s: 'flato', t: [[1.6, -3, 119.8, 13.1, -5, 117.2, 13.1, -7, 114.6, 12.2, -11, 111.5, 8.9]] },
  // espalda
  'sobre-escapula': { n: 'Por encima de la escápula', r: 'espalda', s: 'omóplato paletilla trapecio', t: [[1.8, -8, 143.2, -10.5, -10.2, 142.8, -10.4, -13.5, 142.2, -9.1]] },
  'borde-escapula': { n: 'Borde medial de la escápula', r: 'espalda', s: 'omóplato paletilla', t: [[1.5, -6.3, 140, -12.3, -6.3, 135.4, -13.4, -6.3, 128.5, -13.3]] },
  interescapular: { n: 'Entre la escápula y la columna', r: 'espalda', s: 'omóplato paletilla entre los hombros dorsal', t: [[1.7, -3.2, 142.5, -10.9, -3.2, 139.1, -12.1, -3.2, 133.5, -12.9]] },
  escapula: { n: 'Sobre la escápula', r: 'espalda', s: 'omóplato paletilla', t: [[2.9, -11.5, 136.5, -12.1, -10.5, 131, -13]] },
  'escapula-alta': { n: 'Debajo de la parte alta de la escápula', r: 'espalda', s: 'omóplato paletilla', t: [[2.4, -9.3, 138.6, -12.2, -11.5, 137.8, -11.7]] },
  'angulo-escapula': { n: 'Ángulo inferior de la escápula', r: 'espalda', s: 'omóplato paletilla', t: [[2.6, -9.2, 125.5, -12.9]] },
  'banda-dorsal': { n: 'Franja horizontal a media espalda', r: 'espalda', s: 'dorsalgia', t: [[2.2, -9.5, 121.5, -12, -4.8, 121.5, -13, 0, 121.5, -11, 4.8, 121.5, -13, 9.5, 121.5, -12]] },
  'costillas-detras': { n: 'Últimas costillas, por detrás', r: 'espalda', s: 'riñones', t: [[2.4, -6.5, 115.8, -11.7, -9.5, 114.6, -10.1]] },
  lumbar: { n: 'Zona lumbar', r: 'espalda', s: 'lumbago lumbalgia riñones espalda baja', t: [[2.3, -3.6, 110.5, -10, -3.6, 103.9, -9.2, -3.6, 99.5, -9.8]] },
  'banda-lumbar': { n: 'Franja horizontal en la zona lumbar baja', r: 'espalda', s: 'lumbago lumbalgia riñones espalda baja', t: [[2.2, -9.5, 97, -10.3, -5.9, 97, -9.9, 9.5, 97, -10.3]] },
  // abdomen
  flanco: { n: 'Costado, por encima de la cadera', r: 'abdomen', s: 'ijada', t: [[2.6, -14.3, 107, -.5, -15.1, 103.5, -.5]] },
  epigastrio: { n: 'Boca del estómago', r: 'abdomen', s: 'epigastrio', t: [[2.7, 0, 118, 12.8]] },
  abdomen: { n: 'Abdomen', r: 'abdomen', s: 'barriga vientre tripa', t: [[3.6, -5.5, 107, 11.6, -5.5, 103, 11.1]] },
  'abdomen-bajo': { n: 'Parte baja del abdomen', r: 'abdomen', s: 'barriga vientre tripa fosa ilíaca', t: [[2.7, -7, 96, 10.1, -5, 92.8, 10.2]] },
  pubis: { n: 'Por encima del pubis', r: 'abdomen', s: 'hipogastrio', t: [[2.5, 0, 90, 10]] },
  ingle: { n: 'Ingle', r: 'abdomen', s: 'inguinal', t: [[1.8, -10.2, 90.6, 7.7, -4.8, 86.8, 8.2]] },
  // pelvis y cadera
  pelvis: { n: 'Dentro de la pelvis, profundo', r: 'cadera', t: [[2.8, 0, 88.6, 9.5]] },
  cresta: { n: 'Cresta ilíaca, por detrás', r: 'cadera', s: 'cadera', t: [[1.6, -4.5, 97.5, -9.9, -8.5, 100.3, -8.9, -11.5, 99.7, -8.3, -13.5, 99.3, -6.1]] },
  sacroiliaca: { n: 'Articulación sacroilíaca', r: 'cadera', t: [[1.9, -4.2, 95, -10.8, -3.6, 91.5, -13.2]] },
  sacro: { n: 'Sacro', r: 'cadera', t: [[2, 0, 94.5, -10.6, 0, 89, -11.7]] },
  coccix: { n: 'Cóccix', r: 'cadera', s: 'rabadilla coxis', t: [[1.7, 0, 86, -12.9]] },
  nalga: { n: 'Nalga', r: 'cadera', s: 'glúteo', t: [[3.7, -8.5, 89.8, -13.6, -9, 85, -13.9]] },
  'nalga-alta': { n: 'Parte alta de la nalga', r: 'cadera', s: 'glúteo', t: [[2.6, -7, 95.5, -11, -9, 95, -11.6, -11, 94.5, -11]] },
  'nalga-baja': { n: 'Parte baja de la nalga', r: 'cadera', s: 'glúteo', t: [[2.5, -6.5, 81.5, -14.1, -10, 81.5, -13.1]] },
  'pliegue-gluteo': { n: 'Pliegue de la nalga', r: 'cadera', s: 'glúteo isquion', t: [[1.6, -3.2, 77.6, -11, -5.6, 77.5, -11.8, -7.9, 77.4, -12, -10.3, 77.3, -11.5, -11.5, 77.2, -10.8]] },
  trocanter: { n: 'Lado de la cadera (trocánter mayor)', r: 'cadera', s: 'cadera trocanteritis', t: [[3, -16.9, 86, -2.4, -17.6, 82.5, -2.2]] },
  // muslo y rodilla
  'muslo-delante': { n: 'Cara anterior del muslo', r: 'muslo', s: 'cuádriceps', t: [[3, -9.8, 80, 7.3, -9, 55, 6]] },
  'muslo-delante-alto': { n: 'Cara anterior del muslo, parte alta', r: 'muslo', s: 'cuádriceps', t: [[3, -9.8, 80, 7.3, -9.6, 70, 6.6]] },
  'muslo-delante-bajo': { n: 'Cara anterior del muslo, parte baja', r: 'muslo', s: 'cuádriceps', t: [[2.8, -9, 63, 6.1, -8.8, 53.5, 5.8]] },
  'muslo-fuera': { n: 'Cara lateral del muslo', r: 'muslo', s: 'cintilla', t: [[2.8, -17.9, 78, -2.2, -17.2, 67.3, -2.1, -14.5, 53, -2]] },
  'muslo-fuera-alto': { n: 'Cara lateral del muslo, parte alta', r: 'muslo', t: [[2.8, -18, 78, -1.5, -17.3, 67, -1.5]] },
  'muslo-fuera-bajo': { n: 'Cara lateral del muslo, parte baja', r: 'muslo', s: 'cintilla', t: [[2.6, -16.7, 64, -2, -14.5, 53, -2]] },
  'muslo-detras': { n: 'Cara posterior del muslo', r: 'muslo', s: 'isquiotibiales ciática', t: [[3, -8.2, 73.5, -10.8, -8, 54.5, -8.4]] },
  'muslo-detras-alto': { n: 'Cara posterior del muslo, parte alta', r: 'muslo', s: 'isquiotibiales ciática', t: [[3, -8.2, 74, -11, -8.2, 64.5, -9.7]] },
  'muslo-dentro': { n: 'Cara medial del muslo', r: 'muslo', s: 'aductores interna', t: [[2.6, -.7, 73, 0, -1.8, 53, -2]] },
  'muslo-dentro-alto': { n: 'Cara medial del muslo, parte alta', r: 'muslo', s: 'aductores interna', t: [[2.1, -5.5, 81, 6.3, -5.2, 74, 5.5]] },
  'rodilla-delante': { n: 'Cara anterior de la rodilla (rótula)', r: 'muslo', t: [[2.9, -8.7, 44.8, 4.7]] },
  'rodilla-dentro': { n: 'Cara medial de la rodilla', r: 'muslo', s: 'interna', t: [[2.2, -2.2, 47, -1.6, -2.8, 43, -2]] },
  'rodilla-fuera': { n: 'Cara lateral de la rodilla', r: 'muslo', s: 'externa', t: [[2.3, -13.6, 46.5, -1.5, -13.5, 43, -1.8]] },
  corva: { n: 'Detrás de la rodilla (corva)', r: 'muslo', s: 'hueco poplíteo', t: [[2.4, -8.2, 47, -7.9, -8.4, 43.5, -9.3]] },
  // pierna y tobillo
  pantorrilla: { n: 'Pantorrilla', r: 'pierna', s: 'gemelo ciática', t: [[3, -8.5, 38, -11.1, -8.6, 32.1, -11.8, -8.8, 25, -10.9]] },
  'pantorrilla-alta': { n: 'Pantorrilla, parte alta', r: 'pierna', s: 'gemelo', t: [[2.8, -8.4, 39.5, -10.7, -8.6, 34.5, -11.6]] },
  'pierna-fuera': { n: 'Cara lateral de la pierna', r: 'pierna', s: 'peroné ciática', t: [[1.9, -14.3, 38, -4.5, -14.7, 28.5, -4.8, -11.5, 12, -5.3]] },
  espinilla: { n: 'Cara anterior de la pierna', r: 'pierna', s: 'tibia', t: [[1.7, -9.4, 36, 1.6, -8.7, 17.5, -1.3, -8.6, 14, -1.4]] },
  'pierna-dentro': { n: 'Cara medial de la pierna', r: 'pierna', s: 'tibia interna', t: [[1.8, -3.7, 36, -4.5, -3.2, 29.1, -4.6, -4.9, 18.8, -4.7, -5.2, 13, -4.8]] },
  aquiles: { n: 'Tendón de Aquiles', r: 'pierna', t: [[1.3, -7.9, 17, -9.3, -7.7, 11.2, -8.9, -7.6, 6.5, -9.8]] },
  'tobillo-delante': { n: 'Cara anterior del tobillo', r: 'pierna', t: [[1.9, -7.6, 9.8, -.2]] },
  'tobillo-delante-fuera': { n: 'Tobillo, por delante y por fuera', r: 'pierna', t: [[1.5, -10, 8.8, -1.3]] },
  'tobillo-dentro': { n: 'Lado medial del tobillo', r: 'pierna', s: 'maléolo interno', t: [[1.8, -4.4, 7, -5.3]] },
  'tobillo-fuera': { n: 'Lado lateral del tobillo', r: 'pierna', s: 'maléolo externo', t: [[1.9, -11.7, 7.2, -6.2]] },
  // pie
  talon: { n: 'Talón', r: 'pie', s: 'calcáneo', t: [[2.1, -7.3, 3, -10.8], [2.1, -7, .2, -7.6]] },
  'talon-planta': { n: 'Planta del talón', r: 'pie', s: 'calcáneo fascitis plantar', t: [[2, -7.2, .2, -7, -7.6, .5, -4.5]] },
  'talon-dentro': { n: 'Lado medial del talón', r: 'pie', s: 'calcáneo', t: [[1.6, -4.6, 3.6, -7.4]] },
  'pie-dorso': { n: 'Dorso del pie', r: 'pie', s: 'empeine', t: [[1.9, -9.2, 7.1, 2.5, -9.6, 4.6, 6]] },
  'pie-borde': { n: 'Borde lateral del pie', r: 'pie', t: [[1.1, -12.6, 2.6, -2, -13.9, 2.4, 1.2, -14.3, 2.2, 4.5]] },
  'pie-arco': { n: 'Arco medial del pie', r: 'pie', s: 'puente', t: [[1.3, -4.8, 2.4, -1, -5, 2.6, 4], [1.3, -6.4, 1.3, -.5, -6.8, .7, 4]] },
  'pie-planta': { n: 'Planta del pie', r: 'pie', s: 'fascitis plantar', t: [[2.2, -8.6, .7, -2, -9.6, .5, 4.5]] },
  antepie: { n: 'Almohadilla del pie, en el centro', r: 'pie', s: 'metatarso metatarsalgia', t: [[1.5, -9.4, .1, 7.3, -12.3, .1, 6.2]] },
  'primer-meta': { n: 'Base del dedo gordo, por la planta', r: 'pie', s: 'juanete metatarso', t: [[1.5, -7.3, .1, 7.6]] },
  'quinto-meta': { n: 'Base del quinto dedo, por la planta', r: 'pie', s: 'dedo pequeño metatarso', t: [[1.25, -13.6, .2, 5.4]] },
  'gordo-dorso': { n: 'Dedo gordo, por encima', r: 'pie', t: [[1.05, -7.7, 4.3, 7.3, -8.4, 2.8, 10.7, -8.9, 2.4, 13]] },
  'gordo-planta': { n: 'Dedo gordo, por debajo', r: 'pie', t: [[1.05, -8.3, .5, 11, -8.9, .4, 13.4]] },
  'dedos-dorso': { n: 'Dedos 2.º a 4.º del pie, por encima', r: 'pie', t: [[.65, -10, 3.1, 9, -10.8, 2.7, 12.4, -11, 2, 13.6], [.65, -11.3, 2.8, 9, -12.3, 1.9, 12.6], [.65, -12.7, 2.7, 8, -13.2, 2.6, 10.1, -13.5, 1.9, 11.2]] },
  'dedos-planta': { n: 'Dedos 2.º a 5.º del pie, por debajo', r: 'pie', t: [[.65, -10.3, .7, 11.5, -10.9, .5, 13.3], [.65, -11.7, .6, 10.6, -12.1, .3, 12.3], [.65, -13, .5, 9.6, -13.4, .3, 11], [.65, -14.1, .6, 8, -14.2, .5, 9.3]] },
  'segundo-dedo': { n: 'Segundo dedo del pie', r: 'pie', t: [[.75, -9.6, 3.5, 8.2, -9.9, 3, 9.3, -10.7, 2.7, 12.5, -11, 2, 13.6]] },
  'tercer-dedo': { n: 'Tercer dedo del pie', r: 'pie', t: [[.7, -10.9, 3.1, 8.3, -12.3, 1.9, 12.6]] },
};

// prettier-ignore
export const PUNTOS = {
  frontal: [
    { n: 'Vientre frontal, encima de la ceja', p: [-3, 163.6, 8.5], principal: ['frente'], posible: [] },
    { n: 'Vientre occipital', p: [-3.6, 160.4, -9.4], principal: ['occipucio', 'ojo'], posible: [] },
  ],
  'orbicular-ojo': [
    { n: 'Porción orbitaria, encima del párpado', p: [-3.6, 161, 7.8], principal: ['nariz'], posible: ['labio'] },
  ],
  'cigomatico-mayor': [
    { n: 'Vientre, por debajo del pómulo', p: [-4.2, 155.4, 6.4], principal: ['nariz', 'frente-centro'], posible: [] },
  ],
  buccinador: [
    { n: 'Centro de la mejilla', p: [-3.5, 153.8, 5.2], principal: ['mejilla', 'muelas-arriba'], posible: [] },
  ],
  platisma: [
    { n: 'Por encima de la clavícula', p: [-4.6, 145.2, 1], principal: ['mandibula', 'mejilla'], posible: ['infraclavicular'] },
  ],
  temporal: [
    { n: 'Fibras anteriores', p: [-5.1, 160.2, 4.4], principal: ['ceja', 'incisivos-arriba'], posible: ['sien'] },
    { n: 'Fibras medias', p: [-6.3, 160.4, 1.4], principal: ['sien', 'muelas-arriba'], posible: [] },
    { n: 'Fibras posteriores', p: [-7.4, 161.4, -2.4], principal: ['sobre-oreja'], posible: [] },
  ],
  masetero: [
    { n: 'Porción superficial, parte alta', p: [-5.8, 156.1, 4.3], principal: ['muelas-arriba', 'pomulo'], posible: [] },
    { n: 'Porción superficial, centro', p: [-5.1, 154.1, 3.8], principal: ['muelas-abajo', 'mandibula'], posible: [] },
    { n: 'Porción superficial, junto al ángulo de la mandíbula', p: [-4.5, 152.3, 3.1], principal: ['mandibula', 'sien', 'ceja'], posible: [] },
    { n: 'Porción profunda, delante de la oreja', p: [-5.8, 156.8, 1.9], principal: ['oido', 'mejilla'], posible: ['atm'] },
  ],
  'pterigoideo-medial': [
    { n: 'Por dentro de la mandíbula', p: [-2.3, 154.6, 2.6], principal: ['oido', 'atm'], posible: ['garganta', 'angulo-mandibula'] },
  ],
  'pterigoideo-lateral': [
    { n: 'Cabeza inferior', p: [-3, 156.9, 2.2], principal: ['atm', 'pomulo'], posible: [] },
  ],
  digastrico: [
    { n: 'Vientre posterior', p: [-4.7, 154.7, -.8], principal: ['tras-oreja', 'angulo-mandibula'], posible: ['garganta', 'occipucio'] },
    { n: 'Vientre anterior', p: [-1, 149.9, 5.1], principal: ['incisivos-abajo'], posible: ['barbilla'] },
  ],
  esternocleidomastoideo: [
    { n: 'Cabeza esternal, parte alta', p: [-5.3, 153.6, -1.2], principal: ['occipucio', 'coronilla'], posible: [] },
    { n: 'Cabeza esternal, parte media', p: [-4, 149.2, 2], principal: ['mejilla', 'ceja', 'ojo'], posible: ['sien', 'garganta', 'barbilla'] },
    { n: 'Cabeza esternal, cerca del esternón', p: [-2, 142.3, 4.5], principal: ['esternon-alto'], posible: [] },
    { n: 'Cabeza clavicular, parte alta', p: [-5.1, 153.6, -2.4], principal: ['oido', 'tras-oreja'], posible: ['mejilla', 'muelas-arriba'] },
    { n: 'Cabeza clavicular, parte media', p: [-4, 148.2, 0], principal: ['frente-ambos'], posible: [] },
  ],
  'escaleno-anterior': [
    { n: 'Vientre, a media altura del cuello', p: [-3.4, 145, .5], principal: ['interescapular', 'borde-escapula', 'brazo-delante', 'brazo-detras', 'antebrazo-radial', 'pulgar', 'indice'], posible: ['pecho-franjas'] },
  ],
  'escaleno-medio': [
    { n: 'Vientre, a media altura del cuello', p: [-4.2, 146.6, -1.2], principal: ['pecho-franjas', 'brazo-delante', 'brazo-detras', 'antebrazo-radial', 'pulgar', 'indice'], posible: ['interescapular'] },
  ],
  'escaleno-posterior': [
    { n: 'Vientre, cerca de la segunda costilla', p: [-4.2, 145, -2.7], principal: ['pecho-franjas'], posible: ['interescapular', 'borde-escapula'] },
  ],
  'esplenio-cabeza': [
    { n: 'Vientre, a la altura de C2–C3', p: [-3.2, 151, -4.2], principal: ['coronilla'], posible: [] },
  ],
  'esplenio-cuello': [
    { n: 'Parte alta', p: [-3.4, 149.4, -2.7], principal: ['ojo'], posible: ['sien', 'sobre-oreja', 'occipucio'] },
    { n: 'Parte baja, en la base del cuello', p: [-2.9, 145.3, -5.4], principal: ['angulo-cuello'], posible: ['nuca'] },
  ],
  'recto-post-mayor': [
    { n: 'Vientre', p: [-1.9, 154.1, -5.7], principal: ['occipucio', 'sobre-oreja', 'sien'], posible: ['ojo', 'ceja'] },
  ],
  'recto-post-menor': [
    { n: 'Vientre', p: [-.8, 155.2, -6.1], principal: ['occipucio', 'sobre-oreja', 'sien'], posible: ['ojo', 'ceja'] },
  ],
  'oblicuo-sup-cabeza': [
    { n: 'Vientre', p: [-3.9, 155, -3.4], principal: ['occipucio', 'sobre-oreja', 'sien'], posible: ['ojo', 'ceja'] },
  ],
  'oblicuo-inf-cabeza': [
    { n: 'Vientre', p: [-2.3, 152.6, -3.9], principal: ['occipucio', 'sobre-oreja', 'sien'], posible: ['ojo', 'ceja'] },
  ],
  semiespinoso: [
    { n: 'Porción del cuello', p: [-1.8, 148, -4], principal: ['occipucio', 'base-craneo'], posible: ['nuca'] },
  ],
  multifidos: [
    { n: 'Porción del cuello, a la altura de C4–C5', p: [-1.9, 149, -3.3], principal: ['base-craneo', 'nuca'], posible: ['interescapular'] },
    { n: 'Porción del tórax, a la altura de T5', p: [-1.5, 134.7, -8.5], principal: ['interescapular'], posible: [] },
    { n: 'Porción lumbar, a la altura de L2', p: [-2.4, 107.5, -4.2], principal: ['lumbar'], posible: ['abdomen'] },
    { n: 'Porción lumbar, junto al sacro', p: [-3, 100.2, -4.2], principal: ['coccix'], posible: [] },
  ],
  trapecio: [
    { n: 'Porción superior, borde anterior', p: [-6.5, 145, -5.5], principal: ['lado-cuello', 'tras-oreja', 'sien'], posible: ['ojo', 'angulo-mandibula', 'occipucio'] },
    { n: 'Porción superior, por detrás del borde', p: [-9.3, 143.2, -4.9], principal: ['nuca', 'tras-oreja'], posible: [] },
    { n: 'Porción inferior, borde lateral', p: [-6.6, 129.6, -12.8], principal: ['base-craneo', 'nuca', 'hombro-arriba'], posible: ['sobre-escapula', 'tras-oreja'] },
    { n: 'Porción inferior, bajo la espina de la escápula', p: [-7.2, 136.4, -11.9], principal: ['borde-escapula'], posible: [] },
    { n: 'Porción media, junto a la escápula', p: [-5.6, 141, -10.4], principal: ['interescapular'], posible: [] },
    { n: 'Porción media, cerca del acromion', p: [-14, 141.6, -6.6], principal: ['hombro-arriba'], posible: [] },
  ],
  'elevador-escapula': [
    { n: 'En el ángulo del cuello', p: [-4.6, 146.2, -3.7], principal: ['angulo-cuello'], posible: ['borde-escapula', 'hombro-detras'] },
    { n: 'Cerca de la escápula', p: [-7, 142, -7.2], principal: ['angulo-cuello'], posible: ['borde-escapula', 'hombro-detras'] },
  ],
  'romboides-menor': [
    { n: 'Junto a la escápula', p: [-4.9, 138.6, -9.8], principal: ['borde-escapula'], posible: ['sobre-escapula'] },
  ],
  'romboides-mayor': [
    { n: 'Junto a la escápula, parte alta', p: [-5.6, 134.6, -10.5], principal: ['borde-escapula'], posible: ['sobre-escapula'] },
    { n: 'Junto a la escápula, parte baja', p: [-6.6, 130.2, -11.3], principal: ['borde-escapula'], posible: ['sobre-escapula'] },
  ],
  'dorsal-ancho': [
    { n: 'Borde posterior de la axila', p: [-13.6, 127.6, -9.4], principal: ['angulo-escapula'], posible: ['hombro-detras', 'brazo-dentro', 'antebrazo-cubital', 'anular', 'menique'] },
    { n: 'Costado, sobre las costillas bajas', p: [-12.2, 116.5, -7.9], principal: ['hombro-delante', 'flanco'], posible: [] },
  ],
  longisimo: [
    { n: 'Porción del tórax, a la altura de T10–T11', p: [-3.6, 118.4, -9.2], principal: ['nalga-baja'], posible: [] },
    { n: 'Porción del tórax, a la altura de L1', p: [-3.2, 110.4, -7.7], principal: ['lumbar'], posible: ['cresta'] },
  ],
  iliocostal: [
    { n: 'Porción del tórax, a la altura de T6', p: [-7.6, 131.4, -9.9], principal: ['angulo-escapula', 'borde-escapula'], posible: ['hombro-detras', 'pecho'] },
    { n: 'Porción del tórax, a la altura de T11', p: [-6, 117, -8.8], principal: ['escapula', 'lumbar'], posible: ['abdomen-bajo'] },
    { n: 'Porción lumbar, a la altura de L1', p: [-6.4, 110.4, -7.8], principal: ['nalga'], posible: [] },
  ],
  'serrato-post-sup': [
    { n: 'Bajo el borde superior de la escápula', p: [-7.4, 139.4, -7.6], principal: ['escapula-alta'], posible: ['hombro-detras', 'brazo-detras', 'olecranon', 'antebrazo-cubital', 'borde-cubital', 'menique'] },
  ],
  'serrato-post-inf': [
    { n: 'Sobre las costillas bajas', p: [-7.6, 114, -8.9], principal: ['costillas-detras'], posible: [] },
  ],
  deltoides: [
    { n: 'Porción anterior', p: [-19.2, 135, 1.3], principal: ['hombro-delante'], posible: ['hombro-lado'] },
    { n: 'Porción media', p: [-23.3, 135, -3.4], principal: ['hombro-lado'], posible: [] },
    { n: 'Porción posterior', p: [-19.4, 134.6, -9.3], principal: ['hombro-detras'], posible: ['hombro-lado'] },
  ],
  supraespinoso: [
    { n: 'Parte medial, sobre la espina de la escápula', p: [-11, 140.2, -7.4], principal: ['hombro-lado', 'epicondilo'], posible: ['brazo-fuera', 'antebrazo-radial'] },
    { n: 'Cerca del acromion', p: [-15, 140.9, -4.6], principal: ['hombro-lado'], posible: ['brazo-fuera'] },
  ],
  infraespinoso: [
    { n: 'Bajo la espina de la escápula, parte medial', p: [-10.2, 135.6, -10.4], principal: ['hombro-delante', 'brazo-delante'], posible: ['antebrazo-radial', 'dorso-mano', 'base-craneo'] },
    { n: 'Bajo la espina de la escápula, parte lateral', p: [-13.4, 136, -9.6], principal: ['hombro-delante', 'brazo-delante'], posible: ['brazo-fuera', 'antebrazo-radial', 'primer-espacio'] },
    { n: 'Junto al borde medial de la escápula', p: [-8, 132.4, -11.1], principal: ['borde-escapula'], posible: [] },
  ],
  'redondo-menor': [
    { n: 'Vientre, junto al borde de la escápula', p: [-14.4, 133.4, -8.8], principal: ['hombro-punto'], posible: [] },
  ],
  'redondo-mayor': [
    { n: 'Cerca de la escápula', p: [-12, 128.2, -8.9], principal: ['hombro-detras'], posible: ['brazo-detras', 'antebrazo-detras'] },
    { n: 'Cerca de la axila', p: [-15.4, 130.8, -5.6], principal: ['hombro-detras'], posible: ['brazo-detras', 'antebrazo-detras'] },
  ],
  subescapular: [
    { n: 'Cerca del húmero', p: [-13.4, 136.6, -2.7], principal: ['hombro-detras'], posible: ['escapula', 'brazo-detras', 'muneca-dorsal', 'muneca-palmar'] },
    { n: 'Cerca del borde medial', p: [-9.4, 134, -8.3], principal: ['hombro-detras'], posible: ['escapula', 'brazo-detras', 'muneca-dorsal', 'muneca-palmar'] },
  ],
  coracobraquial: [
    { n: 'Vientre, cerca de la axila', p: [-16.8, 132, -1.3], principal: ['hombro-delante', 'brazo-detras'], posible: ['antebrazo-detras', 'dorso-mano', 'medio-dorsal'] },
  ],
  'biceps-braquial': [
    { n: 'Cabeza larga, parte baja', p: [-21, 119.5, .1], principal: ['hombro-delante'], posible: ['brazo-delante', 'codo-delante', 'sobre-escapula'] },
    { n: 'Cabeza corta, parte baja', p: [-19.4, 119.8, .5], principal: ['hombro-delante'], posible: ['brazo-delante', 'codo-delante', 'sobre-escapula'] },
  ],
  braquial: [
    { n: 'Parte baja, cerca del codo', p: [-22.2, 113.8, -2], principal: ['base-pulgar'], posible: ['codo-delante'] },
    { n: 'Parte alta', p: [-22, 121.5, -2.7], principal: ['base-pulgar'], posible: ['brazo-delante', 'hombro-delante'] },
  ],
  triceps: [
    { n: 'Cabeza larga', p: [-17.6, 126, -8.2], principal: ['brazo-detras', 'hombro-detras'], posible: ['angulo-cuello', 'antebrazo-detras'] },
    { n: 'Cabeza medial, borde lateral, sobre el epicóndilo', p: [-22.4, 114.6, -5.3], principal: ['epicondilo'], posible: ['antebrazo-radial'] },
    { n: 'Cabeza lateral, a mitad del brazo', p: [-22.4, 122, -7], principal: ['brazo-detras'], posible: ['antebrazo-detras', 'anular-dorsal', 'menique-dorsal'] },
    { n: 'Cabeza medial, encima del olécranon', p: [-20.8, 113.4, -5.5], principal: ['olecranon'], posible: [] },
    { n: 'Cabeza medial, borde medial, sobre la epitróclea', p: [-18.9, 114.8, -5.7], principal: ['epitroclea'], posible: ['anular-palmar', 'menique-palmar'] },
  ],
  anconeo: [
    { n: 'Vientre', p: [-23.2, 108.8, -6], principal: ['epicondilo'], posible: [] },
  ],
  braquiorradial: [
    { n: 'Vientre, por debajo del codo', p: [-25.4, 107.4, .3], principal: ['epicondilo', 'primer-espacio'], posible: ['antebrazo-radial'] },
  ],
  'extensor-radial-largo': [
    { n: 'Vientre, por debajo del codo', p: [-26.4, 109.4, -3.2], principal: ['epicondilo', 'base-pulgar'], posible: ['antebrazo-radial'] },
  ],
  'extensor-radial-corto': [
    { n: 'Vientre, tercio superior del antebrazo', p: [-26.1, 103.6, -3.7], principal: ['muneca-dorsal', 'dorso-mano'], posible: [] },
  ],
  'extensor-dedos': [
    { n: 'Vientre del dedo medio', p: [-25.6, 104.2, -5.2], principal: ['antebrazo-detras', 'dorso-mano', 'medio-dorsal'], posible: ['epicondilo'] },
    { n: 'Vientre del anular y el meñique', p: [-24.9, 101, -5], principal: ['antebrazo-detras', 'anular-dorsal', 'menique-dorsal'], posible: ['epicondilo'] },
  ],
  'extensor-indice': [
    { n: 'Vientre, encima de la muñeca', p: [-24.5, 90.5, -.4], principal: ['muneca-dorsal-radial', 'dorso-mano'], posible: [] },
  ],
  'extensor-cubital-carpo': [
    { n: 'Vientre, tercio superior del antebrazo', p: [-23.5, 103, -5.1], principal: ['muneca-dorsal-cubital'], posible: [] },
  ],
  supinador: [
    { n: 'Vientre, junto al radio', p: [-24.3, 106.4, -3.2], principal: ['epicondilo', 'primer-espacio'], posible: ['antebrazo-radial'] },
  ],
  'pronador-redondo': [
    { n: 'Vientre, por debajo del codo', p: [-22.2, 108, -.6], principal: ['muneca-palmar-radial'], posible: ['antebrazo-delante'] },
  ],
  'palmar-largo': [
    { n: 'Vientre, tercio superior del antebrazo', p: [-20.8, 105, .4], principal: ['palma'], posible: ['antebrazo-delante', 'tenar'] },
  ],
  'flexor-radial-carpo': [
    { n: 'Vientre, tercio superior del antebrazo', p: [-22, 104, .7], principal: ['muneca-palmar-radial'], posible: ['palma', 'antebrazo-delante'] },
  ],
  'flexor-cubital-carpo': [
    { n: 'Vientre, tercio superior del antebrazo', p: [-19.8, 103.6, -1], principal: ['muneca-palmar-cubital'], posible: ['antebrazo-cubital', 'borde-cubital'] },
  ],
  'flexor-superficial-dedos': [
    { n: 'Cabeza radial', p: [-24.6, 100.4, .3], principal: ['medio-palmar'], posible: [] },
    { n: 'Cabeza humerocubital', p: [-21.6, 102, .3], principal: ['anular-palmar', 'menique-palmar'], posible: [] },
  ],
  'flexor-profundo-dedos': [
    { n: 'Vientre, tercio superior del antebrazo', p: [-22.4, 101, -.4], principal: ['anular-palmar', 'menique-palmar'], posible: ['medio-palmar'] },
  ],
  'flexor-largo-pulgar': [
    { n: 'Vientre, mitad del antebrazo', p: [-26.2, 94.6, .1], principal: ['pulgar-palmar'], posible: [] },
  ],
  'aductor-pulgar': [
    { n: 'Entre el pulgar y el índice', p: [-28.9, 81.4, 3.3], principal: ['base-pulgar'], posible: ['tenar', 'pulgar', 'primer-espacio'] },
  ],
  'oponente-pulgar': [
    { n: 'Eminencia tenar', p: [-29, 83.4, 3.9], principal: ['pulgar-palmar', 'muneca-palmar-radial'], posible: [] },
  ],
  'interoseos-dorsales-mano': [
    { n: 'El primero, entre el pulgar y el índice', p: [-29.9, 80.6, 2.6], principal: ['indice'], posible: ['dorso-mano', 'palma', 'menique-dorsal'] },
    { n: 'El segundo, junto al dedo medio', p: [-28.2, 80, 2.1], principal: ['medio'], posible: [] },
    { n: 'El cuarto, junto al anular', p: [-25.2, 80.2, 2.2], principal: ['anular'], posible: [] },
  ],
  'interoseos-palmares': [
    { n: 'El del anular', p: [-24.7, 80.7, 3.3], principal: ['anular'], posible: [] },
  ],
  'abductor-menique': [
    { n: 'Eminencia hipotenar', p: [-23.7, 81.4, 4.6], principal: ['menique'], posible: [] },
  ],
  'pectoral-mayor': [
    { n: 'Porción clavicular', p: [-10.8, 139.2, 2.5], principal: ['hombro-delante'], posible: ['infraclavicular'] },
    { n: 'Porción esternocostal, centro', p: [-9.4, 133.4, 8.9], principal: ['pecho'], posible: ['brazo-dentro', 'epitroclea', 'antebrazo-cubital', 'medio-palmar', 'anular-palmar', 'menique-palmar'] },
    { n: 'Porción esternocostal, junto al esternón', p: [-2.4, 131.4, 10.7], principal: ['esternon'], posible: [] },
    { n: 'Borde lateral, cerca de la axila', p: [-13.8, 129.8, 6.1], principal: ['mama'], posible: [] },
  ],
  'pectoral-menor': [
    { n: 'Cerca de la coracoides', p: [-12.4, 136.8, 2], principal: ['hombro-delante'], posible: ['pecho', 'brazo-dentro', 'epitroclea', 'antebrazo-cubital', 'medio-palmar', 'anular-palmar', 'menique-palmar'] },
    { n: 'Cerca de las costillas', p: [-10.4, 131.6, 6], principal: ['hombro-delante'], posible: ['pecho', 'brazo-dentro', 'epitroclea', 'antebrazo-cubital', 'medio-palmar', 'anular-palmar', 'menique-palmar'] },
  ],
  subclavio: [
    { n: 'Debajo de la clavícula', p: [-6.2, 139.4, 3.8], principal: ['infraclavicular'], posible: ['hombro-delante', 'brazo-delante', 'antebrazo-radial', 'pulgar', 'indice', 'medio'] },
  ],
  'serrato-anterior': [
    { n: 'Costado, a la altura de la sexta costilla', p: [-14.6, 125, -.6], principal: ['costado', 'angulo-escapula'], posible: ['brazo-dentro', 'antebrazo-cubital', 'palma', 'anular-palmar', 'menique-palmar'] },
  ],
  'intercostales-externos': [
    { n: 'Costado, entre dos costillas', p: [-13.5, 121.5, -1.5], principal: ['costado'], posible: ['reborde-costal'] },
  ],
  diafragma: [
    { n: 'Borde, junto a las costillas', p: [-9.6, 114, 7.8], principal: ['reborde-costal'], posible: [] },
    { n: 'Cúpula', p: [-7, 125.9, 0], principal: ['hombro-arriba'], posible: ['angulo-cuello'] },
  ],
  'recto-abdomen': [
    { n: 'Parte alta, junto a las costillas', p: [-3.6, 118.4, 11.9], principal: ['banda-dorsal'], posible: ['epigastrio'] },
    { n: 'Parte baja, por encima del pubis', p: [-2.8, 92, 8.1], principal: ['banda-lumbar'], posible: ['pubis'] },
  ],
  'oblicuo-externo': [
    { n: 'Sobre las costillas', p: [-9, 117, 11.2], principal: ['epigastrio'], posible: ['abdomen'] },
    { n: 'Pared lateral del abdomen', p: [-12.5, 101.4, 2.6], principal: ['ingle', 'abdomen-bajo'], posible: ['abdomen'] },
  ],
  'oblicuo-interno': [
    { n: 'Pared lateral, cerca de la cresta ilíaca', p: [-10.4, 98.4, 6.4], principal: ['ingle', 'abdomen-bajo'], posible: [] },
  ],
  'piramidal-abdomen': [
    { n: 'Por encima del pubis', p: [-1.2, 87.8, 6.5], principal: ['pubis'], posible: [] },
  ],
  'cuadrado-lumbar': [
    { n: 'Superficial, bajo la última costilla', p: [-5.8, 110.6, -6.1], principal: ['cresta'], posible: ['abdomen-bajo', 'ingle'] },
    { n: 'Superficial, encima de la cresta ilíaca', p: [-6.4, 99.9, -4.9], principal: ['trocanter'], posible: ['muslo-fuera-alto'] },
    { n: 'Profundo, a la altura de L3', p: [-3.9, 104.3, -6.4], principal: ['sacroiliaca'], posible: ['sacro'] },
    { n: 'Profundo, a la altura de L4–L5', p: [-4, 99.6, -6.8], principal: ['nalga-baja'], posible: [] },
  ],
  'psoas-mayor': [
    { n: 'Vientre, junto a la columna', p: [-4.6, 101, 1.4], principal: ['lumbar', 'sacroiliaca'], posible: ['nalga-alta', 'muslo-delante-alto', 'ingle'] },
  ],
  iliaco: [
    { n: 'Por dentro de la cresta ilíaca', p: [-9.6, 94.6, 2.9], principal: ['muslo-delante-alto', 'ingle'], posible: ['lumbar', 'sacroiliaca'] },
  ],
  'elevador-ano': [
    { n: 'Porción iliococcígea', p: [-2.8, 84.1, -3.4], principal: ['coccix'], posible: ['sacro'] },
  ],
  coccigeo: [
    { n: 'Vientre', p: [-2.6, 86.6, -7], principal: ['coccix', 'sacro'], posible: [] },
  ],
  'esfinter-anal': [
    { n: 'Vientre', p: [-.7, 81.4, -6.3], principal: ['coccix'], posible: [] },
  ],
  'obturador-interno': [
    { n: 'Vientre, junto al isquion', p: [-6, 85.2, -5.8], principal: ['coccix'], posible: ['muslo-detras-alto'] },
  ],
  'gluteo-mayor': [
    { n: 'Junto al sacro', p: [-5, 91, -10.1], principal: ['sacroiliaca', 'pliegue-gluteo'], posible: [] },
    { n: 'Parte baja, encima del isquion', p: [-7.6, 81.4, -9.6], principal: ['nalga', 'nalga-baja', 'sacro'], posible: ['cresta', 'trocanter'] },
    { n: 'Fibras más mediales, junto al cóccix', p: [-2.8, 84, -10.2], principal: ['coccix'], posible: [] },
  ],
  'gluteo-medio': [
    { n: 'Parte posterior, bajo la cresta ilíaca', p: [-7.6, 96.2, -6.5], principal: ['cresta', 'sacroiliaca', 'sacro'], posible: ['nalga-alta'] },
    { n: 'Parte media, bajo la cresta ilíaca', p: [-13.7, 96, -1.8], principal: ['nalga'], posible: ['muslo-fuera-alto', 'muslo-detras-alto'] },
    { n: 'Parte anterior, cerca de la espina ilíaca', p: [-13.5, 96, 1.4], principal: ['banda-lumbar', 'sacro'], posible: ['cresta'] },
  ],
  'gluteo-menor': [
    { n: 'Parte anterior', p: [-13, 91, .8], principal: ['nalga-baja', 'muslo-fuera', 'rodilla-fuera', 'pierna-fuera'], posible: ['tobillo-fuera'] },
    { n: 'Parte posterior', p: [-12.6, 92.2, -2.6], principal: ['nalga', 'muslo-detras', 'corva', 'pantorrilla'], posible: [] },
  ],
  piriforme: [
    { n: 'Cerca del trocánter mayor', p: [-10.4, 87, -3.8], principal: ['sacroiliaca', 'trocanter'], posible: ['nalga', 'muslo-detras-alto'] },
    { n: 'Cerca del sacro', p: [-5.4, 89.4, -5.6], principal: ['sacroiliaca', 'trocanter'], posible: ['nalga', 'muslo-detras-alto'] },
  ],
  'tensor-fascia-lata': [
    { n: 'Vientre', p: [-14.5, 89.6, 3], principal: ['trocanter', 'muslo-fuera-alto'], posible: ['muslo-fuera-bajo'] },
  ],
  sartorio: [
    { n: 'Tercio superior', p: [-10.8, 86.6, 4.9], principal: ['muslo-delante-alto'], posible: [] },
    { n: 'Tercio medio', p: [-5.4, 66, 3.6], principal: ['muslo-dentro'], posible: [] },
    { n: 'Tercio inferior', p: [-2.7, 49, -1.6], principal: ['rodilla-dentro'], posible: [] },
  ],
  pectineo: [
    { n: 'Vientre, por debajo de la ingle', p: [-5.8, 81.4, 4.4], principal: ['ingle'], posible: ['muslo-dentro-alto'] },
  ],
  'recto-femoral': [
    { n: 'Parte alta, cerca de la cadera', p: [-11.4, 85, 2.8], principal: ['rodilla-delante'], posible: ['muslo-delante-bajo'] },
  ],
  'vasto-medial': [
    { n: 'Parte baja, encima de la rótula', p: [-5.3, 50, 2.1], principal: ['rodilla-dentro', 'rodilla-delante'], posible: [] },
    { n: 'Mitad del muslo', p: [-5.6, 60.5, 3.4], principal: ['muslo-dentro'], posible: ['rodilla-dentro'] },
  ],
  'vasto-intermedio': [
    { n: 'Parte alta, debajo del recto femoral', p: [-10.8, 70, 3.5], principal: ['muslo-delante'], posible: [] },
  ],
  'vasto-lateral': [
    { n: 'Junto a la rótula, por fuera', p: [-12, 49.6, 1.6], principal: ['rodilla-fuera'], posible: ['muslo-fuera-bajo'] },
    { n: 'Parte baja, por detrás', p: [-11.8, 51.5, -2.2], principal: ['rodilla-fuera', 'muslo-fuera-bajo'], posible: ['pierna-fuera'] },
    { n: 'Mitad del muslo, por detrás', p: [-13.5, 61.5, -2.8], principal: ['muslo-fuera'], posible: ['corva'] },
    { n: 'Mitad del muslo, por fuera', p: [-15.5, 64, .4], principal: ['trocanter', 'muslo-fuera'], posible: ['rodilla-fuera'] },
    { n: 'Parte alta', p: [-14.8, 77.4, -.2], principal: ['trocanter'], posible: ['muslo-fuera-alto'] },
  ],
  gracil: [
    { n: 'Tercio superior', p: [-1.5, 71, 1.2], principal: ['muslo-dentro'], posible: [] },
    { n: 'Tercio medio', p: [-1.8, 61, -.4], principal: ['muslo-dentro'], posible: [] },
  ],
  'aductor-largo': [
    { n: 'Parte alta, cerca del pubis', p: [-3.6, 80, 4.5], principal: ['ingle'], posible: ['muslo-dentro-alto'] },
    { n: 'Vientre', p: [-6, 71.4, 3.5], principal: ['rodilla-dentro'], posible: ['muslo-dentro', 'espinilla'] },
  ],
  'aductor-corto': [
    { n: 'Vientre', p: [-5.4, 78, 2.9], principal: ['ingle'], posible: ['muslo-dentro-alto', 'rodilla-dentro'] },
  ],
  'aductor-mayor': [
    { n: 'Mitad del muslo', p: [-1.9, 68, -1.6], principal: ['ingle', 'muslo-dentro'], posible: [] },
    { n: 'Parte alta, cerca del isquion', p: [-4.2, 78.6, -3], principal: ['pelvis'], posible: [] },
  ],
  'biceps-femoral': [
    { n: 'Cabeza larga', p: [-9.8, 60, -7.2], principal: ['corva'], posible: ['pantorrilla-alta', 'muslo-detras'] },
    { n: 'Cabeza corta', p: [-11.3, 54.1, -3.3], principal: ['corva'], posible: ['pantorrilla-alta', 'muslo-detras'] },
  ],
  semitendinoso: [
    { n: 'Mitad del muslo', p: [-5.2, 60, -7.5], principal: ['nalga-baja', 'pliegue-gluteo'], posible: ['muslo-detras', 'corva', 'pantorrilla-alta'] },
  ],
  semimembranoso: [
    { n: 'Mitad del muslo', p: [-5.8, 55.5, -6.3], principal: ['nalga-baja', 'pliegue-gluteo'], posible: ['muslo-detras', 'corva', 'pantorrilla-alta'] },
  ],
  popliteo: [
    { n: 'Vientre', p: [-9.4, 41.4, -6.2], principal: ['corva'], posible: [] },
  ],
  gastrocnemio: [
    { n: 'Cabeza medial, parte carnosa', p: [-5.6, 38.6, -9.4], principal: ['pie-arco'], posible: ['corva', 'pantorrilla', 'tobillo-dentro'] },
    { n: 'Cabeza lateral, parte carnosa', p: [-11, 38.2, -9.8], principal: ['pantorrilla-alta'], posible: [] },
    { n: 'Cabeza medial, detrás de la rodilla', p: [-6, 46, -7.1], principal: ['corva'], posible: [] },
    { n: 'Cabeza lateral, detrás de la rodilla', p: [-10.6, 46, -6.9], principal: ['corva'], posible: [] },
  ],
  soleo: [
    { n: 'Parte baja, por dentro', p: [-6.4, 20, -6.9], principal: ['talon', 'aquiles'], posible: [] },
    { n: 'Parte alta, por fuera', p: [-11.6, 35, -7], principal: ['pantorrilla-alta'], posible: [] },
    { n: 'Parte baja, por fuera', p: [-10.4, 23.5, -7.6], principal: ['sacroiliaca'], posible: ['mandibula'] },
  ],
  plantar: [
    { n: 'Vientre, detrás de la rodilla', p: [-9.4, 46.4, -6.2], principal: ['corva', 'pantorrilla-alta'], posible: [] },
  ],
  'tibial-posterior': [
    { n: 'Vientre, entre la tibia y el peroné', p: [-9, 31, -4.6], principal: ['aquiles'], posible: ['pantorrilla', 'talon', 'pie-planta', 'dedos-planta'] },
  ],
  'flexor-largo-dedos-pie': [
    { n: 'Vientre, detrás de la tibia', p: [-6.9, 29, -4], principal: ['antepie'], posible: ['dedos-planta', 'tobillo-dentro', 'pierna-dentro'] },
  ],
  'flexor-largo-gordo': [
    { n: 'Vientre, por fuera', p: [-10, 20.5, -6.2], principal: ['gordo-planta', 'primer-meta'], posible: [] },
  ],
  'tibial-anterior': [
    { n: 'Tercio superior', p: [-10.4, 32, .1], principal: ['gordo-dorso', 'tobillo-delante'], posible: ['espinilla'] },
  ],
  'peroneo-largo': [
    { n: 'Por debajo de la cabeza del peroné', p: [-13.2, 35, -4.8], principal: ['tobillo-fuera'], posible: ['pierna-fuera', 'pie-borde'] },
  ],
  'peroneo-corto': [
    { n: 'Tercio inferior', p: [-11.2, 17.5, -5.2], principal: ['tobillo-fuera'], posible: ['pierna-fuera', 'pie-borde'] },
  ],
  'tercer-peroneo': [
    { n: 'Tercio inferior, por delante', p: [-10.2, 13.4, -3.8], principal: ['tobillo-delante-fuera'], posible: ['tobillo-fuera', 'talon'] },
  ],
  'extensor-largo-dedos-pie': [
    { n: 'Tercio superior', p: [-11.2, 31, -2.4], principal: ['pie-dorso', 'dedos-dorso'], posible: ['tobillo-delante', 'espinilla'] },
  ],
  'extensor-largo-gordo': [
    { n: 'Mitad inferior', p: [-9.9, 20, -3.4], principal: ['gordo-dorso'], posible: ['tobillo-delante', 'espinilla'] },
  ],
  'extensor-corto-dedos-pie': [
    { n: 'Vientre', p: [-11, 5.3, 2], principal: ['pie-dorso'], posible: [] },
  ],
  'extensor-corto-gordo': [
    { n: 'Vientre', p: [-9.3, 6.9, 1.6], principal: ['pie-dorso'], posible: [] },
  ],
  'abductor-gordo': [
    { n: 'Borde medial del pie', p: [-6.4, 2.6, -2.2], principal: ['talon-dentro'], posible: ['pie-arco', 'talon'] },
  ],
  'flexor-corto-dedos-pie': [
    { n: 'Centro de la planta', p: [-8.8, 1.4, .4], principal: ['antepie'], posible: [] },
  ],
  'abductor-quinto-pie': [
    { n: 'Borde lateral del pie', p: [-11.4, 2.2, -.8], principal: ['quinto-meta'], posible: ['pie-borde'] },
  ],
  'cuadrado-plantar': [
    { n: 'Planta, delante del talón', p: [-8.3, 2.5, -2.6], principal: ['talon-planta'], posible: [] },
  ],
  'aductor-gordo': [
    { n: 'Cabeza oblicua', p: [-9.2, 2.6, 3.8], principal: ['antepie'], posible: ['pie-planta'] },
  ],
  'flexor-corto-gordo': [
    { n: 'Base del dedo gordo', p: [-6.6, 3, 4.6], principal: ['primer-meta'], posible: ['gordo-planta', 'segundo-dedo'] },
  ],
  'interoseos-dorsales-pie': [
    { n: 'El primero, junto al segundo dedo', p: [-8.8, 4.7, 5], principal: ['segundo-dedo'], posible: ['pie-dorso', 'antepie'] },
  ],
  'interoseos-plantares': [
    { n: 'El del tercer dedo', p: [-10.8, 2.8, 4.4], principal: ['tercer-dedo'], posible: ['antepie'] },
  ],
};
