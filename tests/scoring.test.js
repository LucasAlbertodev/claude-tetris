'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring.js');

const T = 3;

// Resuelve varias jugadas seguidas encadenando el estado.
function playAll(plays, state = Scoring.initialState()) {
  return plays.map(play => {
    const result = Scoring.resolvePlay({ level: 1, tSpin: false, boardEmpty: false, ...play }, state);
    state = result.state;
    return result;
  });
}

const types = result => result.events.map(e => e.type);

test('1. limpieza aislada: solo puntos base, multiplicador x1 y sin eventos', () => {
  [100, 300, 500, 800].forEach((points, i) => {
    const [result] = playAll([{ lines: i + 1 }]);
    assert.equal(result.basePoints, points);
    assert.equal(result.multiplier, 1);
    assert.deepEqual(result.bonuses, []);
    assert.equal(result.total, points);
    assert.equal(result.state.combo, 1);
    assert.deepEqual(result.events, []);
  });
});

test('los puntos base escalan con el nivel', () => {
  assert.equal(playAll([{ lines: 2, level: 3 }])[0].total, 900);
});

test('2. la segunda limpieza consecutiva aplica el primer multiplicador (x2)', () => {
  const [, second] = playAll([{ lines: 1 }, { lines: 1 }]);
  assert.equal(second.multiplier, 2);
  assert.equal(second.total, 200);
  assert.deepEqual(second.events, [{ type: 'combo', count: 2, multiplier: 2 }]);
});

test('3. el combo escala x2, x3, x4 y no tiene tope', () => {
  const results = playAll(Array.from({ length: 12 }, () => ({ lines: 1 })));
  assert.deepEqual(results.slice(0, 4).map(r => r.multiplier), [1, 2, 3, 4]);
  assert.deepEqual(results.slice(0, 4).map(r => r.total), [100, 200, 300, 400]);
  assert.equal(results[11].multiplier, 12);
});

test('4. un turno sin limpieza reinicia combo y multiplicador', () => {
  const [, , miss, after] = playAll([{ lines: 1 }, { lines: 1 }, { lines: 0 }, { lines: 1 }]);
  assert.equal(miss.total, 0);
  assert.equal(miss.multiplier, 1);
  assert.equal(miss.state.combo, 0);
  assert.deepEqual(miss.events, []);
  assert.equal(after.multiplier, 1);
  assert.equal(after.total, 100);
});

test('5. T-spin con limpieza suma 400 x lineas x nivel', () => {
  const [result] = playAll([{ lines: 2, level: 2, tSpin: true }]);
  assert.deepEqual(result.bonuses, [{ type: 't-spin', points: 1600 }]);
  assert.equal(result.total, 600 + 1600);
  assert.deepEqual(result.events, [{ type: 't-spin', points: 1600 }]);
});

test('T-spin sin limpieza no suma y reinicia el combo', () => {
  const [, result] = playAll([{ lines: 1 }, { lines: 0, tSpin: true }]);
  assert.equal(result.total, 0);
  assert.deepEqual(result.bonuses, []);
  assert.deepEqual(result.events, []);
  assert.equal(result.state.combo, 0);
});

test('6. dos Tetris consecutivos activan B2B', () => {
  const [first, second] = playAll([{ lines: 4 }, { lines: 4 }]);
  assert.deepEqual(first.bonuses, []);
  assert.deepEqual(second.bonuses, [{ type: 'b2b-tetris', points: 400 }]);
  assert.equal(second.total, 800 * 2 + 400);
  assert.deepEqual(types(second), ['combo', 'b2b-tetris']);
});

test('un turno sin limpieza conserva la cadena B2B', () => {
  const [, , result] = playAll([{ lines: 4 }, { lines: 0 }, { lines: 4 }]);
  assert.equal(result.multiplier, 1);
  assert.equal(result.total, 800 + 400);
  assert.deepEqual(types(result), ['b2b-tetris']);
});

test('7. cualquier limpieza de 1 a 3 lineas rompe B2B, tambien con T-spin', () => {
  for (const breaker of [{ lines: 1 }, { lines: 2 }, { lines: 3 }, { lines: 2, tSpin: true }]) {
    const results = playAll([{ lines: 4 }, { lines: 4 }, breaker, { lines: 4 }, { lines: 4 }]);
    assert.equal(results[2].state.tetrisChain, 0);
    assert.deepEqual(results[3].bonuses, []);
    assert.deepEqual(results[4].bonuses, [{ type: 'b2b-tetris', points: 400 }]);
  }
});

test('8. Perfect Clear suma 1000 x nivel solo si hubo limpieza', () => {
  const [result] = playAll([{ lines: 1, level: 2, boardEmpty: true }]);
  assert.deepEqual(result.bonuses, [{ type: 'perfect-clear', points: 2000 }]);
  assert.equal(result.total, 200 + 2000);
  assert.deepEqual(types(result), ['perfect-clear']);
  assert.equal(playAll([{ lines: 0, boardEmpty: true }])[0].total, 0);
});

// T-spin y Tetris no coinciden en una partida real (una T limpia 3 lineas como
// maximo); los hechos son sinteticos para comprobar que nada se duplica.
test('9. combo + T-spin + B2B + Perfect Clear: el multiplicador solo afecta a la base', () => {
  const [result] = playAll(
    [{ lines: 4, tSpin: true, boardEmpty: true }],
    { combo: 1, tetrisChain: 1 },
  );
  assert.equal(result.basePoints, 800);
  assert.equal(result.multiplier, 2);
  assert.deepEqual(result.bonuses, [
    { type: 't-spin', points: 1600 },
    { type: 'b2b-tetris', points: 400 },
    { type: 'perfect-clear', points: 1000 },
  ]);
  assert.equal(result.total, 4600);
  assert.deepEqual(types(result), ['combo', 't-spin', 'b2b-tetris', 'perfect-clear']);
});

test('resolvePlay no muta el estado recibido', () => {
  const state = Object.freeze({ combo: 2, tetrisChain: 1 });
  Scoring.resolvePlay(Object.freeze({ lines: 4, level: 1, tSpin: false, boardEmpty: false }), state);
  assert.deepEqual(state, { combo: 2, tetrisChain: 1 });
});

function boardWith(cells) {
  const board = Array.from({ length: 20 }, () => new Array(10).fill(0));
  for (const [r, c] of cells) board[r][c] = 1;
  return board;
}

test('isTSpin exige una T, giro final y 3 de 4 esquinas ocupadas', () => {
  const three = boardWith([[10, 4], [12, 4], [12, 6]]);
  const play = { board: three, type: T, x: 4, y: 10, lastActionWasRotation: true };
  assert.equal(Scoring.isTSpin(play), true);
  assert.equal(Scoring.isTSpin({ ...play, board: boardWith([[12, 4], [12, 6]]) }), false);
  assert.equal(Scoring.isTSpin({ ...play, lastActionWasRotation: false }), false);
  assert.equal(Scoring.isTSpin({ ...play, type: 8 }), false);
});

test('isTSpin cuenta paredes y suelo como esquinas ocupadas', () => {
  const play = { type: T, lastActionWasRotation: true };
  assert.equal(Scoring.isTSpin({ ...play, board: boardWith([[12, 1]]), x: -1, y: 10 }), true);
  assert.equal(Scoring.isTSpin({ ...play, board: boardWith([[18, 4]]), x: 4, y: 18 }), true);
  assert.equal(Scoring.isTSpin({ ...play, board: boardWith([]), x: 4, y: 18 }), false);
});

test('levelFor: con nivel inicial 1 sube un nivel cada 10 líneas', () => {
  assert.deepEqual([0, 9, 10, 25, 90].map(lines => Scoring.levelFor(lines, 1)), [1, 1, 2, 3, 10]);
});

test('levelFor: las líneas se suman al nivel inicial elegido', () => {
  assert.deepEqual([0, 9, 10, 25].map(lines => Scoring.levelFor(lines, 5)), [5, 5, 6, 7]);
});

test('dropIntervalFor: baja 90 ms por nivel desde 1000 ms, con mínimo de 100 ms', () => {
  assert.deepEqual([1, 2, 5, 10, 11, 12, 30].map(Scoring.dropIntervalFor), [1000, 910, 640, 190, 100, 100, 100]);
});
