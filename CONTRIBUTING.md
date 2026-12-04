# Contributing

Use Node.js 24 and pnpm 11.25.0, install with `pnpm install --frozen-lockfile`,
and run `pnpm check` before submitting changes.

- Keep camera processing local; do not add uploads, identity recognition or microphone access.
- Do not add cookies, saved preferences, persistent leaderboards, analytics or player identifiers.
- Preserve the 30 FPS rendering cap and fixed physics timestep.
- Keep effects bounded and respect Reduce motion and audio mute/pause behavior.
- Record provenance and redistribution terms for dependencies, models and assets.
- Preserve third-party license notices. The XQG Games logo is reserved branding;
  replace it for unrelated branding rather than assuming it is MIT-licensed.

Include a short description of the behavior change and the validation performed.
