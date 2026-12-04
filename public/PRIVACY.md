# Privacy — Use Your Head!

Your camera is requested only after you press **Enable camera** and your browser
grants permission. Your microphone is never requested.

Video frames are used locally to detect the position of a face and place the
paddle. The game does not record, upload or save video, images, face coordinates,
face templates or identity. Detection results exist briefly in memory and are
discarded. The game does not identify people.

The program, model and WebAssembly files are served from the same origin as the
game. No external AI inference, telemetry, analytics, ads or accounts are used.
A Content Security Policy restricts connections to the game's origin
(the local development build also permits Vite's loopback live-reload socket).
The hosting server still receives ordinary requests for static files and may keep
its own standard access logs; this application does not send camera data to it.

Press **Stop camera / back** to stop every camera track and unload the detector.
Leaving or closing the page also releases the camera. Hiding the tab pauses
drawing and inference, but keeps the camera connected until you stop or leave.
Returning requires stable face detection before control resumes.

Mouse controls do not request the camera.
The game does not persist settings, high scores, camera IDs, frames or tracking coordinates.
Persistent scores and settings have been excluded from the project at the owner’s request.

## Cookies, scores and browser storage

This game does not set or read cookies. It does not use localStorage,
sessionStorage, IndexedDB, Cache Storage or service workers to save player data.
There are no persistent high scores, player profiles, tracking identifiers or
saved settings. The current score, settings and live tracking state exist only
in the open page's working memory. Reloading starts a fresh game with default
settings; a new game resets the score.

No cookie consent banner is displayed because the application does not use
cookies or optional storage that would require that choice. It does not create
a cookie to remember acceptance of this notice.

The browser may independently cache ordinary HTML, JavaScript, model or WASM
files and remember camera permission according to its own settings. These are
different from game-managed storage of scores, settings or camera footage.
This application does not deliberately use browser file caches to store player
data and does not control the browser's own history or permission database.

The no-cookie audit covers the current local production build. Before public
deployment, the final hosting/CDN and its response headers must also be checked:
a hosting provider can add its own cookies independently of this source code.

## External links and your choice

YouTube links lead to an external service with its own privacy rules. They are
ordinary links, not embedded players; this page does not load a YouTube player,
remote thumbnail or tracking script. The story banner links to https://youtu.be/Wwu5b-2Au98 and opens in a new tab.
No external service is contacted merely because this page displays the link.

Camera mode is optional. Choosing Enable camera and granting browser permission
allows live, local face-position processing solely for paddle control. You can
stop it using Stop camera / back and revoke permission in your browser settings.
Mouse controls are available without camera permission. Keep other people out of
the frame or obtain their permission before using the camera around them.

The safety and use notice shown on the page preserves rights and liabilities
that cannot lawfully be excluded. It does not claim that a general disclaimer
removes every legal obligation of the publisher.
