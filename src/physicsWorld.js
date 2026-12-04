import * as THREE from 'three';

export class PhysicsWorld {
  constructor(scene, camera, onEvent = () => {}) {
    this.scene = scene;
    this.camera = camera;
    this.onEvent = onEvent;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.hit = new THREE.Vector3();
    this.handPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.35);
    // Landscape court: long axis is horizontal, paddles face one another.
    this.bounds = { x: 4.25, y: 2.72 };
    this.paddleX = this.bounds.x - 0.72;
    this.ballRadius = 0.16;
    this.paddleRadius = 0.49;
    this.scores = { left: 0, right: 0 };
    this.rally = 0;
    this.matchDuration = 150;
    this.matchTimeRemaining = this.matchDuration;
    this.matchStarted = false;
    this.matchEnded = false;
    this.lastTimerSecond = this.matchDuration;
    this.playing = false;
    this.waitingForServe = false;
    this.serveTimer = 0;
    this.hitCooldown = 0;
    this.previous = { left: null, right: null };
    this.paddleVelocity = { left: new THREE.Vector2(), right: new THREE.Vector2() };
    this.filteredPaddleVelocity = { left: new THREE.Vector2(), right: new THREE.Vector2() };
    this.ballSpeed = 6.1;
    this.minBallSpeed = 6.1;
    this.maxBallSpeed = 12.8;
    this.speedGainPerHit = 0.38;
    this.maxHandSwingSpeed = 13.5;
    this.mode = 'two-player';
    this.aiReactionSpeed = 5.2;
    this.ballPosition = new THREE.Vector2(0, 0);
    this.ballVelocity = new THREE.Vector2(0, 0);

    scene.add(new THREE.HemisphereLight(0xd9f3ff, 0x10251f, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(-3, 5, 8);
    scene.add(key);
    this.buildCourt();

    this.paddles = {
      left: this.buildPaddle(0x37d9ff, 0.92, Math.PI / 2),
      right: this.buildPaddle(0xff6b72, 0.92, -Math.PI / 2),
    };
    this.paddles.left.position.set(-this.paddleX, 0, 0.92);
    this.paddles.right.position.set(this.paddleX, 0, 0.92);

    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(this.ballRadius, 32, 24),
      new THREE.MeshStandardMaterial({
        color: 0xffdc58, roughness: 0.28, metalness: 0.04,
        emissive: 0x9c6b08, emissiveIntensity: 0.22,
      }),
    );
    this.ball.position.set(0, 0, 0.72);
    scene.add(this.ball);

    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 24),
      new THREE.MeshBasicMaterial({ color: 0x020b0b, transparent: true, opacity: 0.34 }),
    );
    this.ballShadow.position.set(0, 0, 0.34);
    scene.add(this.ballShadow);

    this.trailPoints = [];
    this.trailGeometry = new THREE.BufferGeometry();
    this.trail = new THREE.Line(
      this.trailGeometry,
      new THREE.LineBasicMaterial({ color: 0xffdf72, transparent: true, opacity: 0.48 }),
    );
    scene.add(this.trail);
  }

  buildCourt() {
    const table = new THREE.Mesh(
      new THREE.PlaneGeometry(this.bounds.x * 2 + 0.28, this.bounds.y * 2 + 0.28),
      new THREE.MeshStandardMaterial({ color: 0x12634f, roughness: 0.72, metalness: 0.08 }),
    );
    table.position.z = 0.12;
    this.scene.add(table);

    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(this.bounds.x * 2 + 0.28, this.bounds.y * 2 + 0.28)),
      new THREE.LineBasicMaterial({ color: 0xe9fff8, transparent: true, opacity: 0.85 }),
    );
    border.position.z = 0.14;
    this.scene.add(border);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xeafff7 });
    const line = (w, h, x, y) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lineMat);
      mesh.position.set(x, y, 0.145);
      this.scene.add(mesh);
    };
    // Centre net runs vertically across the narrow side of the landscape table.
    line(0.025, this.bounds.y * 2, 0, 0);
    line(this.bounds.x * 2, 0.025, 0, -this.bounds.y + 0.18);
    line(this.bounds.x * 2, 0.025, 0, this.bounds.y - 0.18);

    const net = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, this.bounds.y * 2 + 0.3, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xd8e8e4, roughness: 0.85, transparent: true, opacity: 0.78 }),
    );
    net.position.set(0, 0, 0.43);
    this.scene.add(net);
    const netTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, this.bounds.y * 2 + 0.35, 0.13),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    );
    netTop.position.set(0, 0, 0.45);
    this.scene.add(netTop);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 20),
      new THREE.MeshStandardMaterial({ color: 0x091522, roughness: 0.95, transparent: true, opacity: 0.8 }),
    );
    floor.position.z = -0.22;
    this.scene.add(floor);
  }

  buildPaddle(color, z, rotation) {
    const group = new THREE.Group();
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(this.paddleRadius, 40),
      new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.08, emissive: color, emissiveIntensity: 0.13 }),
    );
    face.position.z = 0.02;
    group.add(face);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(this.paddleRadius, 0.045, 8, 48),
      new THREE.MeshStandardMaterial({ color: 0xf0fbff, metalness: 0.35, roughness: 0.3 }),
    );
    rim.position.z = 0.04;
    group.add(rim);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.62, 0.11),
      new THREE.MeshStandardMaterial({ color: 0x9a6747, roughness: 0.75 }),
    );
    handle.position.set(0, -0.5, -0.015);
    group.add(handle);
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(this.paddleRadius * 1.25, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.08 }),
    );
    glow.position.z = -0.02;
    group.add(glow);
    group.rotation.z = rotation;
    group.position.z = z;
    this.scene.add(group);
    return group;
  }

  worldPoint(nx, ny) {
    this.pointer.set(nx * 2 - 1, 1 - ny * 2);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    this.raycaster.ray.intersectPlane(this.handPlane, this.hit);
    return this.hit.clone();
  }

  updatePaddles(hands, dt) {
    const players = [
      { key: 'left', id: 'Left', x: -this.paddleX },
      { key: 'right', id: 'Right', x: this.paddleX },
    ];
    for (const player of players) {
      const hand = hands.find((item) => item.id === player.id && !item.held);
      const paddle = this.paddles[player.key];
      if (!hand) {
        paddle.visible = false;
        this.previous[player.key] = null;
        this.paddleVelocity[player.key].set(0, 0);
        this.filteredPaddleVelocity[player.key].multiplyScalar(0.35);
        continue;
      }
      const point = this.worldPoint(hand.palm.x, hand.palm.y);
      const y = THREE.MathUtils.clamp(point.y, -this.bounds.y + this.paddleRadius, this.bounds.y - this.paddleRadius);
      const current = new THREE.Vector2(player.x, y);
      if (this.previous[player.key]) {
        const measured = current.clone().sub(this.previous[player.key])
          .divideScalar(Math.max(dt, 0.008)).clampLength(0, this.maxHandSwingSpeed);
        // Filter tracking jitter without throwing away quick intentional swings.
        this.paddleVelocity[player.key].copy(measured);
        this.filteredPaddleVelocity[player.key].lerp(measured, measured.length() > 3.2 ? 0.82 : 0.48);
      } else {
        this.paddleVelocity[player.key].set(0, 0);
        this.filteredPaddleVelocity[player.key].set(0, 0);
      }
      this.previous[player.key] = current.clone();
      paddle.position.set(player.x, y, 0.92);
      paddle.visible = true;
    }
    const ready = players.every((player) => this.paddles[player.key].visible);
    this.onEvent('HANDS', ready ? 2 : players.filter((player) => this.paddles[player.key].visible).length);
    return ready;
  }

  startGame(mode = 'two-player') {
    this.mode = mode;
    this.playing = true;
    this.scores = { left: 0, right: 0 };
    this.rally = 0;
    this.matchTimeRemaining = this.matchDuration;
    this.matchStarted = false;
    this.matchEnded = false;
    this.lastTimerSecond = this.matchDuration;
    this.waitingForServe = true;
    this.serveTimer = 0.8;
    this.onEvent('SCORE', { ...this.scores, rally: 0 });
    this.onEvent('TIME', this.matchDuration);
    this.onEvent('STATUS', 'Show both hands to control both paddles');
  }

  serve() {
    const direction = Math.random() < 0.5 ? -1 : 1;
    this.ballPosition.set(0, (Math.random() - 0.5) * 0.7);
    this.ballSpeed = this.minBallSpeed;
    this.ballVelocity.set(direction * this.ballSpeed, (Math.random() - 0.5) * 1.4);
    this.ball.position.set(this.ballPosition.x, this.ballPosition.y, 0.72);
    this.matchStarted = true;
    this.waitingForServe = false;
    this.onEvent("TIME", Math.ceil(this.matchTimeRemaining));
    this.hitCooldown = 0.18;
    this.trailPoints.length = 0;
    this.onEvent('SERVE');
  }

  handlePaddleCollision(key, fromX, fromY, toX, toY) {
    const paddle = this.paddles[key];
    if (!paddle.visible) return false;
    const dx = toX - fromX;
    const dy = toY - fromY;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq > 1e-10
      ? THREE.MathUtils.clamp(((paddle.position.x - fromX) * dx + (paddle.position.y - fromY) * dy) / lengthSq, 0, 1)
      : 0;
    const contactX = fromX + dx * t;
    const contactY = fromY + dy * t;
    const offsetX = contactX - paddle.position.x;
    const offsetY = contactY - paddle.position.y;
    const combinedRadius = this.paddleRadius + this.ballRadius;
    if (offsetX * offsetX + offsetY * offsetY > combinedRadius * combinedRadius) return false;

    // Only accept an impact arriving from the court-facing side.
    if ((key === 'left' && this.ballVelocity.x >= 0) || (key === 'right' && this.ballVelocity.x <= 0)) return false;

    // Resolve the ball to the impact side before applying the return impulse.
    // This prevents it remaining embedded in the paddle and being detected twice.
    const normalLength = Math.hypot(offsetX, offsetY) || 1;
    const nx = offsetX / normalLength;
    const ny = offsetY / normalLength;
    this.ballPosition.set(
      paddle.position.x + nx * (combinedRadius + 0.012),
      paddle.position.y + ny * (combinedRadius + 0.012),
    );
    // Keep the rebound on the correct side even for a near-edge contact.
    this.ballPosition.x = key === 'left'
      ? Math.max(this.ballPosition.x, paddle.position.x + combinedRadius * 0.72)
      : Math.min(this.ballPosition.x, paddle.position.x - combinedRadius * 0.72);
    this.hitPaddle(key);
    return true;
  }

  hitPaddle(key) {
    const paddle = this.paddles[key];
    const offset = THREE.MathUtils.clamp(
      (this.ballPosition.y - paddle.position.y) / this.paddleRadius, -1, 1,
    );
    const swing = this.filteredPaddleVelocity[key];
    const swingSpeed = Math.abs(swing.y);
    // A faster physical swing transfers more energy to the ball.
    this.ballSpeed = Math.min(
      this.maxBallSpeed,
      Math.max(this.minBallSpeed, this.ballVelocity.length()) + this.speedGainPerHit + swingSpeed * 0.24,
    );
    // Contact point determines angle; paddle velocity adds topspin/sidespin-like vertical impulse.
    const angle = offset * 0.78 + THREE.MathUtils.clamp(swing.y * 0.095, -0.72, 0.72);
    const direction = key === 'left' ? 1 : -1;
    this.ballVelocity.set(
      direction * Math.cos(angle) * this.ballSpeed,
      Math.sin(angle) * this.ballSpeed,
    );
    this.ballVelocity.clampLength(this.minBallSpeed, this.maxBallSpeed);
    this.rally++;
    this.hitCooldown = 0.075;
    this.onEvent('HIT', {
      player: key, rally: this.rally, speed: Math.round(this.ballVelocity.length() * 10) / 10,
      swing: Math.round(swingSpeed * 10) / 10,
    });
    this.onEvent('SCORE', { ...this.scores, rally: this.rally });
  }

  endMatch() {
    if (this.matchEnded) return;
    this.matchEnded = true;
    this.playing = false;
    this.waitingForServe = true;
    this.ballVelocity.set(0, 0);
    this.onEvent("TIME", 0);
    const winner = this.scores.left === this.scores.right
      ? null
      : (this.scores.left > this.scores.right ? "left" : "right");
    this.onEvent("MATCH_END", { left: this.scores.left, right: this.scores.right, winner });
  }

  scorePoint(winner) {
    this.scores[winner]++;
    this.waitingForServe = true;
    this.serveTimer = 1.1;
    this.rally = 0;
    this.ballVelocity.set(0, 0);
    this.trailPoints.length = 0;
    this.onEvent('POINT', winner);
    this.onEvent('SCORE', { ...this.scores, rally: 0 });
  }

  updateAIPaddle(dt) {
    const paddle = this.paddles.right;
    if (this.mode !== 'ai') return;
    paddle.visible = true;
    let targetY = 0;
    if (this.ballVelocity.x > 0 && this.ballPosition.x < this.paddleX) {
      const travel = (this.paddleX - this.ballPosition.x) / Math.max(2.5, this.ballVelocity.x);
      targetY = this.ballPosition.y + this.ballVelocity.y * travel * 0.72;
      const wall = this.bounds.y - this.ballRadius;
      const span = wall * 2;
      const folded = ((targetY + wall) % (span * 2) + span * 2) % (span * 2);
      targetY = folded <= span ? folded - wall : wall - (folded - span);
    }
    targetY = THREE.MathUtils.clamp(targetY, -this.bounds.y + this.paddleRadius, this.bounds.y - this.paddleRadius);
    const currentY = paddle.position.y;
    const maxStep = this.aiReactionSpeed * Math.min(dt, 0.05);
    const nextY = currentY + THREE.MathUtils.clamp(targetY - currentY, -maxStep, maxStep);
    this.paddleVelocity.right.set(0, (nextY - currentY) / Math.max(dt, 0.008));
    this.filteredPaddleVelocity.right.lerp(this.paddleVelocity.right, 0.3);
    paddle.position.set(this.paddleX, nextY, 0.92);
  }

  update(dt, elapsedTime = dt) {
    if (!this.playing) return;
    this.updateAIPaddle(dt);
    // Use wall-clock elapsed time for the match clock, even when rendering slows down.
    // The clock begins on the first serve and continues through point resets.
    if (this.matchStarted && !this.matchEnded) {
      this.matchTimeRemaining = Math.max(0, this.matchTimeRemaining - elapsedTime);
      const second = Math.ceil(this.matchTimeRemaining);
      if (second !== this.lastTimerSecond) {
        this.lastTimerSecond = second;
        this.onEvent("TIME", second);
      }
      if (this.matchTimeRemaining <= 0) {
        this.endMatch();
        return;
      }
    }
    // Fixed substeps keep paddle/ball collisions accurate even when the frame rate dips.
    let remaining = Math.min(dt, 0.08);
    const substep = 1 / 120;
    while (remaining > 0) {
      const step = Math.min(substep, remaining);
      remaining -= step;
      this.hitCooldown = Math.max(0, this.hitCooldown - step);

      if (this.waitingForServe) {
        this.serveTimer -= step;
        if (this.serveTimer <= 0) {
          const bothReady = this.paddles.left.visible && this.paddles.right.visible;
          if (bothReady) this.serve();
          else this.serveTimer = 0.25;
        }
        continue;
      }

      const previousX = this.ballPosition.x;
      const previousY = this.ballPosition.y;
      this.ballPosition.addScaledVector(this.ballVelocity, step);

      // Rebound from the long top and bottom edges of the horizontal table.
      const wall = this.bounds.y - this.ballRadius;
      if (this.ballPosition.y > wall || this.ballPosition.y < -wall) {
        this.ballPosition.y = THREE.MathUtils.clamp(this.ballPosition.y, -wall, wall);
        this.ballVelocity.y *= -0.96;
      }

      // Swept-circle collision checks the complete ball path against each round paddle.
      // Unlike a thin X-plane test, this catches fast balls and edge contacts before tunnelling.
      if (this.hitCooldown <= 0 && this.ballVelocity.x < 0) {
        this.handlePaddleCollision('left', previousX, previousY, this.ballPosition.x, this.ballPosition.y);
      } else if (this.hitCooldown <= 0 && this.ballVelocity.x > 0) {
        this.handlePaddleCollision('right', previousX, previousY, this.ballPosition.x, this.ballPosition.y);
      }

      // A miss is scored as soon as the ball clears the paddle line.
      if (this.ballPosition.x < -this.bounds.x - 0.12) this.scorePoint('right');
      else if (this.ballPosition.x > this.bounds.x + 0.12) this.scorePoint('left');

      if (!this.waitingForServe) {
        this.ballVelocity.multiplyScalar(Math.exp(-0.018 * step));
        this.ball.position.set(this.ballPosition.x, this.ballPosition.y, 0.72);
        this.ball.rotation.x += step * this.ballVelocity.y * 1.05;
        this.ball.rotation.y += step * this.ballVelocity.x * 1.05;
        this.ballShadow.position.x = this.ballPosition.x;
        this.ballShadow.position.y = this.ballPosition.y;
        this.ballShadow.material.opacity = THREE.MathUtils.clamp(
          0.34 - this.ballVelocity.length() * 0.016, 0.10, 0.34,
        );
        this.trailPoints.push(new THREE.Vector3(this.ballPosition.x, this.ballPosition.y, 0.68));
        if (this.trailPoints.length > 16) this.trailPoints.shift();
        if (this.trailPoints.length >= 2) this.trailGeometry.setFromPoints(this.trailPoints);
      }
    }
  }

  reset() {
    this.playing = false;
    this.waitingForServe = true;
    this.ballPosition.set(0, 0);
    this.ballVelocity.set(0, 0);
    this.ball.position.set(0, 0, 0.72);
    this.scores = { left: 0, right: 0 };
    this.rally = 0;
    this.matchTimeRemaining = this.matchDuration;
    this.matchStarted = false;
    this.matchEnded = false;
    this.lastTimerSecond = this.matchDuration;
    this.onEvent("TIME", this.matchDuration);
    for (const key of ['left', 'right']) {
      this.previous[key] = null;
      this.paddleVelocity[key].set(0, 0);
      this.filteredPaddleVelocity[key].set(0, 0);
      this.paddles[key].visible = false;
    }
    this.trailPoints.length = 0;
    this.trailGeometry.setDrawRange(0, 0);
    this.onEvent('SCORE', { ...this.scores, rally: 0 });
  }
}

