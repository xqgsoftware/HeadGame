# Third-party notices

Original HeadGame code, documentation, programmatic artwork and synthesized audio
are MIT-licensed. Third-party components retain the licenses below; the XQG Games
logo is governed by [the brand notice](public/brand/README.md).

## Runtime: MediaPipe

- Package: `@mediapipe/tasks-vision` **0.10.21**, pinned by package.json and pnpm-lock.yaml.
- License: **Apache-2.0**.
- Copyright: Google LLC; preserve the upstream notices in the supplied files.
- Source: https://github.com/google-ai-edge/mediapipe/tree/v0.10.21
- Upstream license: https://github.com/google-ai-edge/mediapipe/blob/v0.10.21/LICENSE
- Full license text: [public/licenses/APACHE-2.0.txt](public/licenses/APACHE-2.0.txt).
- Upstream package README: [public/licenses/MEDIAPIPE_README.md](public/licenses/MEDIAPIPE_README.md).

The JS/WASM files are copied unmodified from the pinned npm package by
`scripts/sync-vision-assets.mjs`. Generated `public/wasm/` and built `dist/`
are not committed. They are included when building a static distribution.
No npm package NOTICE file was present in the inspected 0.10.21 distribution.

## Model: BlazeFace short-range

- Unmodified short-range float16 model, version 1, **229746 bytes**.
- License: **Apache-2.0**, separately declared on page 1 of the official model card.
- Model author: Valentin Bazarevsky, Google.
- Model-card authors: Yury Kartynnik and Artsiom Ablavatski, Google.
- Model source:
  https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite
- Official model card:
  https://storage.googleapis.com/mediapipe-assets/MediaPipe%20BlazeFace%20Model%20Card%20(Short%20Range).pdf
- Retained model card: [public/models/MODEL_CARD.pdf](public/models/MODEL_CARD.pdf).
- SHA-256: `b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f`.
- Full Apache-2.0 text is in `public/licenses/APACHE-2.0.txt`.

The model detects faces, not identity. It is not a full-range model; the game adds
local crop search and coordinate reprojection. This does not guarantee a physical
distance or change the model's original limitations.

## Development dependencies

The exact installed dependency inventory is recorded in
[docs/dependency-licenses.json](docs/dependency-licenses.json).
The inspected Windows dependency closure contains MIT, Apache-2.0, MPL-2.0,
ISC and BSD-3-Clause packages.

Direct tools are TypeScript 7.0.2 (Apache-2.0), Vite 8.4.1 (MIT), Vitest 5.1.2
(MIT) and @types/node 24.19.4 (MIT). Lightning CSS and its native binding use
MPL-2.0 as development tools; their source is not copied into the game.
Running these tools does not relicense the original game code as MPL-2.0.

Development packages are installed separately, not vendored in the repository
or static game distribution. Their copyright/license/NOTICE files remain part
of their own distributions. Platform-specific optional packages can differ;
check their notices if redistributing the development toolchain itself.

## Original artwork and audio

Canvas artwork, the original SVG icon and all synthesized effects/music were
created for this project. No proprietary Arkanoid artwork, music or samples are
included. System fonts are used without redistributing font files.

The supplied XQG Games PNG remains reserved branding. Its owner permits unchanged
redistribution with this project under `public/brand/README.md`.

Development-only synthetic-camera fixtures, screenshots, private project notes
and generated test artifacts are excluded from the repository and distributions.
A public test portrait is not part of this project release.
