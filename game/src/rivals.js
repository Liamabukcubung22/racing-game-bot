// The rival drivers: each one chases a point ahead on the racing line,
// brakes for the corners it can see coming, and keeps the field close with
// a light rubber band — quicker when it falls behind, gentler when it leads.

import { pointAtDistance } from './track.js';

export class RivalDriver {
  constructor(car, skill, lineOffset) {
    this.car = car;
    this.skill = skill; // 0.94 (steady) .. 1.04 (sharp)
    this.lineOffset = lineOffset; // metres off the centreline, own line
    this.wobble = 0;
    this.wobbleTime = 0;
  }

  // Returns the same input shape the player's keys produce.
  drive(track, playerProgress, totalProgress, dt, time) {
    const car = this.car;
    this.wobbleTime += dt;
    if (this.wobbleTime > 0.45) {
      this.wobbleTime = 0;
      this.wobble = (Math.sin(time * 1.7 + this.lineOffset) * 6);
    }
    const speed = Math.abs(car.forwardSpeed());
    const lookAhead = 110 + speed * 0.42;
    const here = car.trackProgress(track);
    const target = pointAtDistance(track, here + lookAhead);
    // Aim for the inside of the corner ahead: the racing line.
    const inside = target.curve >= 0 ? 1 : -1;
    const cornerPull = Math.min(26, Math.abs(target.curve) * 900);
    const aimLateral = this.lineOffset + this.wobble - inside * cornerPull * 0.4;
    const nx = -Math.sin(target.angle);
    const ny = Math.cos(target.angle);
    const tx = target.x + nx * aimLateral;
    const ty = target.y + ny * aimLateral;
    const desired = Math.atan2(ty - car.y, tx - car.x);
    let diff = desired - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    // How fast the corner ahead allows: tight bends mean braking early.
    const ahead = pointAtDistance(track, here + 260 + speed * 0.5);
    const cornerSpeed = 640 - Math.min(430, Math.abs(ahead.curve) * 2600);
    let topSpeed = car.spec.topSpeed * this.skill;
    // Rubber band: the pack never strings out over a whole race.
    const gap = playerProgress - totalProgress;
    if (gap > 250) topSpeed *= 1.09;
    else if (gap < -250) topSpeed *= 0.94;
    const wantSpeed = Math.min(topSpeed, cornerSpeed);

    return {
      throttle: speed < wantSpeed,
      brake: speed > wantSpeed + 40,
      steer: Math.max(-1, Math.min(1, diff * 2.4)),
      handbrake: false,
    };
  }
}
