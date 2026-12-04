# HoloHand Ping Pong Game

**A fast, webcam-controlled 3D table-tennis game where your hands become the paddles.**

HoloHand Ping Pong Game uses real-time webcam hand tracking to turn your palm into a virtual table-tennis paddle. Choose a one-hand match against the AI or a two-player local duel. Hands connect through marked on-screen zones before a three-second ready countdown starts the match.

This is a standalone project and is separate from HoloHand Physics Lab.

## Gameplay

- **Solo vs AI:** one hand controls the cyan paddle on the left; the AI controls the coral paddle on the right.
- **Two-player:** one hand locks into the cyan zone for Player 1 and another locks into the coral zone for Player 2.
- Move your palm up and down to position your paddle.
- Intercept the incoming ball to return it across the net.
- Contact position influences the direction and angle of the shot.
- Faster hand swings transfer more energy to the ball, producing faster returns and smashes.
- The ball accelerates as rallies continue, increasing the challenge.
- Play against the AI with one hand or challenge another person in two-player mode.

## Features

- Landscape-oriented 3D table-tennis court with left-versus-right gameplay.
- Real-time hand tracking with MediaPipe Hand Landmarker.
- Two play modes: one-hand versus AI and two-player local multiplayer.
- On-screen hand-zone calibration with player connection indicators.
- Hand locking after a steady hold inside the assigned zone, followed by a three-second start countdown.
- AI-controlled opponent paddle with bounded reaction speed.
- Two independently controlled virtual paddles in local multiplayer.
- Hand-swing-powered shots and rally speed progression.
- Contact-offset aiming and vertical trajectory control.
- Fixed-step physics simulation and swept paddle collision detection to reduce missed high-speed contacts.
- Table boundaries, net, ball trail, paddle details and shadows.
- Live score, rally counter and hit notifications.
- 150-second timed matches with a live countdown that begins on the first serve.
- Automatic match-end detection, winner/draw announcement and a Next Game rematch flow with fresh hand calibration.
- Responsive camera framing with a rotate-to-landscape hint on phones.
- Optional webcam background.
- Local browser processing. No backend or API key is required.

## Technology

| Component | Technology |
| --- | --- |
| Language | JavaScript, ES modules |
| 3D rendering and scene | Three.js |
| Hand tracking | MediaPipe Tasks Vision |
| Development server and build | Vite |
| Runtime | Modern Chromium-based browser |

## Requirements

- Node.js 18 or newer
- npm
- Chrome or Microsoft Edge
- Webcam
- Good lighting and enough room to keep both hands in view

## Run locally

```bash
git clone https://github.com/alpnoire/holohand-ping-pong-game.git
cd holohand-ping-pong-game
npm install
npm run dev
```

Open the local URL printed by Vite, allow camera access, choose **VS AI** or **2 PLAYERS**, then place your hand(s) inside the marked zones. Hold until the connection indicators turn green; a three-second countdown starts the match. Webcam access works on `localhost` or an HTTPS origin.

Run the automated match-clock and scoring checks with `npm test`.

Create and preview a production build:

```bash
npm test
npm run build
npm run preview
```

## Controls

| Action | Input |
| --- | --- |
| Human paddle in VS AI | Move the locked hand up and down |
| Player 1 paddle | Move the hand locked in the cyan zone |
| Player 2 paddle | Move the hand locked in the coral zone |
| Return the ball | Intercept it with your virtual paddle |
| Aim your shot | Meet the ball near the upper or lower edge of your paddle |
| Hit harder | Accelerate your hand as the ball arrives |
| Handle fast rallies | Track the ball early and make a short, controlled swing |
| Restart match | Press `R` |

## Physics and hit detection

The game uses a custom fixed-step simulation. Paddle collisions use swept movement checks to reduce tunnelling when the ball or hand moves quickly. The contact point contributes to the outgoing shot angle, while paddle velocity contributes energy to the return. Rally progression increases ball speed within a configured limit.

These mechanics are designed for responsive arcade gameplay. They are not intended to reproduce professional table-tennis physics exactly.

## Project structure

```text
src/
  main.js           Application loop, two-hand input and game interface
  handTracking.js   MediaPipe two-hand tracking
  gestureEngine.js  Hand landmark and palm-position processing
  physicsWorld.js   Table, paddles, ball physics, collisions and scoring
  styles.css        Interface styling
public/             Static assets and MediaPipe runtime files
scripts/
  setup.mjs         Asset setup used during installation
index.html          Application entry point
```

## Tips and troubleshooting

- Landscape orientation gives the best playing view. Rotate your phone sideways.
- Use even lighting and keep your hand(s) fully visible inside the camera frame.
- In VS AI, place one hand in the cyan zone. In two-player mode, place one hand in each marked zone.
- Hold each hand steady in its zone until the connection indicator turns green.
- If a hand leaves the calibration area during the ready countdown, the countdown is cancelled and the hand must reconnect.
- If camera access is blocked, use `localhost` or HTTPS and check browser permissions.
- Close other applications that may be using the webcam.
- The camera feed and hand landmark processing stay on-device.

## Roadmap

- Add sound effects and serve selection.
- Improve depth-aware hand interaction and ball trajectory.
- Add difficulty and tournament modes.
- Add remote multiplayer.

## License

Released under the MIT License. See [LICENSE](LICENSE).
