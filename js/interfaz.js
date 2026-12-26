// Ayudas para construir la interfaz sin mezclar textos con marcado.
export const $ = id => document.getElementById(id);

export function h(t, a = {}, ...hijos) {
  const e = document.createElement(t);
  for (const k in a) {
    const v = a[k];
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  if (t === 'button' && !a.type) e.type = 'button';
  e.append(...hijos.flat(3).filter(x => x !== undefined && x !== null && x !== false));
  return e;
}

const TRAZO = {
  cerrar: 'M6 6l12 12M18 6L6 18',
  bien: 'M5 12.8l4.600 4.600L19 7.500',
  atras: 'M14.5 6l-6 6 6 6',
  abre: 'M9.5 6.5l5.5 5.5-5.5 5.5',
  deshacer: 'M9 7L4.5 11.5 9 16M5 11.5h9a5 5 0 0 1 0 10h-2',
  ojo: 'M2.5 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6zM12 9.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600z',
  ojono: 'M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6zM4.500 19.500l15-15',
  velo: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 3.500v17M12 8h7.500M12 12h8.500M12 16h7.500',
  centrar: 'M12 5.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM12 2.500V8M12 16v5.500M2.500 12H8M16 12h5.500',
  dolor: 'M13.500 2.800L5 13.700h5.800l-1.300 7.500L18.500 10h-6z',
  nervio: 'M12 21v-7.500M12 13.500L6.500 8V3M12 13.500L17.500 8V3M12 10V3M6.500 8L3.500 6M17.500 8l3-2',
  mano: 'M7 12.500V6.300a1.500 1.500 0 0 1 3 0V11M10 11V4.700a1.500 1.500 0 0 1 3 0V11M13 11V6a1.500 1.500 0 0 1 3 0v6M16 12V8.700a1.500 1.500 0 0 1 3 0V15a6.200 6.200 0 0 1-6.200 6.200h-1a6.200 6.200 0 0 1-5-2.600l-3-4.200a1.550 1.550 0 0 1 2.500-1.800L7 14.200',
  lesion:
    'M8.300 3.700l12 12a3.250 3.250 0 0 1-4.600 4.600l-12-12a3.250 3.250 0 0 1 4.600-4.600zM12.900 8.300l-4.600 4.600M15.700 11.100l-4.600 4.600M12 10.500v.01M12 13.500v.01M10.500 12h.01M13.500 12h.01',
  compartir:
    'M12 14.5V3.5M8.3 7L12 3.3 15.7 7M8 10.2H6.7A1.7 1.7 0 0 0 5 11.9v7a1.7 1.7 0 0 0 1.7 1.7h10.6a1.7 1.7 0 0 0 1.7-1.7v-7a1.7 1.7 0 0 0-1.7-1.7H16',
  repetir: 'M5.200 12.800a7 7 0 1 0 1.900-5.700M7 3v4.300h4.300',
  bisturi: 'M18.700 3.300a1.420 1.420 0 0 1 2 2L12.800 13.200l-2-2zM10.800 11.200L3.200 20.800c4.800.2 9.400-2.200 9.600-7.600z',
  lamina:
    'M6.500 3.500h11a1.500 1.500 0 0 1 1.500 1.500v14a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19V5a1.500 1.500 0 0 1 1.500-1.500zM8.500 16.500h7M12 6.800a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
};
const RELLENO = { play: 'M8 4.800v14.400L19.500 12z', pausa: 'M7 5h3.600v14H7zM13.400 5H17v14h-3.600z' };
export function icono(n) {
  const NS = 'http://www.w3.org/2000/svg',
    s = document.createElementNS(NS, 'svg'),
    p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', TRAZO[n] || RELLENO[n]);
  if (RELLENO[n]) s.setAttribute('class', 'relleno');
  s.append(p);
  return s;
}
export const interruptor = (nombre, si, al, extra = {}) =>
  h('button', { role: 'switch', class: 'int', 'aria-checked': String(si), 'aria-label': nombre, onclick: al, ...extra });
