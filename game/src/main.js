// Aurora Post: a dawn mail flight over an island archipelago. Take off
// from the home strip, thread eight lantern rings in order, then bring
// her home and land on the runway. Score rewards centred rings, a swift
// route and a gentle touchdown; the sea and the hillsides end the run.

import { Aircraft, drawAircraft } from './aircraft.js';
import { Camera, drawSky, drawTerrain, drawRunway, drawRings, drawClouds, drawLandmarks } from './render.js';
import { drawHud, drawTargetArrow } from './hud.js';
import { Controls } from './input.js';
import { Sound } from './audio.js';
import { groundHeight, RUNWAY } from './terrain.js';
import { RINGS, crossedRing } from './world.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const cam = new Camera(W, H);
const controls = new Controls(canvas);
const sound = new Sound();
const plane = new Aircraft();

const game = {
  state: 'title', // title | flying | crashed | finished
  lit: 0,
  total: RINGS.length,
  time: 0,
  score: 0,
  message: '',
  messageUntil: 0,
  landingGrade: '',
  best: Number(localStorage.getItem('aurora-post-best') || 0),
};

function reset() {
  plane.reset();
  game.lit = 0;
  game.time = 0;
  game.score = 0;
  game.message = '';
  game.landingGrade = '';
}

function say(text, seconds = 3) {
  game.message = text;
  game.messageUntil = performance.now() / 1000 + seconds;
}

function startFlight() {
  reset();
  game.state = 'flying';
  sound.start();
  say('Throttle up with Shift — pull up at 85 knots', 4.5);
}

// Screenshot presets: ?scene=title|takeoff|ring|home|finish poses the
// game for the dossier stills. Harmless in normal play.
const scene = new URLSearchParams(location.search).get('scene');
if (scene && scene !== 'title') {
  game.state = 'flying';
  plane.onGround = false;
  plane.throttle = 0.82;
  plane.speed = 74;
  if (scene === 'takeoff') {
    plane.x = 0; plane.y = 46; plane.z = -420; plane.pitch = 0.16;
    game.time = 14;
  } else if (scene === 'ring') {
    plane.x = -300; plane.y = 268; plane.z = -2480; plane.heading = 0.42;
    plane.bank = 0.38; game.lit = 2; game.score = 1240; game.time = 96;
  } else if (scene === 'home') {
    plane.x = 60; plane.y = 120; plane.z = 1500; plane.heading = 0.04;
    plane.pitch = -0.06; plane.speed = 58; plane.throttle = 0.34;
    game.lit = RINGS.length; game.score = 4380; game.time = 231;
  } else if (scene === 'finish') {
    game.state = 'finished';
    plane.x = 0; plane.y = RUNWAY.height + 1.2; plane.z = -60;
    plane.onGround = true; plane.speed = 18; plane.throttle = 0;
    game.lit = RINGS.length; game.score = 5120; game.time = 248;
    game.landingGrade = 'A greaser — the mail never felt a thing.';
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  if (controls.takePressed('enter') || controls.takePressed(' ')) {
    if (game.state === 'title' || game.state === 'crashed' || game.state === 'finished') startFlight();
  }
  if (controls.takePressed('r') && game.state === 'flying') startFlight();

  if (game.state === 'flying' && !scene) step(dt);
  draw(t);
  sound.update(plane.throttle, plane.speed, game.state === 'flying');
}

function step(dt) {
  const stick = controls.read();
  const before = { x: plane.x, y: plane.y, z: plane.z };
  plane.step(dt, stick);
  if (plane.tryTakeoff(stick)) say('Airborne — follow the gold arrow to the first lantern', 3.5);
  if (plane.airborne) game.time += dt;

  // Lantern rings, in order.
  if (game.lit < RINGS.length) {
    const hit = crossedRing(before, plane, RINGS[game.lit]);
    if (hit) {
      const points = Math.round(300 + 500 * hit.centred);
      game.score += points;
      game.lit += 1;
      sound.bell(hit.centred);
      say(hit.centred > 0.72 ? `Dead centre! +${points}` : `Lantern lit +${points}`, 2.4);
      if (game.lit === RINGS.length) say('All lanterns lit — bring her home to the strip', 4);
    }
  }

  // Ground contact: a landing on the strip, or the end of the story.
  const ground = groundHeight(plane.x, plane.z);
  const gearY = plane.y - 1.2;
  if (plane.airborne && gearY <= Math.max(ground, 0)) {
    const onStrip = Math.abs(plane.x - RUNWAY.x) < RUNWAY.halfWidth
      && plane.z < RUNWAY.zNear && plane.z > RUNWAY.zFar
      && ground > RUNWAY.height - 3;
    const gentle = plane.vy > -6.5 && Math.abs(plane.bank) < 0.32;
    if (onStrip && gentle && plane.speed < 62) {
      plane.onGround = true;
      plane.y = RUNWAY.height + 1.2;
      plane.pitch = 0; plane.bank = 0;
      sound.thud(false);
      if (game.lit === RINGS.length) finishRun();
      else say('Down safe — but the mail run is not done. Take off again!', 4);
    } else if (onStrip && plane.speed >= 62) {
      crash('Too fast — she floated off the far end.');
    } else {
      crash(ground <= 0.5 ? 'Into the sea. The mail is damp.' : 'Into the hillside. The mail is scattered.');
    }
  }
  if (plane.onGround && game.state === 'flying') {
    plane.y = Math.max(plane.y, groundHeight(plane.x, plane.z) + 1.2);
    if (plane.speed < 1 && game.lit === RINGS.length && game.time > 0) finishRun();
  }
  // Soft world edge: a kind wind turns you back.
  const range = Math.hypot(plane.x, plane.z + 5500);
  if (range > 9500) say('The dawn wind pushes you back toward the route', 2);
}

function crash(reason) {
  game.state = 'crashed';
  game.message = reason;
  sound.thud(true);
}

function finishRun() {
  game.state = 'finished';
  const timeBonus = Math.max(0, Math.round(2400 - game.time * 6));
  const landingBonus = plane.vy > -2.5 ? 600 : plane.vy > -4.5 ? 350 : 150;
  game.score += timeBonus + landingBonus;
  game.landingGrade = landingBonus >= 600
    ? 'A greaser — the mail never felt a thing.'
    : landingBonus >= 350 ? 'A firm arrival, bags intact.' : 'A thump, but every letter delivered.';
  if (game.score > game.best) {
    game.best = game.score;
    localStorage.setItem('aurora-post-best', String(game.best));
  }
  sound.fanfare();
}

function draw(t) {
  cam.place(plane);
  drawSky(ctx, cam, t);
  drawTerrain(ctx, cam);
  drawRunway(ctx, cam);
  drawRings(ctx, cam, game.lit, t);
  drawLandmarks(ctx, cam, t);
  drawClouds(ctx, cam);

  // The plane herself, low and large in frame.
  drawAircraft(ctx, W / 2, H * 0.68, 1.92, plane.bank, plane.pitch, plane.throttle, t);

  if (game.state === 'flying' || game.state === 'finished') {
    const target = game.lit < RINGS.length
      ? { ...RINGS[game.lit], label: `Lantern ${game.lit + 1}` }
      : { x: RUNWAY.x, y: RUNWAY.height + 30, z: -40, label: 'Home strip' };
    game.targetDeg = ((Math.atan2(target.x - plane.x, -(target.z - plane.z)) * 180 / Math.PI) % 360 + 360) % 360;
    drawHud(ctx, W, H, plane, game);
    const dist = Math.hypot(target.x - plane.x, target.y - plane.y, target.z - plane.z);
    drawTargetArrow(ctx, W, H, cam.project(target.x, target.y, target.z), target.label, dist);
  }

  if (game.message && t < game.messageUntil && game.state === 'flying') {
    ctx.fillStyle = 'rgba(16,22,38,0.66)';
    const wdt = ctx.measureText(game.message).width + 90;
    ctx.beginPath(); ctx.roundRect(W / 2 - wdt / 2, 86, wdt, 42, 10); ctx.fill();
    ctx.fillStyle = '#ffe6b0';
    ctx.font = '600 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, W / 2, 114);
  }

  if (game.state === 'title') drawTitle(t);
  if (game.state === 'crashed') drawEndCard('The run ends here', game.message, t);
  if (game.state === 'finished') drawFinish(t);
}

function drawTitle(t) {
  ctx.fillStyle = 'rgba(10,14,30,0.34)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9bd';
  ctx.font = '700 92px Georgia, "Times New Roman", serif';
  ctx.shadowColor = 'rgba(255,170,80,0.65)';
  ctx.shadowBlur = 34;
  ctx.fillText('AURORA POST', W / 2, 168);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 27px Georgia, serif';
  ctx.fillStyle = '#f7d9a8';
  ctx.fillText('the dawn mail flight — eight lanterns, then home', W / 2, 214);

  const lines = [
    'Shift / Ctrl — throttle      ↑ ↓ — pitch      ← → — bank & turn',
    'or hold the mouse to steer · R restarts the run',
    'Thread each gold lantern ring, then land gently on the strip.',
  ];
  ctx.font = '600 21px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#e8eefc';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 300 + i * 36));

  const pulse = 0.72 + Math.sin(t * 3.2) * 0.28;
  ctx.fillStyle = `rgba(255,214,140,${pulse})`;
  ctx.font = '800 30px Georgia, serif';
  ctx.fillText('Press ENTER to fly', W / 2, 652);
  if (game.best > 0) {
    ctx.font = '600 19px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#cdd8f2';
    ctx.fillText(`Best run ${game.best}`, W / 2, 688);
  }
}

function drawEndCard(title, reason, t) {
  ctx.fillStyle = 'rgba(10,14,30,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9bd';
  ctx.font = '700 58px Georgia, serif';
  ctx.fillText(title, W / 2, 250);
  ctx.font = 'italic 25px Georgia, serif';
  ctx.fillStyle = '#f2d7ae';
  ctx.fillText(reason, W / 2, 300);
  ctx.font = '600 21px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#e8eefc';
  ctx.fillText(`Lanterns lit ${game.lit}/${game.total} · Score ${game.score}`, W / 2, 356);
  const pulse = 0.72 + Math.sin(t * 3.2) * 0.28;
  ctx.fillStyle = `rgba(255,214,140,${pulse})`;
  ctx.font = '800 27px Georgia, serif';
  ctx.fillText('Press ENTER to fly again', W / 2, 440);
}

function drawFinish(t) {
  ctx.fillStyle = 'rgba(10,14,30,0.30)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9bd';
  ctx.font = '700 64px Georgia, serif';
  ctx.shadowColor = 'rgba(255,170,80,0.6)';
  ctx.shadowBlur = 26;
  ctx.fillText('MAIL DELIVERED', W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillStyle = '#f7d9a8';
  ctx.fillText(game.landingGrade, W / 2, 262);
  const mins = Math.floor(game.time / 60), secs = Math.floor(game.time % 60);
  ctx.font = '600 23px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#e8eefc';
  ctx.fillText(`Eight lanterns · ${mins}:${String(secs).padStart(2, '0')} · Score ${game.score}`, W / 2, 322);
  if (game.best > 0) ctx.fillText(`Best run ${game.best}`, W / 2, 360);
  const pulse = 0.72 + Math.sin(t * 3.2) * 0.28;
  ctx.fillStyle = `rgba(255,214,140,${pulse})`;
  ctx.font = '800 27px Georgia, serif';
  ctx.fillText('Press ENTER to fly the route again', W / 2, 448);
}

requestAnimationFrame(frame);
