// Everything drawn on top of the world: the race HUD (lap, time, position,
// speed), the title screen with its car picker, the countdown lights, the
// results table and the pause veil.

import { renderMinimap } from './render.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

function fmtTime(seconds) {
  if (!isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function pill(ctx, x, y, w, h, text, sub) {
  ctx.fillStyle = 'rgba(8,12,24,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 - (sub ? 8 : 0));
  if (sub) {
    ctx.fillStyle = '#aeb8c8';
    ctx.font = '11px sans-serif';
    ctx.fillText(sub, x + w / 2, y + h - 15);
  }
}

export function drawHud(ctx, race) {
  const player = race.playerEntry();
  const lap = Math.min(race.totalLaps, player.lap + 1);
  pill(ctx, 16, 14, 130, 52, `LAP ${lap}/${race.totalLaps}`, 'AURORA RIDGE');
  pill(ctx, 156, 14, 170, 52, fmtTime(race.elapsed), 'RACE TIME');
  const pos = race.positionOf(player);
  pill(ctx, VIEW_W - 146, 14, 130, 52, `${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} / ${race.cars.length}`, 'POSITION');
  // Speed readout, big, bottom right.
  const kmh = Math.round(Math.abs(player.car.forwardSpeed()) * 0.36);
  ctx.fillStyle = 'rgba(8,12,24,0.72)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 196, VIEW_H - 92, 180, 76, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kmh), VIEW_W - 62, VIEW_H - 62);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = '#aeb8c8';
  ctx.fillText('km/h', VIEW_W - 30, VIEW_H - 62);
  const ratio = Math.min(1, Math.abs(player.car.forwardSpeed()) / 700);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(VIEW_W - 180, VIEW_H - 30, 148, 8);
  ctx.fillStyle = ratio > 0.85 ? '#ff5a4e' : '#37d67a';
  ctx.fillRect(VIEW_W - 180, VIEW_H - 30, 148 * ratio, 8);
  // Best lap under the speed.
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`BEST LAP  ${fmtTime(player.bestLap)}`, VIEW_W - 196, VIEW_H - 100);
  // Minimap, bottom left.
  renderMinimap(ctx, race, 22, VIEW_H - 158, 210, 132);
  // Centre message (countdown, final lap, finish).
  if (race.message) {
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(8,12,24,0.55)';
    const w = ctx.measureText(race.message).width + 56;
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - w / 2, 108, w, 66, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(race.message, VIEW_W / 2, 142);
  }
  if (race.state === 'countdown') {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(VIEW_W / 2 - 70 + i * 70, 250, 26, 0, Math.PI * 2);
      ctx.fillStyle = i < race.countdownLit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

export function drawTitle(ctx, race, selected, hover) {
  ctx.fillStyle = 'rgba(6,10,22,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('AURORA RIDGE GP', VIEW_W / 2, 128);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('3 LAPS  •  4 CARS  •  ONE RIDGE AT DUSK', VIEW_W / 2, 166);
  ctx.fillStyle = '#dfe6f2';
  ctx.font = '16px sans-serif';
  ctx.fillText('Pick your car, then race the ridge. Brake early for the hairpin.', VIEW_W / 2, 200);
  // Car picker cards.
  const cards = [];
  race.carChoices.forEach((choice, i) => {
    const x = VIEW_W / 2 - 330 + i * 230;
    const y = 250;
    const w = 210;
    const h = 190;
    const isSel = i === selected;
    const isHover = hover && hover.x >= x && hover.x <= x + w && hover.y >= y && hover.y <= y + h;
    ctx.fillStyle = isSel ? 'rgba(255,215,106,0.22)' : 'rgba(10,16,32,0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = isSel ? '#ffd76a' : isHover ? '#ffffff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = isSel ? 3 : 1.5;
    ctx.stroke();
    // Car silhouette, drawn big.
    ctx.save();
    ctx.translate(x + w / 2, y + 78);
    ctx.rotate(-0.12);
    ctx.fillStyle = choice.color;
    ctx.beginPath();
    ctx.moveTo(52, 0);
    ctx.lineTo(18, -17);
    ctx.lineTo(-52, -15);
    ctx.lineTo(-52, 15);
    ctx.lineTo(18, 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(10,16,32,0.85)';
    ctx.fillRect(-14, -10, 30, 20);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(choice.name, x + w / 2, y + 128);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#aeb8c8';
    ctx.fillText(choice.blurb, x + w / 2, y + 152);
    // Stat bars: top speed / acceleration / grip (drawn below the cards).
    cards.push({ x, y, w, h, index: i });
  });
  // Stat bars under the cards.
  race.carChoices.forEach((choice, i) => {
    const x = VIEW_W / 2 - 330 + i * 230;
    const y = 452;
    const bars = [
      ['TOP', choice.topSpeed / 700],
      ['ACC', choice.accel / 520],
      ['GRIP', choice.grip / 8.5],
    ];
    bars.forEach(([label, ratio], s) => {
      ctx.fillStyle = '#aeb8c8';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 12, y + s * 16 + 10);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 48, y + s * 16 + 2, 140, 8);
      ctx.fillStyle = choice.color;
      ctx.fillRect(x + 48, y + s * 16 + 2, 140 * ratio, 8);
    });
  });
  // Start button.
  const bx = VIEW_W / 2 - 130;
  const by = 540;
  const hovering = hover && hover.x >= bx && hover.x <= bx + 260 && hover.y >= by && hover.y <= by + 58;
  ctx.fillStyle = hovering ? '#ffd76a' : '#f2b705';
  ctx.beginPath();
  ctx.roundRect(bx, by, 260, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#14100a';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START RACE', VIEW_W / 2, by + 30);
  ctx.fillStyle = '#dfe6f2';
  ctx.font = '14px sans-serif';
  ctx.fillText('Arrows / WASD drive  •  Space handbrake  •  R reset  •  P pause  •  M mute', VIEW_W / 2, 640);
  return { cards, startButton: { x: bx, y: by, w: 260, h: 58 } };
}

export function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(6,10,22,0.68)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = race.playerEntry();
  const pos = race.positionOf(player);
  const ord = pos === 1 ? '1st' : pos === 2 ? '2nd' : pos === 3 ? '3rd' : '4th';
  ctx.textAlign = 'center';
  ctx.fillStyle = pos === 1 ? '#ffd76a' : '#ffffff';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText(pos === 1 ? 'YOU WIN!' : `FINISHED ${ord.toUpperCase()}`, VIEW_W / 2, 130);
  ctx.fillStyle = '#dfe6f2';
  ctx.font = '20px sans-serif';
  ctx.fillText(`Total time  ${fmtTime(player.totalTime)}     Best lap  ${fmtTime(player.bestLap)}`, VIEW_W / 2, 172);
  // Table, ordered by finish.
  const rows = [...race.cars].sort((a, b) => (a.totalTime || Infinity) - (b.totalTime || Infinity));
  const tx = VIEW_W / 2 - 260;
  ctx.font = 'bold 18px sans-serif';
  rows.forEach((entry, i) => {
    const y = 230 + i * 52;
    ctx.fillStyle = entry.isPlayer ? 'rgba(255,215,106,0.18)' : 'rgba(10,16,32,0.6)';
    ctx.beginPath();
    ctx.roundRect(tx, y, 520, 44, 10);
    ctx.fill();
    ctx.fillStyle = entry.car.color;
    ctx.beginPath();
    ctx.arc(tx + 30, y + 22, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${entry.driverName}`, tx + 54, y + 23);
    ctx.textAlign = 'right';
    ctx.fillText(fmtTime(entry.totalTime), tx + 500, y + 23);
  });
  ctx.fillStyle = '#dfe6f2';
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R or Enter to race again', VIEW_W / 2, 480);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,10,22,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 8);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#dfe6f2';
  ctx.fillText('Press P to keep racing', VIEW_W / 2, VIEW_H / 2 + 30);
}
