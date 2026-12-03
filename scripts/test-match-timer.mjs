import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PhysicsWorld } from '../src/physicsWorld.js';

const events = [];
const world = new PhysicsWorld(new THREE.Scene(), new THREE.PerspectiveCamera(), (name, value) => events.push({ name, value }));

world.startGame();
assert.equal(world.matchTimeRemaining, 60);
world.serve();
world.waitingForServe = true;
assert.equal(world.matchStarted, true);
world.scorePoint('left');
assert.equal(world.scores.left, 1);
world.update(0.04, 30);
assert.equal(Math.ceil(world.matchTimeRemaining), 30);
assert.ok(events.some((event) => event.name === 'TIME' && event.value === 30));
world.update(0.04, 30);
assert.equal(world.matchEnded, true);
assert.equal(world.playing, false);
assert.ok(events.some((event) => event.name === 'MATCH_END' && event.value.winner === 'left'));
assert.equal(events.findLast((event) => event.name === 'MATCH_END').value.left, 1);

world.startGame();
assert.equal(world.matchTimeRemaining, 60);
assert.equal(world.matchEnded, false);
world.serve();
world.waitingForServe = true;
world.update(0.04, 60);
assert.ok(events.some((event) => event.name === 'MATCH_END' && event.value.winner === null));

console.log('PASS: real-time countdown, point scoring, winner detection, tied match, and restart.');
