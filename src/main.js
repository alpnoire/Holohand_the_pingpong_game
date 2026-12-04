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
camera.position.set(0, 0, 11.5);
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
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1400);
}
const physics = new PhysicsWorld(scene, camera, (event, value) => {
  if (event === 'SCORE') {
    $('left-score').textContent = String(value.left);
    $('right-score').textContent = String(value.right);
    $('rally-score').textContent = String(value.rally);
  }
  if (event === 'HANDS') $('hand-count').textContent = String(value);
  if (event === 'TIME') {
    const seconds = Math.max(0, Number(value) || 0);
    const minutes = Math.floor(seconds / 60);
    const remainder = String(seconds % 60).padStart(2, '0');
    $('match-time').textContent = minutes + ':' + remainder;
    $('match-time').classList.toggle('urgent', seconds <= 10);
  }
  if (event === 'MATCH_END') {
    matchFinished = true;
    const result = value.winner === null
      ? 'MATCH DRAW ' + value.left + '–' + value.right
      : (value.winner === 'left' ? 'PLAYER 1' : 'PLAYER 2') + ' WINS ' + value.left + '–' + value.right;
    setStatus('Match finished', 'ok');
    $('hint').textContent = result + '. Choose NEXT GAME for a fresh round.';
    $('btn-next-game').hidden = false;
    toast('TIME UP · ' + result);
  }
  if (event === 'HIT') {
    const label = value.player === 'left' ? 'PLAYER 1' : 'PLAYER 2';
    toast(value.swing > 7 ? '🔥 SMASH! ' + label + ' · ' + value.speed : label + ' returns · ' + value.speed);
  }
  if (event === 'POINT') toast(value === 'left' ? 'Point to Player 1!' : 'Point to Player 2!');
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
function setStatus(text, cls = '') {
  $('status').textContent = text;
  $('status').className = cls;
}
async function startCamera() {
  $('start').classList.add('gone');
  setStatus('Starting cameraÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦', 'warn');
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
    matchFinished = false;
    $('btn-next-game').hidden = true;
    physics.startGame();
    setStatus('Show both hands', 'warn');
    toast('Player 1: left hand · Player 2: right hand');
  } catch (error) {
    console.error(error);
    setStatus('Camera unavailable', 'warn');
    $('hint').textContent = 'Allow camera access, then reload. Keep both hands visible and well lit.';
    $('start').classList.remove('gone');
  }
}
$('btn-cam').onclick = startCamera;
$('btn-feed').onclick = () => document.body.classList.toggle('feed');
function startNextGame() {
  if (!cameraOn) return;
  matchFinished = false;
  $('btn-next-game').hidden = true;
  physics.startGame();
  $('hint').textContent = 'New 60-second match. Show both hands to begin.';
  $('gesture').textContent = 'TWO-HAND DUEL';
  toast('Next game · get both hands ready');
}
$('btn-next-game').onclick = startNextGame;

function updateHands(dt, freshFrame = false) {
  const live = hands.filter((hand) => !hand.held);
  const left = live.some((hand) => hand.id === 'Left');
  const right = live.some((hand) => hand.id === 'Right');
  // Estimate paddle velocity only when MediaPipe has delivered a new camera frame.
  if (freshFrame) physics.updatePaddles(live, dt);
  $('left-hand').textContent = left ? 'CONNECTED' : 'NOT FOUND';
  $('right-hand').textContent = right ? 'CONNECTED' : 'NOT FOUND';
  if (matchFinished) {
    setStatus('Match finished', 'ok');
    $('gesture').textContent = 'MATCH COMPLETE';
  } else if (left && right) {
    setStatus('Both players ready', 'ok');
    $('gesture').textContent = 'TWO-HAND DUEL';
    $('hint').textContent = 'Player 1: left hand · Player 2: right hand · Move your palms to return the ball.';
  } else if (cameraOn) {
    setStatus('Find both hands', 'warn');
    $('gesture').textContent = 'WAITING FOR 2 HANDS';
    $('hint').textContent = 'Keep both hands visible. Each hand controls its own paddle.';
  }
}

function drawHands() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  for (const hand of hands.filter((item) => !item.held)) {
    const points = hand.lm.map((p) => ({ x: p.x * width, y: p.y * height }));
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = hand.id === 'Left' ? '#8df7ff' : '#ff9ca1';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 9;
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
  }
  updateHands(handDt, freshHandFrame);
  physics.update(dt, elapsed);
  drawHands();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'r' && cameraOn) {
    startNextGame();
  }
});


