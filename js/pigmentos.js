// Pigmentos de la lámina: cada material se pinta con cuatro tonos, de la línea de tinta a la luz.
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

//            tinta      sombra     color      luz
const MANO = {
  hueso: ['#5c4028', '#b9946a', '#ecdab4', '#fffcf4'],
  cartilago: ['#3e6274', '#8fb1c0', '#c9dee5', '#fafeff'],
  sutura: ['#38230f', '#8c6a42', '#cbae80', '#ecdab5'],
  diente: ['#5e4c36', '#c8b38c', '#f3ebd7', '#ffffff'],
  raiz: ['#573b1d', '#b28d53', '#e2c88f', '#fbefce'],
  musculo: ['#35100c', '#7e2b21', '#b24d3b', '#ecb7a3'],
  tendon: ['#5f5a50', '#aaa79b', '#e7e2d4', '#ffffff'],
  ligamento: ['#5c5444', '#b0a68f', '#e9e2cf', '#fffefa'],
  capsula: ['#5a5547', '#a8a08c', '#dbd5c4', '#fcfaf3'],
  fascia: ['#5d574e', '#aaa49a', '#e2dcd2', '#ffffff'],
  arteria: ['#480709', '#95151a', '#d62d29', '#ffa08c'],
  vena: ['#13264a', '#274b88', '#4274b9', '#b2cff0'],
  nervio: ['#5f450a', '#bd8f1a', '#f2d04a', '#fff5b8'],
  linfa: ['#1e3d18', '#417a33', '#74b056', '#cfe8b8'],
  piel: ['#6a3b28', '#bf8566', '#e6b999', '#fdeade'],
  esclera: ['#6b5f5a', '#c4bab4', '#f4efea', '#ffffff'],
  cornea: ['#3d5a68', '#86a5b4', '#c2d8e2', '#ffffff'],
  iris: ['#1c313d', '#33596c', '#5f8ea4', '#a9cbd8'],
  negro: ['#0d0b0b', '#141112', '#1e1a1a', '#4a4444'],
  pelo: ['#1c120b', '#2e2017', '#46342a', '#8b7666'],
};
// de los demás materiales basta el color: los otros tres tonos salen de él
const COLOR = {
  frontal: '#e9b8a8',
  temporal: '#e6cd9e',
  parietal: '#c6d2ac',
  occipital: '#b7c9da',
  limbico: '#d5bfd9',
  insula: '#e3a3ae',
  cerebelo: '#dfb69d',
  sustgris: '#d9b5a8',
  sustblanca: '#f2ebdc',
  miocardio: '#b9553f',
  organo: '#a34b38',
  mucosa: '#dd8a83',
  intestino: '#e5ab95',
  peritoneo: '#ecca86',
  glandula: '#e4bc7e',
  pulmon: '#e2a5a2',
  bronquio: '#e0d7c2',
  retina: '#dc9058',
};
const mezcla = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

/** los cuatro tonos de un material: [tinta, sombra, color, luz] */
export function tonos({ id, color }) {
  if (MANO[id]) return MANO[id].map(hex);
  const c = hex(COLOR[id] || color);
  return [
    c.map((x, i) => Math.pow(x, 1.7) * 0.3 + [0.05, 0.03, 0.02][i]),
    c.map(x => Math.pow(x, 1.3) * 0.72),
    c,
    mezcla(c, [1, 1, 1], 0.7),
  ];
}
