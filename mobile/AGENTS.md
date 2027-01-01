# Habitual phone app: agent rules

Expo SDK 58, Expo Router, React Native. The root `AGENTS.md` applies too.

- **Expo changes every release, so don't work from memory.** Read
  `https://docs.expo.dev/versions/v58.0.0/` or run
  `npx @expo/agent-cli docs:search <query>` first. Add packages with
  `npx expo install`, which picks the version this SDK supports.
- **`ios/` and `android/` are generated and git-ignored.** Configure native
  behaviour in `app.config.ts`.
- **Routes live in `src/app/`**; everything else goes outside it. Signed-in and
  signed-out screens are separated by `Stack.Protected` in `_layout.tsx`.
- **`@shared/*` is the website's `src/lib`.** Use its scoring and validation
  instead of writing them again here.
- **`check-in-queue.ts` and `reminder-plan.ts` are pure and tested.** Keep
  storage, network and notification calls in `data.ts` and `notifications.ts`.
- **Cache keys start with `habitual:`**, because sign-out deletes by that prefix.
- **Ask for notification permission only when someone turns one on.**
- **Screens must survive folding.** Pass `aside` to `Screen` for the right-hand
  page of an open iPhone Duo (`null` if it's empty, left out for a centred form).
  Use each side's safe-area inset separately; they aren't equal on that phone.
- Colours follow the website's rules (`src/lib/theme.ts`). Use the `*Ink` shades for text.

Check with `npm run typecheck`, `npm run lint`, `npm test`, `npm run bundle` and
`npx expo-doctor`. `npm run web` previews screens in a browser; notifications,
haptics and secure storage only work on a phone.
