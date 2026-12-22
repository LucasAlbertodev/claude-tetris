'use strict';

/*
 * Reglas de puntuación. Módulo puro: recibe los hechos de una jugada y devuelve
 * los puntos, el nuevo estado y los eventos de feedback. No conoce el DOM ni el audio.
 *
 *   total = base × multiplicador + T-spin + B2B + Perfect Clear
 *
 * - El multiplicador es el número de limpiezas consecutivas: la 1.ª vale x1 y el
 *   primer multiplicador real (x2) se aplica en la 2.ª. No tiene tope.
 * - El multiplicador solo afecta a la base; cada bonus se suma una única vez.
 * - Un turno sin limpieza reinicia el combo, pero conserva la cadena B2B.
 * - Una limpieza de 1 a 3 líneas rompe la cadena B2B, aunque sea T-spin.
 */
const Scoring = (() => {
  const LINE_SCORES = [0, 100, 300, 500, 800];
  const T_SPIN_BONUS = 400; // por línea y nivel
  const B2B_BONUS = 400; // por nivel, desde el 2.º Tetris de la cadena
  const PERFECT_CLEAR_BONUS = 1000; // por nivel

  const T_PIECE = 3; // índice de la T en PIECES
  const TETRIS_LINES = 4;

  function initialState() {
    return { combo: 0, tetrisChain: 0 };
  }

  function resolvePlay({ lines, level, tSpin, boardEmpty }, state) {
    if (!lines) {
      return {
        basePoints: 0,
        bonuses: [],
        multiplier: 1,
        total: 0,
        state: { combo: 0, tetrisChain: state.tetrisChain },
        events: [],
      };
    }

    const combo = state.combo + 1;
    const tetrisChain = lines === TETRIS_LINES ? state.tetrisChain + 1 : 0;
    const multiplier = combo;
    const basePoints = LINE_SCORES[lines] * level;

    const bonuses = [];
    if (tSpin) bonuses.push({ type: 't-spin', points: T_SPIN_BONUS * lines * level });
    if (tetrisChain >= 2) bonuses.push({ type: 'b2b-tetris', points: B2B_BONUS * level });
    if (boardEmpty) bonuses.push({ type: 'perfect-clear', points: PERFECT_CLEAR_BONUS * level });

    const events = bonuses.map(bonus => ({ ...bonus }));
    if (combo >= 2) events.unshift({ type: 'combo', count: combo, multiplier });

    return {
      basePoints,
      bonuses,
      multiplier,
      total: bonuses.reduce((sum, bonus) => sum + bonus.points, basePoints * multiplier),
      state: { combo, tetrisChain },
      events,
    };
  }

  // Regla de las 3 esquinas alrededor del centro de la T, antes de fijarla.
  function isTSpin({ board, type, x, y, lastActionWasRotation }) {
    if (type !== T_PIECE || !lastActionWasRotation) return false;
    const corners = [[y, x], [y, x + 2], [y + 2, x], [y + 2, x + 2]];
    const occupied = corners.filter(([r, c]) => {
      if (c < 0 || c >= board[0].length || r >= board.length) return true; // paredes y suelo
      return r >= 0 && board[r][c] !== 0;
    });
    return occupied.length >= 3;
  }

  function levelFor(lines, startLevel) {
    return startLevel + Math.floor(lines / 10);
  }

  // Milisegundos entre caídas por gravedad.
  function dropIntervalFor(level) {
    return Math.max(100, 1000 - (level - 1) * 90);
  }

  return { initialState, resolvePlay, isTSpin, levelFor, dropIntervalFor };
})();

if (typeof module !== 'undefined') module.exports = Scoring;
