# Tetris

Implementación del clásico **Tetris** en JavaScript vanilla, usando HTML5 Canvas y CSS. Sin dependencias externas, sin frameworks, sin proceso de build: solo abrir y jugar.

![Tech](https://img.shields.io/badge/HTML5-Canvas-orange)
![Tech](https://img.shields.io/badge/CSS3-blueviolet)
![Tech](https://img.shields.io/badge/JavaScript-Vanilla-yellow)

---

## Tabla de contenidos

- [Tetris](#tetris)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [Qué hace el proyecto](#qué-hace-el-proyecto)
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `game.js`](#3-gamejs)
    - [4. `scoring.js`](#4-scoringjs)
    - [5. `feedback.js`](#5-feedbackjs)
    - [Flujo del juego](#flujo-del-juego)
  - [Récords](#récords)
  - [Tests](#tests)
  - [Tecnologías](#tecnologías)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Personalización](#personalización)
  - [Licencia](#licencia)

---

## Qué hace el proyecto

Es una versión jugable del Tetris clásico con todas las mecánicas que esperarías:

- Tablero de **10 × 20** celdas.
- Las **7 piezas estándar** (I, O, T, S, Z, J, L) con colores diferenciados.
- Una pieza especial, la **tuerca**: un anillo de 3 × 3 con el centro vacío que aparece rara vez (5 %). El hueco solo se puede rellenar después de eliminar la fila que lo cubre.
- **Rotación** con _wall kicks_ básicos (pequeños desplazamientos para que la pieza pueda rotar pegada a la pared).
- **Soft drop** (bajada acelerada) y **hard drop** (caída instantánea).
- **Pieza fantasma** (_ghost piece_): muestra dónde aterrizará la pieza actual.
- **Vista previa** de la siguiente pieza.
- **Sistema de puntuación** clásico de Tetris (100 / 300 / 500 / 800 multiplicado por nivel).
- **Combos** con multiplicador progresivo y bonus por **T-spin**, **B2B Tetris** y **Perfect Clear**, con mensajes y sonidos propios.
- **Niveles** que aumentan cada 10 líneas y aceleran la caída.
- **Pausa** y **Game Over** con opción de reinicio.

---

## Cómo ejecutar el juego

No hay nada que instalar ni compilar. Tienes dos opciones:

### Opción 1: abrir el archivo directamente

```bash
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

### Opción 2: servidor local (recomendado)

Cualquier servidor estático funciona. Algunos ejemplos:

```bash
# Con Python 3
python3 -m http.server 8000

# Con Node.js (npx)
npx serve .

# Con PHP
php -S localhost:8000
```

Después abre `http://localhost:8000` en el navegador.

---

## Controles

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| `←` / `→` | Mover la pieza horizontalmente    |
| `↑` o `X` | Rotar la pieza en sentido horario |
| `↓`       | Soft drop (bajar más rápido)      |
| `Espacio` | Hard drop (caída instantánea)     |
| `P`       | Pausar / reanudar                 |

---

## Cómo funciona

El juego se compone de cinco archivos que cooperan:

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles donde se renderiza el tablero.
- Un panel lateral con `SCORE`, `LINES`, `LEVEL`, vista de la siguiente pieza y la lista de controles.
- Un overlay para los estados **PAUSA** y **GAME OVER**.

### 2. `style.css`

Aporta el aspecto visual con estética _dark / retro arcade_: fondo oscuro, tipografía monoespaciada para los marcadores y _backdrop blur_ en los overlays.

### 3. `game.js`

Contiene el tablero, las piezas, el bucle y la entrada del jugador. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color (1–8) que identifica la pieza.
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): recorre el tablero de abajo hacia arriba; cada fila completa se elimina y se inserta una vacía en la cima.
- **Puntuación**: al fijar una pieza, `lockPiece` pasa los hechos de la jugada a `scoring.js` y aplica el resultado. Aparte, el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Nivel y velocidad**: el nivel sube cada 10 líneas; la velocidad de caída se calcula como `max(100, 1000 − (level − 1) × 90)` milisegundos.
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y la dibuja con `globalAlpha = 0.2`.

### 4. `scoring.js`

Módulo puro con todas las reglas de puntuación por limpieza:

```
total = base × multiplicador + T-spin + B2B + Perfect Clear
```

| Componente     | Valor                                                                      |
| -------------- | -------------------------------------------------------------------------- |
| Base           | `[0, 100, 300, 500, 800][líneas] × nivel`                                  |
| Multiplicador  | Limpiezas consecutivas: la 1.ª vale `x1`, la 2.ª `x2`, la 3.ª `x3`… sin tope |
| T-spin         | `400 × líneas × nivel`, solo si limpia líneas                              |
| B2B Tetris     | `400 × nivel`, desde el segundo Tetris de la cadena                        |
| Perfect Clear  | `1000 × nivel`, si el tablero queda vacío                                  |

- El multiplicador afecta **solo a la base**. Los bonus se acumulan entre sí y se suman una única vez.
- Se usa el nivel **previo** a la limpieza.
- Una pieza que no limpia líneas reinicia el combo, pero **no** rompe la cadena B2B. Una limpieza de 1 a 3 líneas sí la rompe, aunque sea T-spin.
- Hay T-spin cuando la última acción de una T fue un giro y al menos 3 de las 4 esquinas alrededor de su centro están ocupadas (paredes y suelo cuentan). No se distinguen los _mini_ T-spins.

### 5. `feedback.js`

Convierte los eventos de `scoring.js` en mensajes sobre el tablero y sonidos sintetizados con Web Audio. No contiene reglas de puntuación, y si el DOM o el audio fallan el juego continúa.

### Flujo del juego

```
init()
  ├─ createBoard()                  → matriz vacía
  ├─ next = randomPiece()
  ├─ spawn()                        → mueve next a current y genera nueva next
  └─ requestAnimationFrame(loop)
        ↓
   loop(timestamp)
     ├─ acumula dt
     ├─ si dt ≥ dropInterval → baja la pieza o llama a lockPiece()
     ├─ draw()  (grid + tablero + ghost + pieza actual)
     └─ requestAnimationFrame(loop)

   keydown → mover / rotar / soft-drop / hard-drop / pausa
```

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()` y se muestra el overlay de **Game Over**.

---

## Récords

El juego arranca en una pantalla de inicio con la tabla de récords: pulsa **Jugar** para empezar.

| Dato            | Regla                                                             |
| --------------- | ----------------------------------------------------------------- |
| Top 5           | Si la puntuación entra, al terminar puedes guardarla con tu nombre |
| Nombre          | Máximo 12 caracteres; si reinicias sin guardar, queda como `Anónimo` |
| Mejor combo     | Máximo de limpiezas consecutivas, aunque la partida no entre       |
| Líneas máximas  | Más líneas completadas en una sola partida                         |
| Borrar récords  | Elimina todo; pide un segundo clic para confirmar                  |

Los datos se guardan en `localStorage`, dentro de este navegador. Si no está disponible, solo duran hasta recargar la página. La lógica está en `records.js`.

---

## Tests

Las reglas de puntuación y el feedback se prueban con el _runner_ integrado de Node.js, sin instalar nada:

```bash
node --test
```

---

## Tecnologías

- **HTML5** — marcado y dos elementos `<canvas>` (tablero y vista previa).
- **CSS3** — _flexbox_, variables de color, `backdrop-filter` y `box-shadow`.
- **JavaScript (ES6+) vanilla** — `const`/`let`, _arrow functions_, _spread operator_, `Array.from`, _template literals_…
- **Canvas 2D API** — para todo el renderizado del juego.
- **Web Audio API** — para los efectos de sonido, sin archivos de audio.
- **`requestAnimationFrame`** — para el bucle de juego sincronizado con el navegador.

**Sin dependencias.** No hay `package.json`, ni bundler, ni transpilador.

---

## Estructura del proyecto

```
03-tetris/
├── index.html      # Estructura del DOM y canvas
├── style.css       # Estilos del juego (dark theme)
├── game.js         # Tablero, piezas, bucle y controles
├── scoring.js      # Reglas de puntuación (módulo puro)
├── feedback.js     # Mensajes y sonidos
├── records.js      # Récords locales (localStorage)
├── tests/          # Tests con node --test
└── README.md
```

---

## Personalización

Algunos parámetros fáciles de tunear en `game.js`:

| Constante      | Significado                              | Por defecto           |
| -------------- | ---------------------------------------- | --------------------- |
| `COLS`         | Columnas del tablero                     | `10`                  |
| `ROWS`         | Filas del tablero                        | `20`                  |
| `BLOCK`        | Tamaño en píxeles de cada celda          | `30`                  |
| `COLORS`       | Paleta de colores por tipo de pieza      | 8 colores             |
| `NUT_CHANCE`   | Probabilidad de que salga la tuerca      | `0.05`                |
| `dropInterval` | Velocidad inicial de caída en ms         | `1000`                |

Las constantes de puntuación (`LINE_SCORES`, `T_SPIN_BONUS`, `B2B_BONUS` y `PERFECT_CLEAR_BONUS`) están en `scoring.js`.

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`).

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
