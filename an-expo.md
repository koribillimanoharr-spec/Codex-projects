# Convert Flippy into an Expo mobile app

Copy everything from **BEGIN PROMPT** through **END PROMPT** into your AI coding IDE while this repository is open. Let the IDE inspect the actual source before it edits anything.

## BEGIN PROMPT

You are working in the repository for **Flippy**, a voice-controlled browser arcade game. Convert it into a polished, device-compatible Expo app for Android and iOS while preserving the existing web game.

### First inspect, then plan

1. Read `README.md`, `index.html`, and `Start Flippy.bat`. Identify the existing game loop, bird physics, pipe generation, collision rules, score/best-score behavior, voice pitch mapping, calibration, and the current start/game-over flows. Reuse the game rules faithfully; do not invent a new game.
2. Check the current official Expo documentation and the installed project state before choosing APIs or package versions. Use `npx expo install` for Expo-compatible native packages. Do not assume browser APIs such as `getUserMedia`, Web Audio, DOM, or canvas work in a native app.
3. Before making changes, explain the intended files and architecture briefly. Then implement the app, run the checks that are available, and summarize how to launch and build it.

### Project and platform requirements

- Keep the existing browser game usable. Put the mobile app in a separate `mobile/` directory unless the repository already has a better established structure. Do not replace or delete `index.html` or the Windows launcher.
- Use the current stable Expo SDK and TypeScript. Choose Expo Router if it fits the current SDK and app size; keep navigation simple for this single-game experience.
- Build a portrait-first, responsive native interface with safe-area handling, readable controls, and accessible labels. The playfield, bird, pipes, ground, score, start screen, pause/retry/game-over states should feel coherent on small phones and tablets.
- Preserve the core Flippy experience: the bird moves continuously, pipes scroll, collisions end a run, score increases when pipes are passed, and best score persists locally. Use a rendering approach that is supported and maintainable in the current Expo SDK (for example React Native views/SVG or a compatible Skia solution); explain the choice. Do not ship a WebView wrapper around the existing webpage as the main implementation.
- Support **voice pitch control and touch control**. Touch must remain a complete fallback if the user declines microphone access, has no microphone, or is in a noisy environment. Clearly label the active control mode and let the player switch modes from the game UI.
- Request microphone permission only after an explicit player action to enable voice. Never show a permission prompt repeatedly or automatically on app launch. If denied or unavailable, show a clear inline explanation and keep touch play available. Stop/release microphone capture when leaving voice play, pausing where appropriate, or ending a run; avoid retaining or uploading recordings.
- Implement pitch control using a native-compatible real-time microphone/audio path supported by the selected Expo SDK. Verify current official docs for `expo-audio`/AudioStream or another compatible option before coding. Estimate fundamental frequency from microphone samples, reject silence/noise and implausible values, smooth jitter, and map a calibrated comfortable pitch range to bird lift/descent with sensible limits. Do not treat microphone loudness as pitch. Include calibration guidance, a live input meter/status, and adjustable sensitivity. If a robust pitch estimate is unavailable, fail gracefully to touch control instead of pretending voice control works.
- Add a brief first-run explanation and a settings/help area. Do not obscure live gameplay with a permanent modal. Keep pause, retry, and game-over actions available and clear.
- Persist best score and non-sensitive settings on device using a storage package that is compatible with the selected Expo SDK.
- Add lightweight sound effects only if they are implemented using a native-compatible API and can be muted. No background music is required.

### Monetization-ready design

Prepare a compliant architecture without pretending that purchases or ads are live:

- Keep the core game playable for free. Design optional, non-pay-to-win cosmetic unlocks (such as bird skins) and an optional remove-ads purchase as possible future products. Do not lock basic play behind payment.
- Before selecting an in-app purchase or ads SDK, check the current official Expo docs and the provider’s documentation for compatibility, platform policies, privacy requirements, and development-build needs. Prefer a maintained provider supported by those docs (for purchases, evaluate RevenueCat/`react-native-purchases` or the current recommended option). Do not invent product identifiers, API keys, ad-unit IDs, prices, or entitlement names.
- Implement a small provider boundary and clearly marked disabled/configuration-required UI state. Include `.env.example` with placeholder names only and ensure secrets are ignored by Git. Never commit real credentials.
- If optional rewarded ads are scaffolded, they must be opt-in, clearly disclosed, unavailable offline without breaking play, and must never trigger during a run or block core controls. Do not add tracking or analytics by default.
- Document what the owner must configure in provider dashboards, what privacy disclosures/consent may be needed, and how to test purchases/ads in sandbox mode. Do not claim compliance or store approval.

### Deliverables

1. A runnable Expo project under `mobile/` with the game and voice/touch controls.
2. A clear `mobile/README.md` with prerequisites and exact commands for install, development build, local run, and EAS builds for Android/iOS. Explain why a development build may be required for native microphone streaming and monetization SDKs; do not promise Expo Go support unless verified.
3. A useful `mobile/eas.json` for development, preview, and production builds, using placeholders for any owner-specific identifiers. Do not create or publish an app listing.
4. A configuration example and sensible ignore rules for secrets and generated build output.
5. A compact manual QA checklist covering microphone permission granted/denied, repeated launches, pitch rise/fall, touch fallback, pause/retry/game over, persistence, small screens, and monetization sandbox configuration.
6. Update the root README with the mobile guide link, without removing the web-game instructions.

### Acceptance checks

- The web version still runs.
- The Expo app can be installed and launched using documented commands after the owner supplies any required local configuration.
- Touch-only play works without microphone permission.
- Voice mode uses pitch, not volume, and handles silence/noisy input without runaway movement.
- No repeated permission popup appears during play or on ordinary relaunches.
- Best score survives an app restart.
- No real secrets, made-up store products, or live purchase claims are committed.
- Report actual commands run and their results. If an SDK/API limitation blocks real-time pitch estimation, state it plainly and leave a working touch game plus an honest, clearly isolated voice implementation path.

## END PROMPT

