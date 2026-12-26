# Atlas anatómico 3D

Cuerpo humano en 3D para estudiar anatomía desde el navegador, en el ordenador o en el móvil. Tiene 2166 estructuras, 188 músculos, 91 láminas, 73 movimientos, el dolor referido de 194 puntos gatillo, las lesiones de 37 nervios y raíces, 128 fichas de exploración física y 58 lesiones frecuentes.

**[Abrir el atlas](https://guilleem8.github.io/atlas-anatomico/)**

- **Capas:** enciende y apaga huesos, músculos, nervios, vasos, órganos, ligamentos y piel.
- **Fichas:** toca cualquier estructura para verla sola y de cerca, con su nombre, sus partes y lo que hace.
- **Láminas:** vistas preparadas por regiones del cuerpo.
- **Movimientos:** el cuerpo hace el gesto y se iluminan los músculos que trabajan.
- **Dolor:** elige un punto gatillo para ver a qué zonas manda el dolor, o toca donde duele para ver de qué músculos puede venir.
- **Nervios:** elige un nervio o una raíz para ver qué músculos fallan, qué piel se duerme y cómo se comprueba, o toca dónde se te duerme. Cada ficha lleva sus fuentes.
- **Exploración:** 66 pruebas, 26 movimientos para medir la fuerza y 36 puntos para palpar. La figura se coloca en su postura y se ven las manos de quien explora. De cada prueba se dice cuánto te puedes fiar.
- **Lesiones:** 58 lesiones frecuentes, del hombro al pie. Se ve qué se rompe y se explica cómo pasa, qué se nota, cómo se comprueba y qué se suele hacer.
- **Bisturí:** quita lo que toques para ver qué hay debajo.
- **Examen:** diez preguntas de la zona que elijas sobre nombres, nervios, inserciones y movimientos. Las que fallas vuelven a salir y se guardan en tu navegador para otro día.
- **Compartir:** el botón de la flecha manda un enlace que abre el atlas justo como lo estás viendo.
- **Sin conexión:** después de abrirlo una vez, funciona aunque no haya internet. En el móvil se puede poner en la pantalla de inicio, como una app.

## Cambiar cosas

La web se actualiza sola unos minutos después de cada cambio en este repositorio. Quien ya tuviera el atlas guardado ve la versión nueva la próxima vez que lo abre con conexión.

| Qué                                            | Dónde                                                                                                 |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Un texto                                       | `datos/contenido.json`: busca la frase y cámbiala sin quitar las comillas                             |
| Los colores de la página                       | `estilo.css`, en las primeras líneas                                                                  |
| Las capas que se ven al entrar                 | `js/app.js`: busca `['huesos', 'musculos', 'sentidos'].includes`                                      |
| Las vistas preparadas                          | `js/app.js`: busca `const VISTAS`                                                                     |
| Las láminas                                    | `js/laminas.js`; la miniatura de cada una está en `laminas/` con el mismo nombre que su `id`          |
| Los movimientos y los músculos que se iluminan | `js/movimientos.js`                                                                                   |
| Los puntos gatillo y las zonas de dolor        | `js/dolor.js`                                                                                         |
| Las lesiones de nervios                        | `js/nervios.js`; las fuentes que citan sus fichas están en `js/fuentes.js`                            |
| La exploración: pruebas, fuerza y palpación    | `js/pruebas.js`, `js/fuerza.js` y `js/palpacion.js`; las posturas que se repiten, en `js/posturas.js` |
| Las lesiones frecuentes                        | `js/lesiones.js`                                                                                      |
| Qué pregunta el examen                         | `js/examen.js`; las respuestas salen de los textos de `datos/contenido.json`                          |
| Qué recuerda el enlace al compartir            | `js/enlace.js` dice cómo se escribe y `js/compartir.js`, qué se mira y cómo se abre                   |
| La imagen que sale al mandar el enlace         | `img/portada.jpg`                                                                                     |
| La copia para usarlo sin conexión              | `js/copia.js` la guarda y `sin-conexion.js` decide cuándo se usa; al principio dice cómo quitarla     |
| Los créditos y la bibliografía                 | `index.html`, al final                                                                                |

Al principio de `js/laminas.js`, `js/movimientos.js`, `js/dolor.js`, `js/nervios.js`, `js/pruebas.js`, `js/lesiones.js`, `js/fuentes.js` y `js/examen.js` se explica qué es cada dato.

Para probarlo en tu ordenador, abre un terminal en esta carpeta, ejecuta `python3 -m http.server` y entra en <http://localhost:8000>. Con doble clic en `index.html` no funciona.

## Licencias

El cuerpo es una adaptación de modelos libres y se comparte con licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es). Se han aligerado las mallas, se ha añadido un esqueleto articulado y se han revisado los nombres en español.

- BodyParts3D, The Database Center for Life Science, [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en)
- [Z-Anatomy](https://www.z-anatomy.com/), The open source atlas of anatomy, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es), con los archivos que publica [Lluís Vinent Juanico](https://github.com/LluisV/Z-Anatomy)
- «Brainder» y «White matter», University of Washington
- «Cranial Nerves and Foramina», University of Dundee, CAHID, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es)
- «Anatomy of the Inner Ear», University of Dundee School of Medicine, [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es)
- «Kidney», lissiecowley, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.es)

El oído interno y el riñón no permiten el uso comercial.

Los tipos de letra, Instrument Sans y Newsreader, llevan la licencia SIL Open Font License, que está en `tipos/`.

Los textos son para estudiar. Están escritos a partir de las fuentes que se citan, no los ha revisado un profesional sanitario y no sustituyen su opinión.
