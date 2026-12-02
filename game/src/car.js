// One race car: arcade physics with real drift. Velocity is a vector; every
// step splits it into forward and sideways parts, the sideways part decays
// by grip, and the handbrake (or hard steering at speed) cuts grip so the
// tail steps out — that is the slide you see as smoke and skid marks.

import { nearestOnTrack, pointAtDistance, TRACK_HALF } from './track.js';

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;

export class Car {
  constructor(spec, color, number) {
    this.spec = spec; // { topSpeed, accel, grip, name }
    this.color = color;
    this.number = number;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.drifting = false;
    this.offTrack = false;
    this.scraping = false;
  }

  place(x, y, angle) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.drifting = false;
    this.offTrack = false;
    this.scraping = false;
  }

  forwardSpeed() {
    return this.vx * Math.cos(this.angle) + this.vy * Math.sin(this.angle);
  }

  step(input, track, dt) {
    const fx = Math.cos(this.angle);
    const fy = Math.sin(this.angle);
    let forward = this.forwardSpeed();
    const lateralX = this.vx - forward * fx;
    const lateralY = this.vy - forward * fy;

    // Throttle, brake and drag.
    if (input.throttle) forward += this.spec.accel * dt;
    if (input.brake) forward -= (forward > 0 ? 620 : 260) * dt;
    forward -= forward * 0.22 * dt; // rolling drag
    if (!input.throttle && forward > 0) forward -= 60 * dt; // coast-down

    // Steering: sharper at low speed, calmer flat-out. Handbrake locks the
    // rear: much more turn-in, much less sideways grip.
    const speedFactor = 1 / (1 + Math.abs(forward) * 0.0035);
    const steerRate = 2.6 * speedFactor * (input.handbrake ? 1.55 : 1);
    if (Math.abs(forward) > 12) {
      this.angle += input.steer * steerRate * dt * Math.sign(forward);
    }

    // Grip: the sideways velocity decays every step; low grip while the
    // handbrake is held or the wheel is cranked at speed is what drifts.
    const hardTurn = Math.abs(input.steer) > 0.85 && Math.abs(forward) > 260;
    const grip = this.spec.grip * (input.handbrake || hardTurn ? 0.32 : 1);
    const keep = Math.exp(-grip * dt);
    const nx = lateralX * keep;
    const ny = lateralY * keep;
    this.drifting = Math.hypot(nx, ny) > 95 && Math.abs(forward) > 180;

    this.vx = forward * fx + nx;
    this.vy = forward * fy + ny;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Track limits: grass drags and slides, the wall pushes back.
    const near = nearestOnTrack(track, this.x, this.y);
    const half = TRACK_HALF;
    this.offTrack = Math.abs(near.lateral) > half - 12;
    if (this.offTrack) {
      this.vx *= Math.exp(-0.9 * dt);
      this.vy *= Math.exp(-0.9 * dt);
    }
    this.scraping = false;
    if (Math.abs(near.lateral) > half + 6) {
      const push = Math.abs(near.lateral) - (half + 6);
      const at = pointAtDistance(track, near.dist);
      const sx = -Math.sin(at.angle);
      const sy = Math.cos(at.angle);
      const side = Math.sign(near.lateral);
      this.x -= sx * side * push;
      this.y -= sy * side * push;
      const outward = (this.vx * sx + this.vy * sy) * side;
      if (outward > 0) {
        this.vx -= sx * side * outward * 1.4;
        this.vy -= sy * side * outward * 1.4;
        this.scraping = true;
      }
    }
    this.speed = Math.hypot(this.vx, this.vy);
  }

  // Distance along the track, used for positions and lap progress.
  trackProgress(track) {
    return nearestOnTrack(track, this.x, this.y).dist;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 3, CAR_LENGTH * 0.55, CAR_WIDTH * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: a wedge nose so cars read apart by silhouette.
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.moveTo(CAR_LENGTH / 2, 0);
    ctx.lineTo(CAR_LENGTH * 0.22, -CAR_WIDTH / 2);
    ctx.lineTo(-CAR_LENGTH / 2, -CAR_WIDTH / 2 + 2);
    ctx.lineTo(-CAR_LENGTH / 2, CAR_WIDTH / 2 - 2);
    ctx.lineTo(CAR_LENGTH * 0.22, CAR_WIDTH / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Cabin, rear wing and nose stripe.
    ctx.fillStyle = 'rgba(10,16,32,0.85)';
    ctx.fillRect(-CAR_LENGTH * 0.12, -CAR_WIDTH * 0.30, CAR_LENGTH * 0.30, CAR_WIDTH * 0.60);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(CAR_LENGTH * 0.18, -CAR_WIDTH * 0.30, CAR_LENGTH * 0.10, CAR_WIDTH * 0.60);
    ctx.fillStyle = this.color;
    ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 1, 4, CAR_WIDTH + 2);
    // Headlights.
    ctx.fillStyle = '#fff8c9';
    ctx.fillRect(CAR_LENGTH / 2 - 3, -CAR_WIDTH / 2 + 3, 3, 4);
    ctx.fillRect(CAR_LENGTH / 2 - 3, CAR_WIDTH / 2 - 7, 3, 4);
    // Number roundel on the roof.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#101828';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.number), 0, 0.5);
    ctx.restore();
  }
}
