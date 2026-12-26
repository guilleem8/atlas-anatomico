// Índice de la exploración: las regiones del cuerpo, las tres formas de explorar y todas las fichas juntas.
// Las fichas están en pruebas.js, fuerza.js y palpacion.js, y qué es cada dato, al principio de pruebas.js.
import { PRUEBAS } from './pruebas.js';
import { FUERZA } from './fuerza.js';
import { PALPACION } from './palpacion.js';

export const REGIONES = [
  ['hombro', 'Hombro'],
  ['codo', 'Codo'],
  ['mano', 'Muñeca y mano'],
  ['cuello', 'Cuello'],
  ['torax', 'Tórax'],
  ['espalda', 'Espalda y pelvis'],
  ['cadera', 'Cadera'],
  ['rodilla', 'Rodilla'],
  ['pie', 'Tobillo y pie'],
];
/** [clave, nombre de la lista, sus fichas, lo que se lee encima de la lista, nombre de una sola, palabras para el buscador] */
export const TIPOS = [
  [
    'prueba',
    'Pruebas',
    PRUEBAS,
    'Elige una prueba y verás cómo se hace, qué busca y cuánto te puedes fiar.',
    'Prueba',
    'exploración prueba test ortopédico maniobra signo',
  ],
  [
    'fuerza',
    'Fuerza',
    FUERZA,
    'Elige un movimiento y verás cómo se mide la fuerza, músculo a músculo.',
    'Fuerza',
    'exploración fuerza balance muscular manual escala MRC Daniels',
  ],
  [
    'palpa',
    'Palpar',
    PALPACION,
    'Elige un punto y verás cómo encontrarlo con los dedos y para qué sirve.',
    'Palpar',
    'exploración palpar palpación tocar punto referencia',
  ],
];
/** todas las fichas: { k: forma de explorar, …sus campos, niveles }; en los datos, cada maniobra dice solo lo que cambia */
export const EXPLORACION = {};
for (const [k, , fichas] of TIPOS)
  for (const id in fichas) {
    const { niveles = [{}], ...e } = fichas[id];
    EXPLORACION[id] = { k, ...e, niveles: niveles.map(q => ({ ...e, ...q })) };
  }
