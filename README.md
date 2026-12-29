# Tiny Rivals

Quick two-player games on one phone. Expo SDK 58, React Native, TypeScript, Reanimated.

## Run it

| Goal | Command |
| --- | --- |
| Install | `npm install` |
| Quick look in Expo Go (ads and purchase are placeholders) | `npx expo start --go` |
| Real build with test ads, Android | `npm run android` |
| Real build with test ads, iPhone (needs a Mac) | `npm run ios` |
| Browser | `npm run web` |
| Checks | `npm test`, `npm run typecheck`, `npm run lint` |

## Where things are

| Path | What |
| --- | --- |
| `src/logic` | Rules as pure functions, covered by `tests` |
| `src/games` | One module per game, listed in `registry.ts` |
| `src/games/orbit` | Roll Four and its effects |
| `src/ui` | Menu, game screen, buttons, confetti |
| `src/monetization` | Ads, purchase, and the preview stand-in for browsers and Expo Go |

To add a game, export a `GameDef` (see `src/games/types.ts`) and add it to `registry.ts`.

## Ads and purchase

- A banner shows on the menu only, never beside a game, where stray taps would count as accidental ad clicks. An empty strip keeps it away from the game tiles (`BannerFrame.tsx`).
- A full-screen ad shows after every third finished round, at least 90 seconds apart (`policy.ts`). The next round starts only after the ad is closed (`adPause.ts`).
- `remove_ads` is a one-time purchase. It is remembered offline and can be restored.
- There is no server check of purchases. For a $1 unlock that is a reasonable trade, but a modified phone could fake it.

## Before the stores

| Where | What to do |
| --- | --- |
| `app.json` | The app id is `com.esferasoluciones.tinyrivals` on both platforms. It cannot change after the first release. |
| AdMob | Create an iOS and an Android app. Put the two app ids in `app.json` and the four unit ids in `.env`. The ones in `app.json` now are Google's samples. |
| AdMob, Privacy & messaging | Publish a consent message, or European users will get no ads. |
| App Store Connect | Create a non-consumable in-app purchase with id `remove_ads` at $1.00. Sign the paid apps agreement. |
| Play Console | Create a one-time product with id `remove_ads` at $1.00, and activate it. |
| Both stores | Privacy policy link, data and privacy forms, screenshots, age rating. |

If you pick an audience that includes children, Google's Families policy and Apple's Kids rules limit which ads are allowed, and `NativeMonetization.tsx` needs an age-based ad setting first.
