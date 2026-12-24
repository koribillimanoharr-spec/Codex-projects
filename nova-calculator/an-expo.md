# Convert Nova Calculator into an Expo mobile app

Copy the prompt below into your AI IDE with this repository open. It asks the IDE to build a real native mobile app from the existing web calculator while keeping the web version intact.

```text
You are a senior Expo and React Native engineer. Convert this repository's Nova Calculator web app into a polished, store-ready iOS and Android app using Expo and TypeScript.

SOURCE PROJECT
- In this repository, the current web app is in `nova-calculator/`: `nova-calculator/index.html`, `nova-calculator/style.css`, and `nova-calculator/script.js`. If these files are provided at the repository root in another copy, use the equivalent root files.
- First inspect these files and preserve the calculator's existing behavior and visual identity: premium dark interface, lavender accent, light/dark themes, arithmetic, percentage, decimal input, sign toggle, delete, clear, keyboard behavior where supported, calculation history, and copy result.
- Keep the web app working. Put the Expo app in a new `mobile/` directory. Do not replace or break the root web files.

IMPLEMENTATION
- Use the current stable Expo SDK supported by the local tooling, React Native, TypeScript, and Expo Router. Avoid WebView wrappers: build the interface with native React Native components and platform APIs.
- Provide an accessible native calculator screen, a history screen or sheet, and a theme control. Adapt layout for iPhone and Android phones, tablets, safe areas, and large text. Use Pressable feedback, clear focus/accessible labels, and respect reduced motion where supported.
- Recreate the calculator logic with typed, explicit state and no `eval`. Include +, −, ×, ÷, %, decimal, +/- , AC, DEL, equals, chained calculations, friendly divide-by-zero errors, and sensible floating-point formatting. Add automated tests for arithmetic and state transitions.
- Persist history and theme locally with an Expo-compatible storage library. Keep a reasonable history limit, allow clearing history, and ensure stored text is rendered as text rather than executable markup.
- Implement copy result with Expo Clipboard. Handle permissions and unavailable clipboard behavior gracefully.
- Add a native share action for sharing the app or a calculation when useful. Do not request unrelated permissions.
- Keep credentials, signing files, and API keys out of source control. Add `.env.example` only for public configuration names and document secret handling.

MONETIZATION READINESS
- Prepare a clean, optional monetization layer without making the core calculator unusable or blocking the initial launch.
- Add a small, tasteful ad placement component that is disabled by default and only renders when a real provider is configured. Never use fake ads or pretend a purchase occurred. Do not collect or transmit personal data by default.
- Define a typed entitlement/service boundary for a future “Nova Plus” subscription (for example, history sync, custom themes, or widgets), but do not claim purchases work until a provider is configured. If using RevenueCat, include only the official Expo-compatible integration pattern and placeholder product identifiers; never include API secrets. Explain sandbox testing, store product setup, restore purchases, and entitlement checks.
- Keep a free tier useful. Avoid manipulative paywalls, dark patterns, or misleading subscription copy. Include a privacy policy placeholder and explain which disclosures and consent are required before enabling ads, analytics, or purchase SDKs.

PROJECT AND DELIVERY
- Create `mobile/package.json`, Expo app config, TypeScript config, router screens, reusable components, calculator logic, storage/theme services, tests, and a `mobile/README.md` with exact setup and run commands.
- Configure bundle identifiers as clearly marked examples that the app owner must replace. Include `eas.json` for development, preview, and production builds. Do not claim the app is published or signed.
- Make sure `npx expo start` works and document launching with Expo Go when supported, plus development builds for native modules that Expo Go does not include. Give EAS build and store submission commands, but do not run submissions or publish anything.
- Run the checks available in the environment (TypeScript, lint, and tests); fix errors. If a network or credential requirement blocks a check, report it clearly instead of claiming success.
- At the end, summarize the files created, commands to run, monetization setup still required, platform limitations, and the exact remaining steps the owner must complete before store submission.
```

This prompt is a build brief. Publishing a mobile app or activating ads and in-app purchases still requires the owner's Apple/Google developer accounts, store products, provider configuration, privacy disclosures, and review.

