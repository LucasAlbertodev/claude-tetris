'use strict';

/*
 * Feedback visual y sonoro. Solo traduce eventos de puntuación a mensajes y notas;
 * no contiene reglas de negocio. Cualquier fallo se ignora: el juego debe continuar.
 */
const createFeedback = (() => {
  const LABELS = {
    'combo': event => `COMBO ×${event.multiplier}`,
    't-spin': () => 'T-SPIN',
    'b2b-tetris': () => 'B2B TETRIS',
    'perfect-clear': () => 'PERFECT CLEAR',
  };

  // Frecuencias en Hz; el combo sube de tono con cada eslabón.
  const SOUNDS = {
    'combo': event => {
      const root = 330 * 2 ** (Math.min(event.count - 2, 12) / 12);
      return { wave: 'triangle', notes: [root, root * 1.5] };
    },
    't-spin': () => ({ wave: 'sawtooth', notes: [587, 440, 880] }),
    'b2b-tetris': () => ({ wave: 'square', notes: [392, 392, 784] }),
    'perfect-clear': () => ({ wave: 'sine', notes: [523, 659, 784, 1047] }),
  };

  const NOTE_SECONDS = 0.09;
  const VOLUME = 0.08;
  const MAX_RESUME_DELAY_MS = 300; // un sonido más tardío ya no corresponde a la jugada

  return function createFeedback({ root, AudioContextClass }) {
    let audio = null;

    function show(events) {
      if (!root) return;
      root.replaceChildren(); // los mensajes de la jugada anterior dejan paso a los nuevos
      for (const event of events) {
        const message = root.ownerDocument.createElement('div');
        message.className = `feedback-message feedback-${event.type}`;
        message.textContent = LABELS[event.type](event);
        message.addEventListener('animationend', () => message.remove());
        root.appendChild(message);
      }
    }

    function playNote(frequency, wave, at) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = wave;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(VOLUME, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + NOTE_SECONDS);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(at);
      oscillator.stop(at + NOTE_SECONDS);
    }

    function schedule(events) {
      let at = audio.currentTime;
      for (const event of events) {
        const { wave, notes } = SOUNDS[event.type](event);
        for (const frequency of notes) {
          playNote(frequency, wave, at);
          at += NOTE_SECONDS;
        }
      }
    }

    function play(events) {
      if (!AudioContextClass) return;
      audio ??= new AudioContextClass();
      if (audio.state === 'running') {
        schedule(events);
        return;
      }
      const requestedAt = Date.now();
      audio.resume()
        .then(() => {
          if (Date.now() - requestedAt <= MAX_RESUME_DELAY_MS) schedule(events);
        })
        .catch(() => {});
    }

    return {
      handle(events) {
        if (!events.length) return;
        try { show(events); } catch (e) {}
        try { play(events); } catch (e) {}
      },
      clear() {
        try { root?.replaceChildren(); } catch (e) {}
      },
    };
  };
})();

if (typeof module !== 'undefined') module.exports = createFeedback;
