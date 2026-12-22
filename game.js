'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - pale blue
  '#ffb74d', // L - orange
  '#90a4ae', // Tuerca - steel gray
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // Tuerca (hueco vacío en el centro)
];

const NUT = 8;
const NUT_CHANCE = 0.05; // probabilidad de que salga la tuerca

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const startScreen = document.getElementById('start-screen');
const playBtn = document.getElementById('play-btn');
const overlayRecords = document.getElementById('overlay-records');
const recordMsg = document.getElementById('record-msg');
const recordForm = document.getElementById('record-form');
const recordName = document.getElementById('record-name');
const resetRecordsBtns = document.querySelectorAll('.records-reset');
const records = createRecords(getStorage());
const restartBtn = document.getElementById('restart-btn');
const themeSwitch = document.getElementById('theme-switch');
let gridColor = '#22222e';

const feedback = createFeedback({
  root: document.getElementById('feedback'),
  AudioContextClass: window.AudioContext || window.webkitAudioContext,
});

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let scoringState, lastActionWasRotation;
let started = false, pendingScore = null, savedIndex = -1;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.random() < NUT_CHANCE ? NUT : Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      lastActionWasRotation = true;
      return;
    }
  }
}

function moveHorizontal(dx) {
  if (collide(current.shape, current.x + dx, current.y)) return;
  current.x += dx;
  lastActionWasRotation = false;
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  return cleared;
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  if (gy !== current.y) lastActionWasRotation = false;
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    lastActionWasRotation = false;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  const tSpin = Scoring.isTSpin({ ...current, board, lastActionWasRotation });
  merge();
  const cleared = clearLines();
  const play = Scoring.resolvePlay({
    lines: cleared,
    level, // nivel previo a la limpieza
    tSpin,
    boardEmpty: board.every(row => row.every(v => v === 0)),
  }, scoringState);
  scoringState = play.state;
  if (cleared) records.updateBests({ combo: scoringState.combo, lines: lines + cleared }); // cuentan aunque la partida se abandone
  if (cleared) {
    score += play.total;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
  feedback.handle(play.events);
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  lastActionWasRotation = false;
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
  showGameRecords();
}

// Leer window.localStorage ya puede lanzar si el navegador lo bloquea.
function getStorage() {
  try { return window.localStorage; } catch (e) { return null; }
}

function renderRecords() {
  const data = records.data();
  const preview = pendingScore === null ? null : records.preview(pendingScore);
  const top = preview ? preview.top : data.top;
  const current = preview ? preview.index : savedIndex;

  document.querySelectorAll('.records-list').forEach(list => {
    const rows = top.map((entry, i) => {
      const row = document.createElement('li');
      if (i === current && list.closest('#overlay')) row.classList.add('current');
      const name = document.createElement('span');
      name.textContent = `${i + 1}. ${entry.name}`;
      const points = document.createElement('span');
      points.textContent = entry.score.toLocaleString();
      row.append(name, points);
      return row;
    });
    if (!rows.length) {
      const row = document.createElement('li');
      row.textContent = 'Aún no hay récords';
      rows.push(row);
    }
    list.replaceChildren(...rows);
  });

  document.querySelectorAll('.records-bests').forEach(el => {
    el.textContent = `Mejor combo: ${data.bestCombo} · Líneas máximas: ${data.maxLines}`;
  });

  recordForm.classList.toggle('hidden', pendingScore === null);
  if (pendingScore !== null) recordMsg.textContent = '¡Entraste en el top 5!';
  else recordMsg.textContent = savedIndex === -1 ? '' : '¡Récord guardado!';
}

function disarmReset() {
  resetRecordsBtns.forEach(btn => {
    delete btn.dataset.armed;
    btn.textContent = 'Borrar récords';
  });
}

function showGameRecords() {
  pendingScore = records.qualifies(score) ? score : null;
  savedIndex = -1;
  recordName.value = '';
  disarmReset();
  renderRecords();
  overlayRecords.classList.remove('hidden');
  if (pendingScore !== null) recordName.focus({ preventScroll: true });
}

function savePendingRecord(name) {
  if (pendingScore === null) return;
  savedIndex = records.add(name, pendingScore);
  pendingScore = null;
}

function closeGameRecords() {
  savePendingRecord();
  savedIndex = -1;
  overlayRecords.classList.add('hidden');
}

// El primer clic pide confirmación y el segundo borra.
function onResetClick(btn) {
  if (!btn.dataset.armed) {
    disarmReset();
    btn.dataset.armed = 'true';
    btn.textContent = '¿Seguro? Pulsa otra vez';
    return;
  }
  records.reset();
  savedIndex = -1;
  disarmReset();
  renderRecords();
}

function startGame() {
  started = true;
  startScreen.classList.add('hidden');
  disarmReset();
  playBtn.blur(); // evita que Espacio vuelva a activar el botón
  init();
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    overlay.classList.add('hidden');
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      lastActionWasRotation = false;
    } else {
      lockPiece();
    }
  }
  draw();
  // lockPiece() puede terminar la partida en este mismo frame
  if (!gameOver) animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  scoringState = Scoring.initialState();
  closeGameRecords(); // antes de empezar, guarda como Anónimo lo que quede pendiente
  feedback.clear();
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (!started) return;
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      moveHorizontal(-1);
      break;
    case 'ArrowRight':
      moveHorizontal(1);
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

function setTheme(theme) {
  const light = theme === 'light';
  if (light) document.documentElement.dataset.theme = 'light';
  else delete document.documentElement.dataset.theme;
  themeSwitch.setAttribute('aria-checked', light);
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim();
  try { localStorage.setItem('theme', light ? 'light' : 'dark'); } catch (e) {}
  draw(); // refresca el tablero también en pausa / game over
}

themeSwitch.addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  themeSwitch.blur(); // evita que Espacio vuelva a activar el switch
});

playBtn.addEventListener('click', startGame);

recordForm.addEventListener('submit', e => {
  e.preventDefault();
  savePendingRecord(recordName.value);
  renderRecords();
  // otra pestaña pudo llenar la tabla mientras se escribía el nombre
  if (savedIndex === -1) recordMsg.textContent = 'Tu puntuación ya no entra en el top 5';
});

// Recargar o cerrar la pestaña no debe perder un récord sin guardar.
window.addEventListener('pagehide', () => {
  savePendingRecord();
  renderRecords();
});

recordName.addEventListener('keydown', e => {
  e.stopPropagation(); // escribir el nombre no debe activar controles del juego
  // una tecla que seguía pulsada al terminar la partida no debe escribir en el campo
  if (e.repeat && !recordName.value) e.preventDefault();
});

resetRecordsBtns.forEach(btn => {
  btn.addEventListener('click', () => onResetClick(btn));
  btn.addEventListener('blur', disarmReset);
});

// Se prepara un tablero para poder dibujarlo, pero el juego no corre hasta pulsar Jugar.
init();
cancelAnimationFrame(animId);
renderRecords();
let savedTheme = 'dark'; // oscuro por defecto
try { savedTheme = localStorage.getItem('theme') || 'dark'; } catch (e) {}
setTheme(savedTheme);
