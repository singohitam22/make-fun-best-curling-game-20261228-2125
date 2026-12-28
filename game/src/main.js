// Aurora House — boot. Creates the game on the page canvas and starts the
// frame loop. Everything else lives in game.js / render.js / physics.js /
// ai.js / audio.js / config.js; there are no dependencies and no network.

import { createGame } from './game.js';

const canvas = document.getElementById('game');
if (canvas && canvas.getContext) {
  window.__auroraHouseBooted = true;
  createGame(canvas).start();
} else {
  const fallback = document.getElementById('fallback');
  if (fallback) fallback.style.display = 'grid';
}
