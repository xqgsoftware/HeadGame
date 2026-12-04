# BlazeFace short-range, float16, version 1

Unmodified model from Google MediaPipe.
Source: https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite
SHA-256: b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f

License: Apache License 2.0. The official MODEL_CARD.pdf explicitly states this on page 1.
Model card: https://storage.googleapis.com/mediapipe-assets/MediaPipe%20BlazeFace%20Model%20Card%20(Short%20Range).pdf
Authors: Valentin Bazarevsky, Google; model card supplied by Yury Kartynnik and Artsiom Ablavatski, Google.
License text: ../licenses/APACHE-2.0.txt

The model detects faces, not identity. It is intended for nearby, forward-facing
faces, usually within about 2 meters. Lighting, occlusion and extreme angles can
degrade detection. This game uses only transient bounding boxes and confidence.

Do not replace the versioned model without reviewing the license and updating
the checksum in scripts/sync-vision-assets.mjs.
