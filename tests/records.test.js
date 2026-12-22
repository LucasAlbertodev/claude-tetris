'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const createRecords = require('../records.js');

const KEY = 'tetris-records';

function fakeStorage(initial) {
  const map = new Map(initial === undefined ? [] : [[KEY, initial]]);
  return {
    map,
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
  };
}

const EMPTY = { top: [], bestCombo: 0, maxLines: 0 };
const scores = records => records.data().top.map(e => e.score);
const names = records => records.data().top.map(e => e.name);

test('sin datos guardados empieza vacío', () => {
  assert.deepEqual(createRecords(fakeStorage()).data(), EMPTY);
});

test('los datos corruptos se descartan sin lanzar', () => {
  for (const raw of ['{', 'null', '7', '"x"', '[]', '{"top":5,"bestCombo":-1,"maxLines":"9"}']) {
    assert.deepEqual(createRecords(fakeStorage(raw)).data(), EMPTY, raw);
  }
});

test('solo sobreviven las entradas válidas, ordenadas, saneadas y recortadas a 5', () => {
  const top = [
    null, 3, { name: 'sin puntos' }, { name: 'cero', score: 0 }, { name: 'texto', score: '50' },
    { name: 'a', score: 10 }, { name: '  nombre demasiado largo  ', score: 60 }, { score: 20 },
    { name: 'd', score: 40 }, { name: 'e', score: 30 }, { name: 'f', score: 50 },
  ];
  const records = createRecords(fakeStorage(JSON.stringify({ top, bestCombo: 3, maxLines: 12 })));
  assert.deepEqual(scores(records), [60, 50, 40, 30, 20]);
  assert.deepEqual(names(records), ['nombre demas', 'f', 'd', 'e', 'Anónimo']);
  assert.equal(records.data().bestCombo, 3);
  assert.equal(records.data().maxLines, 12);
});

test('una puntuación de 0 nunca entra', () => {
  const records = createRecords(fakeStorage());
  assert.equal(records.qualifies(0), false);
  assert.equal(records.add('a', 0), -1);
  assert.deepEqual(records.data().top, []);
});

test('con la tabla llena hay que superar la quinta, y la sexta expulsa a la más baja', () => {
  const records = createRecords(fakeStorage());
  [50, 40, 30, 20, 10].forEach(score => records.add('x', score));
  assert.equal(records.qualifies(10), false);
  assert.equal(records.qualifies(11), true);
  assert.equal(records.add('nuevo', 35), 2);
  assert.deepEqual(scores(records), [50, 40, 35, 30, 20]);
});

test('en un empate la entrada anterior queda por delante', () => {
  const records = createRecords(fakeStorage());
  records.add('primero', 100);
  assert.equal(records.add('segundo', 100), 1);
  assert.deepEqual(names(records), ['primero', 'segundo']);
});

test('preview muestra la posición sin guardar', () => {
  const storage = fakeStorage();
  const records = createRecords(storage);
  records.add('a', 100);
  const preview = records.preview(200);
  assert.equal(preview.index, 0);
  assert.deepEqual(preview.top.map(e => e.score), [200, 100]);
  assert.deepEqual(scores(records), [100]);
});

test('el nombre se recorta a 12 caracteres sin partir emojis y por defecto es Anónimo', () => {
  const records = createRecords(fakeStorage());
  records.add('   ', 3);
  records.add('  <b>x</b>  ', 2);
  records.add('😀'.repeat(13), 1);
  assert.deepEqual(names(records), ['Anónimo', '<b>x</b>', '😀'.repeat(12)]);
});

test('las entradas y los máximos persisten', () => {
  const storage = fakeStorage();
  const records = createRecords(storage);
  records.add('a', 100);
  records.updateBests({ combo: 4, lines: 20 });
  records.updateBests({ combo: 2, lines: 25 });
  assert.deepEqual(createRecords(storage).data(), {
    top: [{ name: 'a', score: 100 }], bestCombo: 4, maxLines: 25,
  });
});

test('no pisa lo guardado por otra pestaña', () => {
  const storage = fakeStorage();
  const first = createRecords(storage);
  const second = createRecords(storage);
  first.add('a', 100);
  second.add('b', 50);
  assert.deepEqual(names(createRecords(storage)), ['a', 'b']);
});

test('reset borra todo', () => {
  const storage = fakeStorage();
  const records = createRecords(storage);
  records.add('a', 100);
  records.updateBests({ combo: 4, lines: 20 });
  records.reset();
  assert.deepEqual(records.data(), EMPTY);
  assert.deepEqual(createRecords(storage).data(), EMPTY);
});

test('sin almacenamiento, o si falla, conserva los datos en memoria', () => {
  const fail = () => { throw new Error('denegado'); };
  const quota = { ...fakeStorage(), setItem: fail };
  for (const storage of [undefined, null, {}, { getItem: fail, setItem: fail, removeItem: fail }, quota]) {
    const records = createRecords(storage);
    records.add('a', 100);
    records.add('b', 50);
    records.updateBests({ combo: 1, lines: 2 });
    assert.deepEqual(scores(records), [100, 50]);
    assert.equal(records.data().maxLines, 2);
    records.reset();
    assert.deepEqual(records.data(), EMPTY);
  }
});

test('data() devuelve una copia', () => {
  const records = createRecords(fakeStorage());
  records.add('a', 100);
  records.data().top[0].name = 'otro';
  assert.deepEqual(names(records), ['a']);
});
