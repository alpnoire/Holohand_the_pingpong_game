[Reading 87 lines from start (total: 87 lines, 0 remaining)]

# Hand Tracked Ping Pong 🏓

A browser-based, two-player table-tennis game controlled by both hands through a webcam. The game is laid out in landscape: players face each other from the left and right ends of the table.

## Gameplay

- **Player 1:** controls the cyan paddle on the left with the left hand.
- **Player 2:** controls the coral paddle on the right with the right hand.
- Move each palm up and down to position its paddle along the end of the table.
- Intercept the incoming ball to return it across the net.
- Contact point controls shot angle; a faster hand swing transfers more energy to the ball.
- The ball accelerates through longer rallies, making timing and clean contact increasingly important.
- Fixed-step physics and swept paddle collisions improve fast-ball collision accuracy.
- Keep both hands visible to play. No physical paddles, controllers or wearables.

Play solo using both hands, or stand with a friend and each control one paddle.

## Features

- Landscape-oriented table-tennis court with left-versus-right gameplay.
- Real-time two-hand tracking using MediaPipe Hand Landmarker.
- Two independently controlled virtual paddles.
- 3D table, centre net, ball, side-wall rebounds and motion trail.
- Hand-motion energy transfer, speed-based smashes and rally acceleration.
- Fixed-step simulation and swept collision detection to reduce missed high-speed contacts.
- Live two-player score and rally counter.
- Responsive camera framing for landscape and portrait screens, with a rotate-to-landscape hint on phones.
- Webcam background toggle.
- Local browser processing. No backend or API key.

## Tech stack

- JavaScript (ES modules)
- Three.js
- MediaPipe Tasks Vision
- Vite

## Run locally

Requirements: Node.js 18+ and a Chromium-based browser (Chrome or Edge).

```bash
git clone https://github.com/alpnoire/hand-tracked-ping-pong.git
cd hand-tracked-ping-pong
npm install
npm run dev
```

Open the local URL printed by Vite, allow camera access and show both hands. Camera access works on `localhost` or an HTTPS deployment.

## Controls

| Action | Input |
| --- | --- |
| Player 1 paddle | Move left hand up and down |
| Player 2 paddle | Move right hand up and down |
| Return the ball | Intercept it with your paddle |
| Aim the return | Meet the ball near the top or bottom edge of your paddle |
| Hit harder | Accelerate your hand as the ball arrives |
| Handle fast rallies | Track the ball early and make a short, controlled swing |
| Restart match | Press `R` |

## Project structure

```text
src/
  main.js           App loop, two-hand input and game UI
  handTracking.js   MediaPipe two-hand tracking
  gestureEngine.js Hand landmark and palm-position processing
  physicsWorld.js   Landscape table, paddles, ball physics and scoring
  styles.css        Interface styling
index.html
```

## Notes

- Landscape orientation gives the best playing view. On a phone, rotate the device sideways.
- Use even lighting and keep both hands fully visible inside the camera frame.
- The left and right hand labels from MediaPipe determine which end each player controls.
- This is an interactive arcade prototype with a lightweight custom physics simulation, not a professional table-tennis simulator.
- The camera feed and landmark processing stay on-device.

## Roadmap

- Add sound effects, serve selection and match point rules.
- Improve 3D ball trajectory and depth-aware hand interaction.
- Add difficulty and tournament modes.
- Add remote multiplayer.

## License

MIT. See [LICENSE](LICENSE).

[executed on device: Arslan-Genesis (c64791cd-1973-481d-9948-220a763b88e5)]