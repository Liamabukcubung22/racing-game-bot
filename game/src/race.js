// Aurora Ridge GP: the race itself. A state machine — title, countdown,
// racing, finished — over four cars on the ridge circuit: three laps,
// checkpoints that keep every lap honest, live positions, a best lap, and a
// results table. The title screen runs a demo race behind the menu.

import { buildTrack, gridSlot, nearestOnTrack, pointAtDistance } from './track.js';
import { Car } from './car.js';
import { RivalDriver } from './rivals.js';
import { renderWorld } from './render.js';
import { drawHud, drawTitle, drawResults, drawPaused, VIEW_W, VIEW_H } from './hud.js';

export const TOTAL_LAPS = 3;

export const CAR_CHOICES = [
  { name: 'COMET', color: '#ffcf3f', topSpeed: 610, accel: 420, grip: 6.5, blurb: 'Balanced all-rounder' },
  { name: 'FALCON', color: '#ff5a4e', topSpeed: 680, accel: 360, grip: 5.6, blurb: 'Fastest flat out' },
  { name: 'TERRAPIN', color: '#37d67a', topSpeed: 560, accel: 500, grip: 8.0, blurb: 'Grips and launches' },
];

const RIVAL_NAMES = ['NOVA', 'KIP', 'MARA'];
const RIVAL_COLORS = ['#4aa8ff', '#ffcf3f', '#ff5a4e', '#37d67a'];

export class Race {
  constructor(seed) {
    this.seed = seed;
    this.track = buildTrack(seed);
    this.totalLaps = TOTAL_LAPS;
    this.carChoices = CAR_CHOICES;
    this.selectedCar = 0;
    this.state = 'title';
    this.elapsed = 0;
    this.countdownT = 0;
    this.countdownLit = 0;
    this.message = '';
    this.messageT = 0;
    this.paused = false;
    this.finishT = 0;
    this.finishClock = 0;
    this.particles = [];
    this.skids = [];
    this.camera = { x: 1300, y: 850, zoom: 0.8 };
    this.titleAngle = 0;
    this.cars = [];
    this.menuBoxes = null;
    this.setupEntries();
    this.placeOnGrid();
  }

  setupEntries() {
    this.cars = [];
    const playerSpec = CAR_CHOICES[0];
    const playerCar = new Car(playerSpec, playerSpec.color, 7);
    this.cars.push(this.makeEntry(playerCar, 'YOU', true, null));
    const rivalSpecs = [CAR_CHOICES[1], CAR_CHOICES[2], { name: 'HERON', color: '#4aa8ff', topSpeed: 600, accel: 430, grip: 6.8, blurb: '' }];
    for (let i = 0; i < 3; i++) {
      const spec = rivalSpecs[i];
      const car = new Car(spec, spec.color, i + 1);
      const driver = new RivalDriver(car, 0.96 + i * 0.03, [-24, 8, 26][i]);
      this.cars.push(this.makeEntry(car, RIVAL_NAMES[i], false, driver));
    }
  }

  makeEntry(car, driverName, isPlayer, driver) {
    return {
      car,
      driverName,
      isPlayer,
      driver,
      lap: 0,
      unwrapped: 0,
      prevDist: 0,
      nextCheckpoint: 0,
      lapStart: 0,
      bestLap: 0,
      totalTime: 0,
      finished: false,
      totalProgress: 0,
    };
  }

  // The race clock keeps running after the player finishes, so rivals
  // that cross the line later still get their own true total time.
  clock() {
    return this.elapsed + this.finishClock;
  }

  playerEntry() {
    return this.cars[0];
  }

  placeOnGrid() {
    this.cars.forEach((entry, i) => {
      const slot = gridSlot(this.track, i);
      entry.car.place(slot.x, slot.y, slot.angle);
      entry.lap = 0;
      entry.unwrapped = -30 - Math.floor(i / 2) * 62;
      entry.prevDist = this.track.length + entry.unwrapped;
      entry.nextCheckpoint = 0;
      entry.lapStart = 0;
      entry.bestLap = 0;
      entry.totalTime = 0;
      entry.finished = false;
      entry.totalProgress = entry.unwrapped;
    });
    this.particles = [];
    this.skids = [];
    this.elapsed = 0;
    this.finishClock = 0;
  }

  setMessage(text, seconds) {
    this.message = text;
    this.messageT = seconds;
  }

  startRace() {
    const choice = CAR_CHOICES[this.selectedCar];
    const player = this.playerEntry();
    player.car.spec = choice;
    player.car.color = choice.color;
    // Rivals take the cars the player did not pick.
    const spare = CAR_CHOICES.filter((c) => c !== choice);
    this.cars[1].car.spec = spare[0];
    this.cars[1].car.color = spare[0].color;
    this.cars[2].car.spec = spare[1];
    this.cars[2].car.color = spare[1].color;
    this.placeOnGrid();
    this.state = 'countdown';
    this.countdownT = 0;
    this.countdownLit = 0;
    this.setMessage('GET READY', 2.4);
  }

  positionOf(entry) {
    const order = [...this.cars].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.totalTime - b.totalTime;
      return b.totalProgress - a.totalProgress;
    });
    return order.indexOf(entry) + 1;
  }

  update(dt, input, audio) {
    if (this.messageT > 0) {
      this.messageT -= dt;
      if (this.messageT <= 0) this.message = '';
    }
    if (this.state === 'title') {
      this.titleAngle += dt * 0.05;
      this.driveDemo(dt);
      this.updateCamera(dt, true);
      if (input.wasPressed('Enter') || input.wasPressed('Space')) this.startRace();
      if (input.wasPressed('Digit1')) this.selectedCar = 0;
      if (input.wasPressed('Digit2')) this.selectedCar = 1;
      if (input.wasPressed('Digit3')) this.selectedCar = 2;
      if (input.wasPressed('ArrowLeft') || input.wasPressed('KeyA')) {
        this.selectedCar = (this.selectedCar + 2) % 3;
      }
      if (input.wasPressed('ArrowRight') || input.wasPressed('KeyD')) {
        this.selectedCar = (this.selectedCar + 1) % 3;
      }
      if (input.consumeClick() && this.menuBoxes) {
        const m = input.mouse;
        this.menuBoxes.cards.forEach((card) => {
          if (m.x >= card.x && m.x <= card.x + card.w && m.y >= card.y && m.y <= card.y + card.h) {
            this.selectedCar = card.index;
          }
        });
        const b = this.menuBoxes.startButton;
        if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) this.startRace();
      }
      return;
    }
    if (input.wasPressed('KeyP')) {
      this.paused = !this.paused;
    }
    if (input.wasPressed('KeyM')) {
      audio.setMuted(!audio.muted);
    }
    if (this.paused) return;
    if (this.state === 'countdown') {
      this.countdownT += dt;
      const lit = Math.min(3, Math.floor(this.countdownT / 0.7) + 1);
      if (lit > this.countdownLit) {
        this.countdownLit = lit;
        audio.beep(false);
      }
      if (this.countdownT >= 2.1) {
        this.state = 'racing';
        audio.beep(true);
        this.setMessage('GO!', 0.9);
      }
      this.updateCamera(dt, false);
      return;
    }
    if (this.state === 'racing' || this.state === 'finished') {
      if (this.state === 'racing') this.elapsed += dt;
      this.driveRace(dt, input, audio);
      if (this.state === 'racing' && input.wasPressed('KeyR')) {
        this.resetPlayerToTrack();
      }
      if (this.state === 'finished') {
        this.finishT += dt;
        this.finishClock += dt;
        if (input.wasPressed('KeyR') || input.wasPressed('Enter')) {
          this.state = 'title';
          this.placeOnGrid();
        }
      }
      this.updateCamera(dt, false);
    }
  }

  driveDemo(dt) {
    const leader = Math.max(...this.cars.map((e) => e.totalProgress));
    for (const entry of this.cars) {
      if (!entry.driver) entry.driver = new RivalDriver(entry.car, 1.0, 0);
      const input = entry.driver.drive(this.track, leader, entry.totalProgress, dt, this.elapsed + dt);
      entry.car.step(input, this.track, dt);
      this.advanceEntry(entry, dt);
    }
    this.elapsed += dt;
  }

  driveRace(dt, input, audio) {
    const player = this.playerEntry();
    for (const entry of this.cars) {
      let drive;
      if (entry.isPlayer) {
        drive = this.state === 'racing' ? input.driving() : { throttle: false, brake: true, steer: 0, handbrake: false };
      } else {
        drive = entry.driver.drive(this.track, player.totalProgress, entry.totalProgress, dt, this.elapsed);
      }
      entry.car.step(drive, this.track, dt);
      this.advanceEntry(entry, dt);
      this.emitEffects(entry, dt);
    }
    this.resolveCollisions();
    this.updateParticles(dt);
    const playerSpeed = Math.abs(player.car.forwardSpeed());
    audio.update(playerSpeed / 700, player.car.drifting, this.state === 'racing');
  }

  advanceEntry(entry, dt) {
    const track = this.track;
    const dist = entry.car.trackProgress(track);
    let delta = dist - entry.prevDist;
    if (delta < -track.length / 2) delta += track.length;
    if (delta > track.length / 2) delta -= track.length;
    entry.prevDist = dist;
    entry.unwrapped += delta;
    entry.totalProgress = entry.unwrapped;
    // Checkpoints, then the start line: a lap only counts in order.
    const lapBase = entry.lap * track.length;
    while (entry.nextCheckpoint < 3 && entry.unwrapped >= lapBase + track.checkpoints[entry.nextCheckpoint]) {
      entry.nextCheckpoint++;
    }
    if (entry.unwrapped >= lapBase + track.length && entry.nextCheckpoint >= 3) {
      const lapTime = this.clock() - entry.lapStart;
      if (lapTime > 2 && (entry.bestLap === 0 || lapTime < entry.bestLap)) entry.bestLap = lapTime;
      entry.lap++;
      entry.lapStart = this.clock();
      entry.nextCheckpoint = 0;
      // The demo race behind the title screen laps forever; only a real
      // race can finish an entry.
      if (this.state !== 'racing' && this.state !== 'finished') return;
      if (entry.isPlayer) {
        if (entry.lap === this.totalLaps) this.setMessage('FINAL LAP', 1.6);
        if (entry.lap > this.totalLaps) this.finishEntry(entry);
      } else if (entry.lap > this.totalLaps) {
        this.finishEntry(entry);
      }
    }
    void dt;
  }

  finishEntry(entry) {
    if (entry.finished) return;
    entry.finished = true;
    entry.totalTime = this.clock();
    if (entry.isPlayer) {
      this.state = 'finished';
      this.finishT = 0;
      this.setMessage('', 0);
    }
  }

  resetPlayerToTrack() {
    const player = this.playerEntry();
    const at = pointAtDistance(this.track, Math.max(0, player.unwrapped));
    player.car.place(at.x, at.y, at.angle);
  }

  emitEffects(entry, dt) {
    const car = entry.car;
    if ((car.drifting || car.scraping) && car.speed > 120) {
      const backX = car.x - Math.cos(car.angle) * 14;
      const backY = car.y - Math.sin(car.angle) * 14;
      if (Math.random() < 0.6) {
        this.particles.push({
          x: backX + (Math.random() - 0.5) * 10,
          y: backY + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 20,
          vy: (Math.random() - 0.5) * 20 - 8,
          life: 0.7,
          maxLife: 0.7,
          size: 5 + Math.random() * 6,
          alpha: 1,
        });
      }
      if (car.drifting && this.skids.length < 500) {
        const perp = car.angle + Math.PI / 2;
        for (const side of [-1, 1]) {
          this.skids.push({
            x: backX + Math.cos(perp) * side * 8,
            y: backY + Math.sin(perp) * side * 8,
            angle: car.angle,
            alpha: 1,
          });
        }
      }
    }
    void dt;
  }

  resolveCollisions() {
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i].car;
        const b = this.cars[j].car;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 36) {
          const push = (36 - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          a.vx -= nx * 24;
          a.vy -= ny * 24;
          b.vx += nx * 24;
          b.vy += ny * 24;
        }
      }
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.size += 14 * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const s of this.skids) s.alpha -= dt * 0.02;
    this.skids = this.skids.filter((s) => s.alpha > 0.05);
  }

  updateCamera(dt, title) {
    const zoom = 0.8;
    let tx;
    let ty;
    if (title) {
      tx = 1300 + Math.cos(this.titleAngle) * 420;
      ty = 850 + Math.sin(this.titleAngle) * 260;
    } else {
      const p = this.playerEntry().car;
      tx = p.x + p.vx * 0.22;
      ty = p.y + p.vy * 0.22;
    }
    const k = 1 - Math.exp(-3.2 * dt);
    this.camera.x += (tx - this.camera.x) * k;
    this.camera.y += (ty - this.camera.y) * k;
    this.camera.zoom = zoom;
  }

  view() {
    const { x, y, zoom } = this.camera;
    const w = VIEW_W / zoom;
    const h = VIEW_H / zoom;
    return { x: VIEW_W / 2 - x * zoom, y: VIEW_H / 2 - y * zoom, zoom, left: x - w / 2, top: y - h / 2, width: w, height: h };
  }

  render(ctx, input) {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    renderWorld(ctx, this, this.view());
    if (this.state === 'title') {
      this.menuBoxes = drawTitle(ctx, this, this.selectedCar, input.mouse);
    } else if (this.state === 'finished') {
      drawHud(ctx, this);
      drawResults(ctx, this);
    } else {
      drawHud(ctx, this);
    }
    if (this.paused && this.state !== 'title') drawPaused(ctx);
  }
}
