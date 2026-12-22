'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Skins = require('../skins.js');

const IDS = ['retro', 'neon', 'pastel', 'pixel'];
const STATE = ['globalAlpha', 'shadowBlur', 'shadowColor', 'fillStyle', 'strokeStyle', 'lineWidth'];

// Contexto 2D falso: registra cada operación con el estado vigente.
function fakeContext(sprites = []) {
  const stack = [];
  const ctx = { globalAlpha: 1, shadowBlur: 0, shadowColor: 'none', fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, ops: [] };
  const snapshot = () => Object.fromEntries(STATE.map(key => [key, ctx[key]]));
  ctx.save = () => stack.push(snapshot());
  ctx.restore = () => Object.assign(ctx, stack.pop());
  for (const name of ['fillRect', 'strokeRect', 'drawImage', 'beginPath', 'moveTo', 'arcTo', 'closePath', 'fill', 'stroke']) {
    ctx[name] = (...args) => ctx.ops.push({ name, args, ...snapshot() });
  }
  ctx.canvas = {
    ownerDocument: {
      createElement() {
        const sprite = { width: 0, height: 0 };
        sprite.context = fakeContext(sprites);
        sprite.getContext = () => sprite.context;
        sprites.push(sprite);
        return sprite;
      },
    },
  };
  return ctx;
}

test('hay cuatro skins y cada una se resuelve por su id', () => {
  assert.deepEqual(Skins.ids, IDS);
  for (const id of IDS) assert.equal(Skins.get(id).id, id);
});

test('un id desconocido guardado cae en retro', () => {
  for (const id of [null, undefined, '', 'vaporwave', 'toString', '__proto__', 'RETRO']) {
    assert.equal(Skins.get(id).id, 'retro', String(id));
  }
});

test('cada skin tiene el índice 0 vacío y 8 colores distintos', () => {
  for (const id of IDS) {
    const { colors } = Skins.get(id);
    assert.equal(colors.length, 9, id);
    assert.equal(colors[0], null, id);
    assert.equal(new Set(colors.slice(1)).size, 8, id);
  }
});

test('retro dibuja igual que antes: relleno plano y brillo superior', () => {
  const { colors, drawBlock } = Skins.get('retro');
  assert.deepEqual(colors.slice(1), ['#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#90caf9', '#ffb74d', '#90a4ae']);
  const ctx = fakeContext();
  drawBlock(ctx, 2, 3, colors[1], 30, 0.2);
  assert.deepEqual(ctx.ops.map(op => [op.name, op.args, op.fillStyle, op.globalAlpha, op.shadowBlur]), [
    ['fillRect', [61, 91, 28, 28], '#4dd0e1', 0.2, 0],
    ['fillRect', [61, 91, 28, 4], 'rgba(255,255,255,0.12)', 0.2, 0],
  ]);
});

test('cada función de dibujo restaura el estado del canvas', () => {
  for (const id of IDS) {
    const { colors, drawBlock } = Skins.get(id);
    for (const alpha of [1, 0.2]) {
      const ctx = fakeContext();
      drawBlock(ctx, 0, 0, colors[1], 30, alpha);
      assert.ok(ctx.ops.length > 0, id);
      assert.equal(ctx.globalAlpha, 1, id);
      assert.equal(ctx.shadowBlur, 0, id);
      assert.equal(ctx.shadowColor, 'none', id);
    }
  }
});

test('la pieza fantasma se dibuja distinta de la real en todas las skins', () => {
  for (const id of IDS) {
    const { colors, drawBlock } = Skins.get(id);
    const solid = fakeContext();
    const ghost = fakeContext();
    drawBlock(solid, 0, 0, colors[2], 30, 1);
    drawBlock(ghost, 0, 0, colors[2], 30, 0.2);
    assert.notDeepEqual(ghost.ops, solid.ops, id);
    assert.ok(ghost.ops.every(op => op.shadowBlur === 0 && op.name !== 'drawImage'), id);
  }
});

test('neon usa shadowBlur una sola vez por color, no en cada bloque', () => {
  const { colors, drawBlock } = Skins.get('neon');
  const sprites = [];
  const ctx = fakeContext(sprites);
  for (let x = 0; x < 10; x++) drawBlock(ctx, x, 19, colors[3], 30, 1);
  assert.equal(sprites.length, 1);
  assert.ok(sprites[0].context.ops.some(op => op.shadowBlur > 0 && op.shadowColor === colors[3]));
  assert.equal(ctx.ops.filter(op => op.name === 'drawImage').length, 10);
  assert.ok(ctx.ops.every(op => op.shadowBlur === 0));
});
