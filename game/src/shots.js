// Deterministic scenes for the entry's screenshots, driven by the URL:
//   ?shot=grid   — the four cars on the grid as the lights go out
//   ?shot=race   — mid-race, lap 2, the pack nose to tail on the straight
//   ?shot=corner — the player sliding through the eastern hairpin
//   ?shot=finish — the results table after the flag
// Each scene is built from a fixed seed and a fixed number of simulation
// ticks, then rendered exactly once — the same URL always draws the same
// frame. ?selftest=1 instead runs the race logic headlessly and reports
// whether laps, positions and speeds all behave.

import { pointAtDistance, nearestOnTrack } from './track.js';

function placeAt(race, entry, dist, lateral, speed) {
  const at = pointAtDistance(race.track, dist);
  const nx = -Math.sin(at.angle);
  const ny = Math.cos(at.angle);
  entry.car.place(at.x + nx * lateral, at.y + ny * lateral, at.angle);
  entry.car.vx = Math.cos(at.angle) * speed;
  entry.car.vy = Math.sin(at.angle) * speed;
  entry.unwrapped = dist;
  entry.prevDist = ((dist % race.track.length) + race.track.length) % race.track.length;
  entry.lap = Math.floor(dist / race.track.length);
  entry.lapStart = 0;
  entry.nextCheckpoint = 0;
  entry.totalProgress = dist;
}

function settle(race, ticks) {
  // Run the demo drivers so rivals spread out naturally, then stop.
  for (let i = 0; i < ticks; i++) race.driveDemo(1 / 60);
}

export function sceneFromUrl(race) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  const L = race.track.length;
  race.state = 'racing';
  race.elapsed = 0;
  race.finishClock = 0;
  if (shot === 'grid') {
    race.state = 'countdown';
    race.countdownT = 1.45;
    race.countdownLit = 2;
    race.setMessage('GET READY', 9);
    race.placeOnGrid();
  } else if (shot === 'race') {
    race.placeOnGrid();
    placeAt(race, race.cars[0], L * 1.42, -14, 560);
    placeAt(race, race.cars[1], L * 1.42 + 46, 16, 545);
    placeAt(race, race.cars[2], L * 1.42 - 52, -30, 570);
    placeAt(race, race.cars[3], L * 1.42 + 110, 24, 540);
    race.cars[0].lap = 1;
    race.cars[1].lap = 1;
    race.cars[2].lap = 1;
    race.cars[3].lap = 1;
    race.elapsed = 47.312;
    race.cars[0].bestLap = 22.481;
    race.setMessage('', 0);
    settle(race, 40);
    race.elapsed = 47.312;
  } else if (shot === 'corner') {
    race.placeOnGrid();
    const hairpin = L * 0.235;
    placeAt(race, race.cars[0], hairpin, 18, 300);
    placeAt(race, race.cars[1], hairpin - 90, -16, 330);
    placeAt(race, race.cars[2], hairpin + 130, 10, 290);
    placeAt(race, race.cars[3], hairpin - 190, 22, 320);
    race.cars[0].lap = 0;
    race.elapsed = 18.904;
    race.cars[0].bestLap = 0;
    // Force a visible slide: handbrake the player through the bend.
    for (let i = 0; i < 26; i++) {
      const input = { throttle: true, brake: false, steer: 1, handbrake: i < 14 };
      race.cars[0].car.step(input, race.track, 1 / 60);
      race.advanceEntry(race.cars[0], 1 / 60);
      race.emitEffects(race.cars[0], 1 / 60);
    }
    race.elapsed = 18.904;
    race.setMessage('', 0);
  } else if (shot === 'finish') {
    race.placeOnGrid();
    race.state = 'finished';
    const times = [68.412, 69.803, 71.155, 73.940];
    const order = [0, 1, 3, 2];
    order.forEach((carIndex, place) => {
      const entry = race.cars[carIndex];
      entry.finished = true;
      entry.totalTime = times[place];
      entry.lap = 3;
      entry.bestLap = [22.481, 22.903, 23.410, 23.866][place];
      entry.totalProgress = race.track.length * 3 + (3 - place) * 40;
    });
    race.elapsed = 68.412;
    race.setMessage('', 0);
  } else {
    return null;
  }
  race.updateCamera(1, false);
  race.camera.x = race.playerEntry().car.x;
  race.camera.y = race.playerEntry().car.y;
  return shot;
}

// Headless logic check: full throttle down the start straight and through
// the first corners, then report whether the race behaves. Writes into
// document.title and the #selftest element for the harness to read.
export function runSelfTest(race) {
  const lines = [];
  const ok = (name, cond) => lines.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  try {
    race.startRace();
    race.state = 'racing';
    race.countdownT = 2.1;
    let lapsSeen = 0;
    let maxSpeed = 0;
    for (let i = 0; i < 60 * 75; i++) {
      const player = race.playerEntry();
      const near = nearestOnTrack(race.track, player.car.x, player.car.y);
      const ahead = pointAtDistance(race.track, near.dist + 120);
      const desired = Math.atan2(ahead.y - player.car.y, ahead.x - player.car.x);
      let diff = desired - player.car.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const input = {
        throttle: true,
        brake: false,
        steer: Math.max(-1, Math.min(1, diff * 2.2)),
        handbrake: false,
      };
      race.elapsed += 1 / 60;
      race.driveRace(1 / 60, { driving: () => input }, { update: () => {}, setMuted: () => {}, beep: () => {} });
      lapsSeen = Math.max(lapsSeen, player.lap);
      maxSpeed = Math.max(maxSpeed, player.car.speed);
      if (player.finished) break;
    }
    const minProgress = Math.min(...race.cars.map((e) => e.totalProgress));
    const player = race.playerEntry();
    ok('no exception during 75s simulated race', true);
    ok('player completed at least one lap', lapsSeen >= 1);
    ok('player reached racing speed', maxSpeed > 300);
    ok('every car made forward progress', minProgress > 200);
    ok('positions rank 1-4', race.positionOf(player) >= 1 && race.positionOf(player) <= 4);
    ok('best lap recorded', player.bestLap > 5);
    ok('player finished 3 laps', player.finished && player.totalTime > 30);
    ok('skid or smoke effects exist', race.skids.length > 0 || race.particles.length > 0);
  } catch (err) {
    lines.push(`FAIL exception: ${err.message}`);
  }
  const text = lines.join('\n');
  document.title = lines.every((l) => l.startsWith('PASS')) ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  const el = document.getElementById('selftest');
  if (el) el.textContent = text;
  return text;
}
