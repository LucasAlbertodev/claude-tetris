'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring.js');
const createFeedback = require('../feedback.js');

function fakeRoot() {
  const root = {
    children: [],
    appendChild(el) { root.children.push(el); },
    replaceChildren() { root.children = []; },
    ownerDocument: {
      createElement: () => ({
        className: '',
        textContent: '',
        addEventListener(type, fn) { this['on' + type] = fn; },
        remove() { root.children = root.children.filter(el => el !== this); },
      }),
    },
  };
  return root;
}

function fakeAudio(state = 'running') {
  const notes = [];
  const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  class FakeAudioContext {
    constructor() { this.state = state; this.currentTime = 0; this.destination = {}; }
    resume() { return Promise.reject(new Error('bloqueado')); }
    createOscillator() {
      const note = { frequency: { value: 0 }, connect() {}, start(at) { note.at = at; }, stop() {} };
      notes.push(note);
      return note;
    }
    createGain() { return { gain: param(), connect() {} }; }
  }
  return { FakeAudioContext, notes };
}

const ALL = [
  { type: 'combo', count: 3, multiplier: 3 },
  { type: 't-spin', points: 400 },
  { type: 'b2b-tetris', points: 400 },
  { type: 'perfect-clear', points: 1000 },
];

test('10. los eventos del calculo llegan a la vista y al audio', () => {
  const { events } = Scoring.resolvePlay(
    { lines: 4, level: 1, tSpin: true, boardEmpty: true },
    { combo: 1, tetrisChain: 1 },
  );
  const root = fakeRoot();
  const { FakeAudioContext, notes } = fakeAudio();
  createFeedback({ root, AudioContextClass: FakeAudioContext }).handle(events);
  assert.deepEqual(root.children.map(el => el.textContent), [
    'COMBO ×2', 'T-SPIN', 'B2B TETRIS', 'PERFECT CLEAR',
  ]);
  assert.ok(notes.length >= events.length);
});

test('cada evento tiene un sonido distinto', () => {
  const melodies = ALL.map(event => {
    const { FakeAudioContext, notes } = fakeAudio();
    createFeedback({ root: fakeRoot(), AudioContextClass: FakeAudioContext }).handle([event]);
    assert.ok(notes.length > 0);
    return notes.map(n => n.frequency.value).join();
  });
  assert.equal(new Set(melodies).size, ALL.length);
});

test('los mensajes se retiran al terminar la animacion y con clear()', () => {
  const root = fakeRoot();
  const feedback = createFeedback({ root });
  feedback.handle(ALL);
  root.children[0].onanimationend();
  assert.equal(root.children.length, 3);
  feedback.clear();
  assert.equal(root.children.length, 0);
});

test('sin vista ni audio no falla', () => {
  const feedback = createFeedback({ root: null, AudioContextClass: undefined });
  assert.doesNotThrow(() => { feedback.handle(ALL); feedback.clear(); });
});

test('un fallo visual no impide el sonido, ni al reves', () => {
  const { FakeAudioContext, notes } = fakeAudio();
  const brokenRoot = {
    ownerDocument: { createElement() { throw new Error('DOM'); } },
    replaceChildren() { throw new Error('DOM'); },
  };
  const visualFails = createFeedback({ root: brokenRoot, AudioContextClass: FakeAudioContext });
  assert.doesNotThrow(() => { visualFails.handle(ALL); visualFails.clear(); });
  assert.ok(notes.length > 0);

  const root = fakeRoot();
  class BrokenAudio { constructor() { throw new Error('audio'); } }
  assert.doesNotThrow(() => createFeedback({ root, AudioContextClass: BrokenAudio }).handle(ALL));
  assert.equal(root.children.length, ALL.length);
});

test('con el audio suspendido no encola sonidos ni deja promesas sin capturar', async () => {
  const { FakeAudioContext, notes } = fakeAudio('suspended');
  createFeedback({ root: fakeRoot(), AudioContextClass: FakeAudioContext }).handle(ALL);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(notes.length, 0);
});
