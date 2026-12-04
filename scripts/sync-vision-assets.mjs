import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createHash } from 'node:crypto';

const require = createRequire(import.meta.url);
const packageDir = path.dirname(require.resolve('@mediapipe/tasks-vision'));
const wasmDir = path.join(packageDir, 'wasm');
const target = path.resolve('public/wasm');
await mkdir(target, { recursive: true });
for (const name of await readdir(wasmDir)) {
  if (name.endsWith('.js') || name.endsWith('.wasm')) await copyFile(path.join(wasmDir, name), path.join(target, name));
}
await mkdir('public/licenses', { recursive: true });
await copyFile(path.join(packageDir, 'README.md'), 'public/licenses/MEDIAPIPE_README.md');
// The package ships its Apache license in README metadata on some releases.
// The complete upstream license is tracked in public/licenses/APACHE-2.0.txt.
const model = await readFile('public/models/blaze_face_short_range.tflite');
const hash = createHash('sha256').update(model).digest('hex');
if (hash !== 'b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f') {
  throw new Error('The pinned BlazeFace v1 model checksum does not match.');
}
await copyFile('LICENSE','public/LICENSE');
await writeFile('public/LICENSE_SCOPE.md',(await readFile('LICENSE_SCOPE.md','utf8')).replaceAll('public/',''));
await writeFile('public/THIRD_PARTY_NOTICES.md',(await readFile('THIRD_PARTY_NOTICES.md','utf8')).replaceAll('public/',''));
await copyFile('WDROZENIE.txt','public/WDROZENIE.txt');
console.log('Local MediaPipe WASM synchronized; pinned model SHA-256 verified.');
