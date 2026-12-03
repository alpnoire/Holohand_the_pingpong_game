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
    this.playing = false;
    this.waitingForServe = false;
    this.serveTimer = 0;
    this.hitCooldown = 0;
    this.previous = { left: null, right: null };
    this.paddleVelocity = { left: new THREE.Vector2(), right: new THREE.Vector2() };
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
        continue;
      }
      const point = this.worldPoint(hand.palm.x, hand.palm.y);
      const y = THREE.MathUtils.clamp(point.y, -this.bounds.y + this.paddleRadius, this.bounds.y - this.paddleRadius);
      const current = new THREE.Vector2(player.x, y);
      if (this.previous[player.key]) {
        this.paddleVelocity[player.key].copy(current).sub(this.previous[player.key])
          .divideScalar(Math.max(dt, 0.008)).clampLength(0, 15);
      } else {
        this.paddleVelocity[player.key].set(0, 0);
      }
      this.previous[player.key] = current.clone();
      paddle.position.set(player.x, y, 0.92);
      paddle.visible = true;
    }
    const ready = players.every((player) => this.paddles[player.key].visible);
    this.onEvent('HANDS', ready ? 2 : players.filter((player) => this.paddles[player.key].visible).length);
    return ready;
  }

  startGame() {
    this.playing = true;
    this.scores = { left: 0, right: 0 };
    this.rally = 0;
    this.waitingForServe = true;
    this.serveTimer = 0.8;
    this.onEvent('SCORE', { ...this.scores, rally: 0 });
    this.onEvent('STATUS', 'Show both hands to control both paddles');
  }

  serve() {
    const direction = Math.random() < 0.5 ? -1 : 1;
    this.ballPosition.set(0, (Math.random() - 0.5) * 0.7);
    this.ballVelocity.set(direction * 4.9, (Math.random() - 0.5) * 1.6);
    this.ball.position.set(this.ballPosition.x, this.ballPosition.y, 0.72);
    this.waitingForServe = false;
    this.hitCooldown = 0.18;
    this.trailPoints.length = 0;
    this.onEvent('SERVE');
  }

  hitPaddle(key) {
    const paddle = this.paddles[key];
    const offset = (this.ballPosition.y - paddle.position.y) / this.paddleRadius;
    const handSpeed = this.paddleVelocity[key].y;
    this.ballVelocity.y = THREE.MathUtils.clamp(offset * 3.3 + handSpeed * 0.42, -6.8, 6.8);
    this.ballVelocity.x = (key === 'left' ? 1 : -1) * Math.max(4.8, Math.abs(this.ballVelocity.x) * 1.04 + 0.45);
    this.ballVelocity.clampLength(0, 8.8);
    this.rally++;
    this.hitCooldown = 0.15;
    this.onEvent('HIT', { player: key, rally: this.rally });
    this.onEvent('SCORE', { ...this.scores, rally: this.rally });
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

  update(dt) {
    if (!this.playing) return;
    const step = Math.min(dt, 1 / 30);
    this.hitCooldown = Math.max(0, this.hitCooldown - step);

    if (this.waitingForServe) {
      this.serveTimer -= step;
      if (this.serveTimer <= 0) {
        const bothReady = this.paddles.left.visible && this.paddles.right.visible;
        if (bothReady) this.serve();
        else this.serveTimer = 0.25;
      }
      return;
    }

    this.ballPosition.addScaledVector(this.ballVelocity, step);
    // Side walls are the long edges of the horizontal table.
    if (Math.abs(this.ballPosition.y) > this.bounds.y - this.ballRadius) {
      this.ballPosition.y = THREE.MathUtils.clamp(this.ballPosition.y, -this.bounds.y + this.ballRadius, this.bounds.y - this.ballRadius);
      this.ballVelocity.y *= -0.94;
    }

    if (this.hitCooldown <= 0 && this.ballVelocity.x < 0) {
      const paddle = this.paddles.left;
      if (paddle.visible && this.ballPosition.x <= paddle.position.x + this.paddleRadius * 0.55) {
        if (Math.abs(this.ballPosition.y - paddle.position.y) <= this.paddleRadius + this.ballRadius) {
          this.ballPosition.x = paddle.position.x + this.paddleRadius * 0.55;
          this.hitPaddle('left');
        } else if (this.ballPosition.x < -this.bounds.x - 0.15) {
          this.scorePoint('right');
        }
      }
    }

    if (this.hitCooldown <= 0 && this.ballVelocity.x > 0) {
      const paddle = this.paddles.right;
      if (paddle.visible && this.ballPosition.x >= paddle.position.x - this.paddleRadius * 0.55) {
        if (Math.abs(this.ballPosition.y - paddle.position.y) <= this.paddleRadius + this.ballRadius) {
          this.ballPosition.x = paddle.position.x - this.paddleRadius * 0.55;
          this.hitPaddle('right');
        } else if (this.ballPosition.x > this.bounds.x + 0.15) {
          this.scorePoint('left');
        }
      }
    }

    if (this.ballPosition.x < -this.bounds.x - 0.3) this.scorePoint('right');
    else if (this.ballPosition.x > this.bounds.x + 0.3) this.scorePoint('left');

    this.ball.position.set(this.ballPosition.x, this.ballPosition.y, 0.72);
    this.ball.rotation.x += step * this.ballVelocity.y * 0.8;
    this.ball.rotation.y += step * this.ballVelocity.x * 0.8;
    this.ballShadow.position.x = this.ballPosition.x;
    this.ballShadow.position.y = this.ballPosition.y;
    this.ballShadow.material.opacity = THREE.MathUtils.clamp(0.34 - Math.abs(this.ballVelocity.x) * 0.018, 0.12, 0.34);

    this.trailPoints.push(new THREE.Vector3(this.ballPosition.x, this.ballPosition.y, 0.68));
    if (this.trailPoints.length > 10) this.trailPoints.shift();
    this.trailGeometry.setFromPoints(this.trailPoints);
  }

  reset() {
    this.playing = false;
    this.waitingForServe = true;
    this.ballPosition.set(0, 0);
    this.ballVelocity.set(0, 0);
    this.ball.position.set(0, 0, 0.72);
    this.scores = { left: 0, right: 0 };
    this.rally = 0;
    for (const key of ['left', 'right']) {
      this.previous[key] = null;
      this.paddleVelocity[key].set(0, 0);
      this.paddles[key].visible = false;
    }
    this.trailPoints.length = 0;
    this.trailGeometry.setFromPoints([]);
    this.onEvent('SCORE', { ...this.scores, rally: 0 });
  }
}
