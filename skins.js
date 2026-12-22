'use strict';

/*
 * Skins del juego. Cada una define su paleta (un color por tipo de pieza, con el
 * índice 0 vacío) y su función de dibujo de bloques. Las variables de la página
 * de cada skin están en style.css, bajo [data-skin].
 *
 *   drawBlock(context, x, y, color, size, alpha)
 *
 * alpha < 1 identifica la pieza fantasma. Toda función restaura el estado del canvas.
 */
const Skins = (() => {
  const DEFAULT_ID = 'retro';
  const GLOW = 10; // radio del resplandor neon
  const GLOW_PAD = GLOW + 2; // margen del sprite para que el resplandor no se recorte

  function retroBlock(context, x, y, color, size, alpha) {
    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
    // highlight
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
    context.restore();
  }

  // shadowBlur es caro: cada color se pinta una vez en un canvas aparte y
  // después solo se copia, así un tablero lleno sigue yendo a 60 fps.
  const neonSprites = new Map();

  function neonSprite(context, color, size) {
    const key = `${color}|${size}`;
    let sprite = neonSprites.get(key);
    if (!sprite) {
      sprite = context.canvas.ownerDocument.createElement('canvas');
      sprite.width = sprite.height = size + GLOW_PAD * 2;
      const g = sprite.getContext('2d');
      g.shadowColor = color;
      g.shadowBlur = GLOW;
      g.fillStyle = color;
      g.fillRect(GLOW_PAD + 2, GLOW_PAD + 2, size - 4, size - 4);
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(0,0,0,0.45)'; // centro apagado, como un tubo de neón
      g.fillRect(GLOW_PAD + 6, GLOW_PAD + 6, size - 12, size - 12);
      neonSprites.set(key, sprite);
    }
    return sprite;
  }

  function neonBlock(context, x, y, color, size, alpha) {
    context.save();
    if (alpha < 1) {
      // fantasma: solo un contorno fino, sin resplandor
      context.globalAlpha = 0.6;
      context.strokeStyle = color;
      context.lineWidth = 1;
      context.strokeRect(x * size + 3.5, y * size + 3.5, size - 7, size - 7);
    } else {
      context.globalAlpha = alpha;
      context.drawImage(neonSprite(context, color, size), x * size - GLOW_PAD, y * size - GLOW_PAD);
    }
    context.restore();
  }

  function roundedPath(context, left, top, side, radius) {
    context.beginPath();
    context.moveTo(left + radius, top);
    context.arcTo(left + side, top, left + side, top + side, radius);
    context.arcTo(left + side, top + side, left, top + side, radius);
    context.arcTo(left, top + side, left, top, radius);
    context.arcTo(left, top, left + side, top, radius);
    context.closePath();
  }

  function pastelBlock(context, x, y, color, size, alpha) {
    const ghost = alpha < 1;
    context.save();
    roundedPath(context, x * size + 1.5, y * size + 1.5, size - 3, size / 4);
    context.globalAlpha = ghost ? 0.3 : alpha;
    context.fillStyle = color;
    context.fill();
    // borde oscuro: los colores suaves se perderían sobre el fondo claro
    context.globalAlpha = 1;
    context.strokeStyle = ghost ? 'rgba(88,66,124,0.6)' : 'rgba(88,66,124,0.35)';
    context.lineWidth = ghost ? 1.5 : 1;
    context.stroke();
    if (!ghost) {
      roundedPath(context, x * size + 5, y * size + 4, size - 10, size / 6);
      context.globalAlpha = 0.35;
      context.fillStyle = '#ffffff';
      context.fill();
    }
    context.restore();
  }

  // Motas de la textura, en "píxeles" sobre una rejilla de 7 × 7.
  const PIXEL_LIGHT = [[2, 2], [3, 2], [2, 3], [4, 4]];
  const PIXEL_DARK = [[4, 2], [2, 4], [5, 3], [3, 5], [5, 5]];

  function pixelBlock(context, x, y, color, size, alpha) {
    const left = x * size + 1;
    const top = y * size + 1;
    const side = size - 2;
    const unit = side / 7;
    context.save();
    context.fillStyle = color;
    if (alpha < 1) {
      // fantasma: marco de un píxel de grosor, sin textura
      context.globalAlpha = 0.6;
      context.fillRect(left, top, side, unit);
      context.fillRect(left, top + side - unit, side, unit);
      context.fillRect(left, top + unit, unit, side - unit * 2);
      context.fillRect(left + side - unit, top + unit, unit, side - unit * 2);
    } else {
      context.globalAlpha = alpha;
      context.fillRect(left, top, side, side);
      // bisel: luz arriba e izquierda, sombra abajo y derecha
      context.fillStyle = 'rgba(255,255,255,0.45)';
      context.fillRect(left, top, side, unit);
      context.fillRect(left, top + unit, unit, side - unit);
      context.fillStyle = 'rgba(0,0,0,0.35)';
      context.fillRect(left + unit, top + side - unit, side - unit, unit);
      context.fillRect(left + side - unit, top + unit, unit, side - unit * 2);
      context.fillStyle = 'rgba(255,255,255,0.35)';
      for (const [c, r] of PIXEL_LIGHT) context.fillRect(left + c * unit, top + r * unit, unit, unit);
      context.fillStyle = 'rgba(0,0,0,0.22)';
      for (const [c, r] of PIXEL_DARK) context.fillRect(left + c * unit, top + r * unit, unit, unit);
    }
    context.restore();
  }

  // Orden de colores: I, O, T, S, Z, J, L, tuerca.
  const SKINS = [
    {
      id: 'retro',
      colors: [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#90caf9', '#ffb74d', '#90a4ae'],
      drawBlock: retroBlock,
    },
    {
      id: 'neon',
      colors: [null, '#00f0ff', '#fff200', '#d400ff', '#39ff14', '#ff073a', '#2d6bff', '#ff8a00', '#f4f4ff'],
      drawBlock: neonBlock,
    },
    {
      id: 'pastel',
      colors: [null, '#a3dce8', '#fbe39a', '#d5b8ea', '#b6e2ad', '#f6adb4', '#adc2f2', '#ffcb9e', '#c6c2d1'],
      drawBlock: pastelBlock,
    },
    {
      id: 'pixel',
      colors: [null, '#29adff', '#ffe227', '#9d5bd2', '#00b543', '#ff3b52', '#4a5fd0', '#ff9300', '#9aa5b1'],
      drawBlock: pixelBlock,
    },
  ];

  const ids = SKINS.map(skin => skin.id);

  // Un id desconocido (por ejemplo, uno guardado a mano) resuelve a retro.
  function get(id) {
    return SKINS.find(skin => skin.id === id) || SKINS.find(skin => skin.id === DEFAULT_ID);
  }

  return { ids, get };
})();

if (typeof module !== 'undefined') module.exports = Skins;
