// Bootstrap: build the race, wire input and sound, and run the frame loop.
// With ?shot=… in the URL the page instead renders one frozen scene for a
// screenshot; with ?selftest=1 it runs the race logic headlessly and reports.

import { Race } from './race.js';
import { Input } from './input.js';
import { RaceAudio } from './audio.js';
import { sceneFromUrl, runSelfTest } from './shots.js';
import { VIEW_W, VIEW_H } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = Math.round(VIEW_W * scale);
  canvas.height = Math.round(VIEW_H * scale);
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const race = new Race(seed);
const input = new Input(canvas);
const audio = new RaceAudio();
input.onFirstGesture = () => audio.ensure();

const status = document.getElementById('status');
function announce() {
  const player = race.playerEntry();
  status.textContent = `Aurora Ridge GP, lap ${Math.min(3, player.lap + 1)} of 3, position ${race.positionOf(player)} of 4.`;
}

if (params.get('selftest') === '1') {
  const report = runSelfTest(race);
  document.getElementById('selftest').style.display = 'block';
  document.getElementById('selftest').textContent = report;
  race.render(ctx, input);
} else if (sceneFromUrl(race) !== null) {
  // One frozen frame, repainted every frame: a late window resize resets a
  // canvas, and the repaint keeps the scene on screen for the screenshot.
  race.render(ctx, input);
  document.title = 'SHOT READY';
  const repaint = () => {
    race.render(ctx, input);
    requestAnimationFrame(repaint);
  };
  requestAnimationFrame(repaint);
} else {
  let last = performance.now();
  let announcedAt = 0;
  function frame(now) {
    const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000));
    last = now;
    race.update(dt, input, audio);
    race.render(ctx, input);
    input.endFrame();
    if (now - announcedAt > 4000) {
      announcedAt = now;
      announce();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
