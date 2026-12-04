import './styles.css';
import * as THREE from 'three';
import { HandTracker } from './handTracking.js';
import { GestureEngine, HAND_CONNECTIONS } from './gestureEngine.js';
import { PhysicsWorld } from './physicsWorld.js';

const $ = (id) => document.getElementById(id);
const video = $('video');
const canvas = $('scene');
const overlay = $('fx');
const ctx = overlay.getContext('2d');
let width = innerWidth, height = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x000000, 0);
const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x080d19, 0.018);

function resize() {
  width = innerWidth; height = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  overlay.width = width * dpr; overlay.height = height * dpr;
  overlay.style.width = width + 'px'; overlay.style.height = height + 'px';
  camera.aspect = width / height; camera.updateProjectionMatrix();
  const halfBoardWidth = 4.39, halfBoardHeight = 2.86;
  const fitHalfExtent = Math.max(halfBoardHeight, halfBoardWidth / camera.aspect);
  camera.position.set(0, 0, (fitHalfExtent / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.12);
  renderer.setPixelRatio(dpr); renderer.setSize(width, height, false);
}
resize();
addEventListener('resize', resize);

let toastTimer;
let matchFinished = false;
let selectedMode = 'two-player';
let gamePhase = 'menu';
let countdownRemaining = 3;
let lockedHands = { left: null, right: null };
let lockCandidates = { left: null, right: null };
let lockLostAt = { left: null, right: null };

function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1400);
}
function setStatus(text, cls = '') {
  $('status').textContent = text;
  $('status').className = cls;
}
const physics = new PhysicsWorld(scene, camera, (event, value) => {
  if (event === 'SCORE') {
    $('left-score').textContent = String(value.left);
    $('right-score').textContent = String(value.right);
    $('rally-score').textContent = String(value.rally);
  }
  if (event === 'HANDS') $('hand-count').textContent = value + (selectedMode === 'ai' ? ' / 1' : ' / 2');
  if (event === 'TIME') {
    const seconds = Math.max(0, Number(value) || 0);
    $('match-time').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    $('match-time').classList.toggle('urgent', seconds <= 10);
  }
  if (event === 'MATCH_END') {
    matchFinished = true;
    gamePhase = 'finished';
    const result = value.winner === null
      ? 'MATCH DRAW ' + value.left + '–' + value.right
      : (value.winner === 'left' ? 'PLAYER' : selectedMode === 'ai' ? 'AI' : 'PLAYER 2') + ' WINS ' + value.left + '–' + value.right;
    setStatus('Match finished', 'ok');
    $('hint').textContent = result + '. Choose NEXT GAME to reconnect and play again.';
    $('btn-next-game').hidden = false;
    toast('TIME UP · ' + result);
  }
  if (event === 'HIT') {
    const label = value.player === 'left' ? 'PLAYER' : selectedMode === 'ai' ? 'AI' : 'PLAYER 2';
    toast(value.swing > 7 ? '🔥 SMASH! ' + label + ' · ' + value.speed : label + ' returns · ' + value.speed);
  }
  if (event === 'POINT') toast(value === 'left' ? 'Point to Player!' : selectedMode === 'ai' ? 'Point to AI!' : 'Point to Player 2!');
  if (event === 'SERVE') toast('Rally on!');
});
const tracker = new HandTracker();
const gestures = new GestureEngine();
let cameraOn = false, lastVideoTime = -1, hands = [];

function mapPoint(p) {
  const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
  const scale = Math.max(width / vw, height / vh);
  const ox = (width - vw * scale) / 2, oy = (height - vh * scale) / 2;
  return { x: ((1 - p.x) * vw * scale + ox) / width, y: (p.y * vh * scale + oy) / height };
}
function updateModeLabels() {
  $('left-score-label').textContent = selectedMode === 'ai' ? 'PLAYER · HUMAN' : 'PLAYER 1 · HUMAN';
  $('right-score-label').textContent = selectedMode === 'ai' ? 'AI OPPONENT' : 'PLAYER 2 · HUMAN';
  $('game-mode-tag').textContent = selectedMode === 'ai' ? 'SOLO · VS AI' : 'LOCAL TWO-PLAYER';
  $('left-hand').previousElementSibling.textContent = selectedMode === 'ai' ? 'PLAYER HAND' : 'PLAYER 1';
  $('right-hand').previousElementSibling.textContent = selectedMode === 'ai' ? 'AI PADDLE' : 'PLAYER 2';
}
function resetLocks() {
  lockedHands = { left: null, right: null };
  lockCandidates = { left: null, right: null };
  lockLostAt = { left: null, right: null };
  $('player-one-state').textContent = 'MOVE HAND INTO ZONE';
  $('player-two-state').textContent = selectedMode === 'ai' ? 'AI READY' : 'MOVE HAND INTO ZONE';
  $('player-one-state').className = 'connection-state';
  $('player-two-state').className = selectedMode === 'ai' ? 'connection-state connected' : 'connection-state';
  $('ready-countdown').textContent = '—';
  $('ready-message').textContent = selectedMode === 'ai'
    ? 'Place one hand inside the cyan area to connect.'
    : 'Place one hand in each coloured area to connect both players.';
}
function slotsForMode() {
  return selectedMode === 'ai'
    ? [{ key: 'left', xMin: 0.04, xMax: 0.48, label: 'PLAYER 1' }]
    : [
        { key: 'left', xMin: 0.03, xMax: 0.48, label: 'PLAYER 1' },
        { key: 'right', xMin: 0.52, xMax: 0.97, label: 'PLAYER 2' },
      ];
}
function inLockZone(hand, slot) {
  return hand.palm.x >= slot.xMin && hand.palm.x <= slot.xMax
    && hand.palm.y >= 0.08 && hand.palm.y <= 0.92;
}
function updateLocking(time) {
  if (gamePhase !== 'ready' && gamePhase !== 'countdown') return;
  const live = hands.filter((hand) => !hand.held);
  const slots = slotsForMode();
  const usedIds = new Set(Object.values(lockedHands).filter(Boolean).map((lock) => lock.id));

  for (const slot of slots) {
    const current = lockedHands[slot.key];
    if (current) {
      const stillThere = live.find((hand) => hand.id === current.id && inLockZone(hand, slot));
      if (stillThere) {
        lockLostAt[slot.key] = null;
      } else {
        if (lockLostAt[slot.key] === null) lockLostAt[slot.key] = time;
        if (time - lockLostAt[slot.key] > 0.45) {
          lockedHands[slot.key] = null;
          lockCandidates[slot.key] = null;
          lockLostAt[slot.key] = null;
        }
      }
    }

    if (!lockedHands[slot.key]) {
      const candidate = live.find((hand) => !usedIds.has(hand.id) && inLockZone(hand, slot));
      if (!candidate) {
        lockCandidates[slot.key] = null;
        continue;
      }
      const previousCandidate = lockCandidates[slot.key];
      if (!previousCandidate || previousCandidate.id !== candidate.id) {
        lockCandidates[slot.key] = { id: candidate.id, since: time };
      } else if (time - previousCandidate.since >= 0.65) {
        lockedHands[slot.key] = { id: candidate.id };
        usedIds.add(candidate.id);
        lockCandidates[slot.key] = null;
        const playerLabel = slot.key === 'left' ? 'PLAYER 1' : 'PLAYER 2';
        toast(playerLabel + ' CONNECTED');
      }
    }
  }

  const leftReady = Boolean(lockedHands.left);
  const rightReady = selectedMode === 'ai' || Boolean(lockedHands.right);
  $('player-one-state').textContent = leftReady ? 'PLAYER 1 CONNECTED' : 'MOVE HAND INTO ZONE';
  $('player-one-state').className = 'connection-state' + (leftReady ? ' connected' : '');
  $('player-two-state').textContent = selectedMode === 'ai'
    ? 'AI READY'
    : rightReady ? 'PLAYER 2 CONNECTED' : 'MOVE HAND INTO ZONE';
  $('player-two-state').className = 'connection-state' + (rightReady ? ' connected' : '');

  const allReady = leftReady && rightReady;
  if (allReady && gamePhase === 'ready') {
    gamePhase = 'countdown';
    countdownRemaining = 3;
    $('ready-message').textContent = 'Players connected. Get ready!';
    toast('ALL PLAYERS CONNECTED');
  } else if (!allReady && gamePhase === 'countdown') {
    gamePhase = 'ready';
    countdownRemaining = 3;
    $('ready-message').textContent = 'Connection lost. Return your hand(s) to the marked areas.';
    $('ready-countdown').textContent = '—';
  }
}
function openReadyScreen() {
  gamePhase = 'ready';
  matchFinished = false;
  updateModeLabels();
  physics.reset();
  resetLocks();
  $('btn-next-game').hidden = true;
  $('ready-screen').hidden = false;
  $('ready-screen').classList.remove('gone');
  $('mode-label').textContent = selectedMode === 'ai' ? 'AI OPPONENT' : 'PLAYER 2';
  $('player-two-role').textContent = selectedMode === 'ai' ? 'AI CONTROLLED · RIGHT SIDE' : 'CORAL ZONE · RIGHT SIDE';
  setStatus('Waiting for players', 'warn');
  $('gesture').textContent = 'HAND LOCK';
}
function startMatch() {
  gamePhase = 'playing';
  matchFinished = false;
  $('ready-screen').classList.add('gone');
  setTimeout(() => { if (gamePhase === 'playing') $('ready-screen').hidden = true; }, 380);
  physics.startGame(selectedMode);
  $('gesture').textContent = selectedMode === 'ai' ? 'VS AI' : 'TWO-HAND DUEL';
  $('hint').textContent = selectedMode === 'ai'
    ? 'Move your hand to control the cyan paddle. The AI controls the coral paddle.'
    : 'Player 1: left zone · Player 2: right zone. Move your palms to return the ball.';
  setStatus('Players connected', 'ok');
  toast('MATCH STARTING · 150 SECONDS');
}
async function startCamera() {
  $('start').classList.add('gone');
  setStatus('Starting camera…', 'warn');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false,
    });
    video.srcObject = stream;
    await video.play();
    cameraOn = true;
    document.body.classList.add('feed');
    setStatus('Loading hand tracking…', 'warn');
    await tracker.init();
    openReadyScreen();
    toast('Camera ready · enter the marked zones');
  } catch (error) {
    console.error(error);
    setStatus('Camera unavailable', 'warn');
    $('hint').textContent = 'Allow camera access, then try again. Keep both hands visible and well lit.';
    $('start').classList.remove('gone');
  }
}
$('btn-cam').onclick = startCamera;
$('btn-feed').onclick = () => document.body.classList.toggle('feed');
$('btn-next-game').onclick = openReadyScreen;
$('mode-two-player').onclick = () => {
  selectedMode = 'two-player';
  updateModeLabels();
  document.querySelectorAll('[data-mode]').forEach((button) => button.classList.toggle('selected', button.dataset.mode === selectedMode));
  $('mode-description').textContent = 'Connect one hand in each marked area. Two players share the same camera.';
};
$('mode-ai').onclick = () => {
  selectedMode = 'ai';
  updateModeLabels();
  document.querySelectorAll('[data-mode]').forEach((button) => button.classList.toggle('selected', button.dataset.mode === selectedMode));
  $('mode-description').textContent = 'Use one hand in the cyan area. The AI controls the opposite paddle.';
};

function assignedHands() {
  const result = [];
  for (const key of ['left', 'right']) {
    const lock = lockedHands[key];
    if (!lock) continue;
    const hand = hands.find((item) => item.id === lock.id && !item.held);
    if (hand) result.push({ ...hand, id: key === 'left' ? 'Left' : 'Right' });
  }
  return result;
}
function updateHands(dt, freshFrame = false) {
  if (freshFrame && gamePhase === 'playing') physics.updatePaddles(assignedHands(), dt);
  const live = assignedHands();
  $('left-hand').textContent = live.some((hand) => hand.id === 'Left') ? 'CONNECTED' : 'NOT FOUND';
  $('right-hand').textContent = selectedMode === 'ai' ? 'AI' : live.some((hand) => hand.id === 'Right') ? 'CONNECTED' : 'NOT FOUND';
  if (gamePhase === 'finished') {
    setStatus('Match finished', 'ok');
    $('gesture').textContent = 'MATCH COMPLETE';
  } else if (gamePhase === 'playing') {
    setStatus('Players connected', 'ok');
  } else if (cameraOn && (gamePhase === 'ready' || gamePhase === 'countdown')) {
    setStatus(gamePhase === 'countdown' ? 'Starting soon' : 'Locking hands', 'warn');
  }
}
function drawHands() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (gamePhase === 'ready' || gamePhase === 'countdown') {
    for (const slot of slotsForMode()) {
      const x = slot.xMin * width, w = (slot.xMax - slot.xMin) * width;
      ctx.save();
      ctx.fillStyle = slot.key === 'left' ? 'rgba(55,217,255,.075)' : 'rgba(255,107,114,.075)';
      ctx.strokeStyle = slot.key === 'left' ? '#37d9ff' : '#ff6b72';
      ctx.lineWidth = 2;
      ctx.setLineDash([9, 7]);
      ctx.fillRect(x, height * 0.08, w, height * 0.84);
      ctx.strokeRect(x, height * 0.08, w, height * 0.84);
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 12px system-ui';
      ctx.fillText(slot.label + ' · HAND ZONE', x + 12, height * 0.08 + 22);
      ctx.restore();
    }
  }
  for (const hand of hands.filter((item) => !item.held)) {
    const points = hand.lm.map((p) => ({ x: p.x * width, y: p.y * height }));
    const isLocked = Object.values(lockedHands).some((lock) => lock && lock.id === hand.id);
    ctx.save();
    ctx.lineWidth = isLocked ? 3 : 1.6;
    ctx.strokeStyle = isLocked ? '#70ffb4' : hand.id === 'Left' ? '#8df7ff' : '#ff9ca1';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = isLocked ? 16 : 7;
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath(); ctx.moveTo(points[a].x, points[a].y); ctx.lineTo(points[b].x, points[b].y); ctx.stroke();
    }
    for (const p of points) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    }
    ctx.restore();
  }
}

let previous = performance.now() / 1000;
let previousHandFrame = 0;
function frame(now) {
  const time = now / 1000;
  const elapsed = Math.max(0.001, time - previous);
  const dt = Math.min(0.04, elapsed);
  previous = time;
  let freshHandFrame = false;
  let handDt = dt;
  if (cameraOn && tracker.ready && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    handDt = previousHandFrame ? Math.min(0.08, Math.max(0.008, time - previousHandFrame)) : 1 / 30;
    previousHandFrame = time;
    const detected = tracker.detect(video, now);
    hands = gestures.update(detected, time, mapPoint, (video.videoWidth || 16) / (video.videoHeight || 9)).hands;
    freshHandFrame = true;
    updateLocking(time);
  }
  if (gamePhase === 'countdown') {
    countdownRemaining -= elapsed;
    $('ready-countdown').textContent = String(Math.max(1, Math.ceil(countdownRemaining)));
    if (countdownRemaining <= 0) startMatch();
  }
  updateHands(handDt, freshHandFrame);
  physics.update(dt, elapsed);
  drawHands();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'r' && cameraOn && gamePhase === 'finished') openReadyScreen();
});
