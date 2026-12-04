import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PhysicsWorld } from '../src/physicsWorld.js';

const events = [];
const world = new PhysicsWorld(new THREE.Scene(), new THREE.PerspectiveCamera(), (name, value) => events.push({ name, value }));

world.startGame();
assert.equal(world.matchTimeRemaining, 150);
world.serve();
world.waitingForServe = true;
assert.equal(world.matchStarted, true);
world.scorePoint('left');
assert.equal(world.scores.left, 1);
world.update(0.04, 120);
assert.equal(Math.ceil(world.matchTimeRemaining), 30);
assert.ok(events.some((event) => event.name === 'TIME' && event.value === 30));
world.update(0.04, 30);
assert.equal(world.matchEnded, true);
assert.equal(world.playing, false);
assert.ok(events.some((event) => event.name === 'MATCH_END' && event.value.winner === 'left'));
assert.equal(events.findLast((event) => event.name === 'MATCH_END').value.left, 1);

world.startGame();
assert.equal(world.matchTimeRemaining, 150);
assert.equal(world.matchEnded, false);
world.serve();
world.waitingForServe = true;
world.update(0.04, 150);
assert.ok(events.some((event) => event.name === 'MATCH_END' && event.value.winner === null));

// Swept paddle collision must catch a fast crossing even when neither endpoint overlaps.
const collisionWorld = new PhysicsWorld(new THREE.Scene(), new THREE.PerspectiveCamera());
collisionWorld.paddles.left.visible = true;
collisionWorld.paddles.right.visible = true;
const leftX = collisionWorld.paddles.left.position.x;
collisionWorld.ballVelocity.set(-12.8, 0);
assert.equal(collisionWorld.handlePaddleCollision('left', leftX + 0.8, 0, leftX - 0.8, 0), true);
assert.ok(collisionWorld.ballVelocity.x > 0, 'left paddle must send the ball back into court');
assert.ok(collisionWorld.ballPosition.x > leftX, 'ball must be separated from the paddle after impact');

const missWorld = new PhysicsWorld(new THREE.Scene(), new THREE.PerspectiveCamera());
missWorld.paddles.left.visible = true;
missWorld.ballVelocity.set(-12.8, 0);
assert.equal(missWorld.handlePaddleCollision('left', missWorld.paddles.left.position.x + 0.8, 1.2, missWorld.paddles.left.position.x - 0.8, 1.2), false);

// AI mode owns the right paddle and moves it toward an incoming ball.
const aiWorld = new PhysicsWorld(new THREE.Scene(), new THREE.PerspectiveCamera());
aiWorld.startGame('ai');
aiWorld.ballPosition.set(0, 1.4);
aiWorld.ballVelocity.set(6, 0);
aiWorld.update(1 / 30, 1 / 30);
assert.equal(aiWorld.paddles.right.visible, true);
assert.ok(aiWorld.paddles.right.position.y > 0, 'AI paddle should react to a ball approaching its side');

console.log('PASS: timer, scoring, winner/draw, restart, swept collisions, clean misses, and AI paddle control.');
