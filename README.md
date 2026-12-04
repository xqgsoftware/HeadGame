# HeadGame — Use Your Head!

**[Play online](https://lineye.pl/head_game/)** · **[Watch the story on YouTube](https://www.youtube.com/watch?v=Wwu5b-2Au98)** · **[XQG Games channel](https://www.youtube.com/channel/UCtI3ro0cN87kw2jhUg6Ydog)**

![HeadGame webcam-controlled gameplay](docs/images/headgame-screenshot.png)

A free, open-source webcam-controlled brick breaker by **xqgsoftware / XQG Games**.
Move gently with your whole body: the paddle follows your chin in two dimensions.
Mouse controls are available too.

Camera access requires **HTTPS or localhost**. The online link above uses HTTPS.

## Play

1. Choose **Classic** or **60-second challenge**.
2. Select **Enable camera**, allow browser access and find a comfortable position
   with enough clear space around you. A small face in the frame is expected.
3. Look toward the camera and hold a comfortable starting position briefly.
   Setup completes automatically after stable face detection, then the launch countdown begins.
4. Catch falling balls on the **top** of your paddle. Its ends aim diagonal rebounds.
5. Catch bonus capsules, clear the bricks and advance automatically through levels.

**Reset position** lets the game recapture a comfortable starting position automatically,
without restarting the level. It does not cancel a manual pause.

**Pause** freezes gameplay and audio. Losing tracking pauses the game after a short
grace period; returning requires stable detection. **Stop camera / back** releases
the camera. Hiding the tab pauses tracking but keeps the camera connected until Stop
or leaving the page.

Use gentle movements, take breaks and stop if uncomfortable. Children should play
with adult supervision. The game is for entertainment.

## Features

- Head or mouse control, mirrored camera and full-frame playfield.
- Classic: 3 starting lives, up to 5; a life is lost only when the last ball is lost.
- Challenge: 60 seconds of moving-ball play, unlimited attempts.
- Five repeating brick layouts, tougher bricks and bounded speed progression.
- Score, combo up to ×5 and automatic level transitions/restarts.
- Seven capsules: wide/small paddle, multiball, slow motion, extra life, fireball
  and bottom barrier.
- Original particles, fragments, score popups, ball trails and synthesized audio.
- Separate music/effects volume, master mute and **Reduce motion**.
- Rendering capped at 30 FPS; independent fixed 1/60 s physics.

## Controls and settings

At 1× sensitivity the paddle follows the lower edge of the detected face.
**Ignore small movements** defaults to 3 logical board pixels, without smoothing.
Seated mode provides explicit 1.5× movement assistance. Camera and playfield use
the same complete frame; actual camera resolution determines the aspect ratio.

Preferred resolutions are 640×480 and 1280×720. The debug overlay shows the actual
format, rendering/detection/physics rates, tracking state and effect/audio counts.
The local detector uses cropped analysis to acquire smaller faces without zooming
the displayed camera. Detection range still depends on lighting and camera detail.

## Privacy

Camera frames are processed **locally in your browser** to locate the face.
No recording, upload, identity recognition, microphone access, analytics, ads or
accounts are used. The model and WASM are served with the game, without runtime CDN
or external inference.

The game uses **no cookies or persistent player storage**. Scores, settings and live
tracking state stay in the open page's memory and reset on reload. There is no saved
leaderboard. The browser independently manages its normal file cache and permissions.

YouTube links open only when clicked; no remote player or thumbnail is embedded.
Hosting may keep ordinary access logs or add its own mechanisms, so review the final
hosting configuration before publishing. See [PRIVACY.md](PRIVACY.md).

## Development

Requirements: **Node.js 24** and **pnpm 11.25.0**. If needed, install the pinned
package manager with `npm install --global pnpm@11.25.0`.

```sh
git clone https://github.com/xqgsoftware/HeadGame.git
cd HeadGame
pnpm install --frozen-lockfile
pnpm dev
```

Open the Local URL printed by Vite, normally http://127.0.0.1:5173/.

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm preview
```

`pnpm check` runs types, tests and a production build. Development and preview bind
to loopback. `assets:sync` prepares WASM from the pinned MediaPipe package, verifies
the model's SHA-256 and copies distribution notices. Do not edit generated WASM.
No global frontend libraries are required.

## Deploy

Upload the **contents of `dist/`** to an HTTPS static host. It works at the domain
root or under a subdirectory. Production needs no Node.js, backend or database.

Keep `assets/`, `brand/`, `models/`, `wasm/`, `licenses/` and the license/privacy
documents together with `index.html`. Serve WASM as `application/wasm`; do not
rewrite model/runtime requests to HTML. See [WDROZENIE.txt](WDROZENIE.txt) for Polish
upload instructions.

The Content Security Policy permits same-origin runtime connections. Development
additionally allows its loopback HMR socket and Vite-injected styles.

## Project structure

- `src/app/` — interface and lifecycle.
- `src/camera/`, `src/tracking/`, `src/input/` — camera and controller.
- `src/game/` — physics, levels, scoring, effects and round clocks.
- `src/render/`, `src/audio/` — bounded presentation and original synthesis.
- `tests/` — logic, geometry, camera and presentation/audio lifecycle tests.
- `public/models/`, `public/licenses/` — pinned model, provenance and notices.

## Licenses and branding

- Original code, documentation, programmatic artwork and synthesized audio:
  **[MIT](LICENSE)**.
- MediaPipe runtime and BlazeFace model: **Apache-2.0**, with their original notices.
- **The XQG Games logo and name are reserved branding, not MIT-licensed assets.**
  Unchanged redistribution with this project is permitted under the
  [brand notice](public/brand/README.md); independent branding requires permission.

See [LICENSE_SCOPE.md](LICENSE_SCOPE.md),
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and the
[dependency inventory](docs/dependency-licenses.json). Build/test dependencies are
installed separately and retain their own licenses. They are not relicensed as MIT.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Preserve local-only camera processing and the
no-cookie/no-persistence policy. Add dependencies, models or external assets only
with clear provenance and compatible redistribution terms.

## Compatibility

Desktop Chrome, Edge and Firefox are intended targets. Automated browser checks
have been run in Edge with synthetic video; physical webcam comfort and performance
depend on the actual device. The owner has tested the game during development.
There is no minimum FPS guarantee on old hardware.
