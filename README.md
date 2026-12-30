# Tiny Rivals

Quick two-player games on one phone, and group games for up to eight, each on their own phone. Expo SDK 58, React Native, TypeScript, Reanimated.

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
| `src/party/logic` | Rules of the group games and of the room, as pure functions |
| `src/party/games` | Looks of the group games: a Group and a Mine view each |
| `src/party/net` | Talks to the database: polling, saving moves, remembering the seat |
| `src/party/data` | Trivia questions and words |
| `supabase/migrations` | The database for group games |
| `src/monetization` | Ads, purchase, and the preview stand-in for browsers and Expo Go |

To add a game, export a `GameDef` (see `src/games/types.ts`) and add it to `registry.ts`.

## Group games

One phone opens a room and shows a QR code. The others scan it in the app (Group, then Scan to join) or type the five letters. Everyone has two tabs: **Group** is the shared table, the other one is what only that player sees.

| Game | Players | What it is |
| --- | --- | --- |
| Crazy Eights | 2 to 8 | Match suit or number, empty your hand first |
| Buzzer Trivia | 2 to 8 | Eight questions, points for being right and fast |
| Sketch & Guess | 2 to 8 | One draws, the others type what it is |
| Liar's Dice | 2 to 8 | Bid on everyone's hidden dice, or call the bluff |
| Find the Spy | 3 to 8 | One word clues, and one player who does not know the word |

### Set up the database (once)

| Step | What to do |
| --- | --- |
| 1 | Create a project at supabase.com. |
| 2 | Open its SQL editor, paste `supabase/migrations/20261230000000_party.sql` and run it. |
| 3 | Copy the project URL and the publishable (or `anon`) key into `.env` as `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY`. Never the secret or `service_role` key: this one ships inside the app. |
| 4 | Run `npm run party:check`. It tries every database function once and says what is wrong. |
| 5 | Make a new development build. The camera is a native module. |

Without these values the app works, and the group section says that it is not switched on.

### How it works

- The game is one record in the database with a version number. Phones ask for changes over and over: about once a second while somebody else is to move, every 3.5 seconds on your own turn, not at all in the background (`pollDelay` in `src/party/logic/players.ts`). Five phones take about 7 requests a second and 10 MB of answers an hour.
- To move, a phone reads the game, works out the next state and writes it back. If somebody else was quicker the write is refused, and the phone tries again on top of their move (`RoomClient.ts`).
- Every turn has a time limit, and any phone can move the game along when it runs out. Two missed turns in a row in Crazy Eights or Liar's Dice count as leaving.
- The longest-standing player who is online is the host. A phone that restarts gets its seat and its hand back.
- Polling only hands out what that player may see. There is no referee on the server though: a modified app could read hidden cards when it makes a move. That is a reasonable trade among friends, but not for prizes.
- Rooms untouched for six hours are deleted when the next room is opened.
- Full-screen ads never interrupt a group. One may show on leaving a room, under the same limits as below.

To add a group game, write its rules in `src/party/logic`, list them in `RULES` (`room.ts`), and add its looks to `src/party/games/registry.ts`.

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
| Supabase | Set up the production database, see Group games. |
| Both stores | Declare what group games send to the database: the name a player types, their moves, clues, guesses and drawings. |
| Both stores | Privacy policy link, data and privacy forms, screenshots, age rating. |

If you pick an audience that includes children, Google's Families policy and Apple's Kids rules limit which ads are allowed, and `NativeMonetization.tsx` needs an age-based ad setting first.
