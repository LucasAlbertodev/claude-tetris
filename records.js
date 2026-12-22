'use strict';

/*
 * Récords locales: top 5, mejor combo y líneas máximas en una partida.
 * No conoce el DOM. Recibe el objeto de almacenamiento y nunca lanza: si falta o
 * falla, los récords se conservan en memoria mientras dure la página.
 */
const createRecords = (() => {
  const KEY = 'tetris-records';
  const MAX_ENTRIES = 5;
  const MAX_NAME = 12;
  const DEFAULT_NAME = 'Anónimo';

  const emptyData = () => ({ top: [], bestCombo: 0, maxLines: 0 });
  const isCount = value => Number.isInteger(value) && value >= 0;

  function cleanName(name) {
    // Array.from recorta por caracteres y no parte los emojis.
    const text = typeof name === 'string' ? Array.from(name.trim()).slice(0, MAX_NAME).join('').trim() : '';
    return text || DEFAULT_NAME;
  }

  function parse(raw) {
    const data = emptyData();
    let saved;
    try { saved = JSON.parse(raw); } catch (e) { return data; }
    if (!saved || typeof saved !== 'object') return data;
    if (Array.isArray(saved.top)) {
      data.top = saved.top
        .filter(entry => entry && isCount(entry.score) && entry.score > 0)
        .map(entry => ({ name: cleanName(entry.name), score: entry.score }))
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_ENTRIES);
    }
    if (isCount(saved.bestCombo)) data.bestCombo = saved.bestCombo;
    if (isCount(saved.maxLines)) data.maxLines = saved.maxLines;
    return data;
  }

  return function createRecords(storage) {
    let data = emptyData();
    let synced = true; // false si la última escritura falló: manda la memoria

    // Se relee antes de cada operación para no pisar lo guardado en otra pestaña.
    function load() {
      if (!synced) return;
      try { data = parse(storage.getItem(KEY)); } catch (e) {}
    }

    function save() {
      try {
        storage.setItem(KEY, JSON.stringify(data));
        synced = true;
      } catch (e) {
        synced = false;
      }
    }

    function qualifies(score) {
      load();
      if (!(score > 0)) return false;
      return data.top.length < MAX_ENTRIES || score > data.top[MAX_ENTRIES - 1].score;
    }

    // Tabla resultante y posición de la nueva entrada, sin guardar. En empate va detrás.
    function preview(score, name) {
      if (!qualifies(score)) return { top: data.top.map(entry => ({ ...entry })), index: -1 };
      const top = data.top.map(entry => ({ ...entry }));
      let index = top.findIndex(entry => entry.score < score);
      if (index === -1) index = top.length;
      top.splice(index, 0, { name: cleanName(name), score });
      return { top: top.slice(0, MAX_ENTRIES), index };
    }

    function add(name, score) {
      const result = preview(score, name);
      if (result.index !== -1) {
        data.top = result.top;
        save();
      }
      return result.index;
    }

    function updateBests({ combo, lines }) {
      load();
      data.bestCombo = Math.max(data.bestCombo, combo);
      data.maxLines = Math.max(data.maxLines, lines);
      save();
    }

    function reset() {
      data = emptyData();
      try {
        storage.removeItem(KEY);
        synced = true;
      } catch (e) {
        synced = false;
      }
    }

    load();

    return {
      data() {
        load();
        return { ...data, top: data.top.map(entry => ({ ...entry })) };
      },
      qualifies,
      preview,
      add,
      updateBests,
      reset,
    };
  };
})();

if (typeof module !== 'undefined') module.exports = createRecords;
