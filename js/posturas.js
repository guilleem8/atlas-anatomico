// Posturas del paciente que se repiten en varias exploraciones (pruebas.js, fuerza.js y palpacion.js).
// Se dan en grados y en el lado derecho; el significado de cada número está en esqueleto.js.

/** brazo levantado: plano 0 a un lado, 90 al frente; la escápula acompaña */
export const alza = (plano, elev, rot = 0) => ({
  escapula: { rot: Math.max(0, elev - 25) * 0.38 },
  hombro: { plano, elev, rot },
});
/** pierna doblada con el pie plano en la camilla, boca arriba; k: ángulo de la rodilla */
export const apoyada = k => {
  const D = Math.PI / 180;
  let c = 0;
  while (40.7 * Math.sin(c * D) - 38.5 * Math.sin((k - c) * D) < -6.4) c += 0.5;
  return { cadera: { flex: c }, rodilla: k, tobillo: k - c - 90 };
};
// posturas que se repiten. PUNO: el pulgar por fuera del puño
export const PUNO = { cmc: 26, abd: 30, rot: 30, mcp: 34, ip: 34 },
  LATA = { ...alza(30, 90, 74), pron: 108 },
  ESPALDA = { hombro: { plano: 130, elev: -28, rot: 84 }, codo: 85, pron: 107, dedos: { f: [8, 14, 8] } },
  VIENTRE = { hombro: { plano: 66, elev: 42, rot: 100 }, codo: 83, pron: 48, dedos: { f: [6, 10, 6] } },
  OSO = { escapula: { rot: 20 }, hombro: { plano: 126, elev: 55, rot: 89 }, codo: 105, pron: 77, dedos: { f: [8, 10, 6] } },
  REZO = { hombro: { plano: 77, elev: 69, rot: 88 }, escapula: { rot: 14 }, codo: 93, pron: 116 },
  PALMA_ARRIBA = { hombro: { plano: 84, elev: 12, rot: 16 }, codo: 72, pron: 0, dedos: { f: [14, 18, 10] } },
  DE_CANTO = { hombro: { plano: 77, elev: 11, rot: 25 }, codo: 72, pron: 74, dedos: { f: [16, 20, 10] } };
export const APARTA = { izq: { cadera: { abd: 32 } } }, // boca arriba, deja ver la pierna derecha por dentro
  MANOS_ATRAS = { hombro: { plano: 106, elev: -22, rot: 83 }, codo: 61, pron: 112 },
  // boca arriba, con las dos manos en la rodilla izquierda
  ABRAZA_RODILLA = {
    der: { hombro: { plano: 114, elev: 36, rot: 46 }, codo: 37, pron: 150, dedos: { f: [24, 26, 14] } },
    izq: {
      cadera: { flex: 122, abd: 4 },
      rodilla: 130,
      hombro: { plano: 77, elev: 30, rot: 43 },
      codo: 50,
      pron: 142,
      dedos: { f: [24, 26, 14] },
    },
  };
