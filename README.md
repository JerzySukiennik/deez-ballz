# Deez Ballz

A party plinko quiz for classrooms and game nights. Teams take turns answering a question; a right answer earns a drop. Aim the ball, watch it bounce through the pegs, break them for bonus points and land in a bucket worth 10 to 70.

## Modes

- **OG Ballz**: the classic board.
- **Jingle Ballz**: snowy Christmas board with its own gift power-ups and music.
- **Ballz Drop**: New Year's Eve party board with fireworks, disco power-ups and music.

## How a game goes

1. Pick a mode, 1 to 6 teams, 1 to 12 rounds, questions and power-ups on or off, an optional timer and a question deck.
2. Each round the board grows: more pegs, more buckets, fewer drop zones. Silver and gold pegs show up from round 2 and 3, solid pegs never break.
3. Every turn the team ball rolls in. Tap it (or press Enter) to open the question. Teams always keep their order on the side panel.
4. Question types:
   - **Reveal**: the host presses **Check** to show the answer, then **Okay** or **Oops**.
   - **Type in**: the team types, **Check** marks it green or red, the host confirms.
   - **True / false** and **choice** with 2 to 6 cards: the wrong pick turns red, the right one green, the host confirms.
   - Any question can carry a GIF.
5. On a correct answer the team may play a power-up, then picks a zone along the top and the ball falls. Score = peg points + bucket value.
6. At the start of every turn each bucket sits behind glass. The first ball to reach a bucket shatters the glass and bounces off it.
7. Stars above about half of the buckets pay out power-up cards: next turn the team picks one of them or skips. A team that goes a whole turn without a card gets two to pick from (Lucky star) on the next.
8. After the last round the winner gets a trophy, a ranking (the last team "took the L") and a review of every question. **Keep playing** adds 1 to 10 more rounds and the game goes on with the same scores.

## Editor

**Edit** next to the deck picker opens the editor.

- **Questions**: make decks, add, reorder, copy and delete questions, switch the question type, mark the right answer and add a GIF: search GIPHY right in the card (an empty search uses the answer) or paste any GIF link. Questions with something missing get a warning and are skipped in the game until fixed. **Use in game** picks the deck for the next game. Two decks are built in: the demo deck and a Spanish deck (family, school, hay/está, ordinals) starring the crew. Built-in decks are read-only; copy one to change it.
- **Bulk add**: one question per line, the part after `|` decides the type:
  - `Largest planet? | Jupiter`: reveal
  - `Capital of Japan? | =Tokyo; Tokio`: type in, extra accepted answers after `;`
  - `A spider has 8 legs | true`: true / false (`prawda` / `fałsz` work too)
  - `Red planet? | Venus | *Mars | Saturn`: choice, `*` marks the right one
- **Import / Export**: decks travel as `.deezballz.json` files.
- **Power-ups**: tap a card to take that power-up out of the game. Off cards never show up in offers or stars. Turning off Mr. Bruno also removes him from Unboxing and the final round.

Decks and settings live in the browser (`localStorage`), nothing is uploaded.

## GIF search

The editor searches GIPHY through a small Cloudflare Worker in `worker/`, so the API key never reaches the browser.

- `https://deez-ballz-gif.kalakasanyt.workers.dev/search?q=<words>&offset=<n>` returns 24 GIFs at a time.
- It answers only the game's own pages (`deez-ballz.gzowo.fun`, `jerzysukiennik.github.io`, `localhost`), allows 20 searches a minute per IP and caches results for 6 hours.
- Content rating `g`, so results stay classroom safe.
- Deploy: `npx wrangler@4 deploy` in `worker/`. The key is the Worker secret `GIPHY_API_KEY`.

## Power-ups

| Power-up | Mode | Effect |
| --- | --- | --- |
| Chonk | all | The ball gets huge, eats the pegs, then hops into a random bucket. |
| Twinsies | all | Drop two balls from two zones. |
| Bonk | all | Every hit makes the ball bouncier. |
| Clingy | all | Pick a bucket. It pulls the ball the whole way down. |
| Bet | all | A top-half bucket pays ×1.8, the bottom half pays zero. |
| Thanks Bro | all | Pick a team. Their next drop goes to you. |
| Bubble Wrap | all | Blocks the next attack on your team. |
| Smol | all | Pick a team. Their next ball is tiny and worth half. |
| Sharing's Caring | all | The leader gives away 20%, split between everyone else. |
| Landlord | all | Flag a bucket. Until your next turn, any other team landing there pays you half the bucket value. |
| Bouncer | all | Guard a bucket. Until your next turn, other teams bounce off it. |
| Copy Homework | all | Skip your drop and copy a team's last drop. |
| Steer | all | Time stops mid-board, the camera zooms in, pull back and fling the ball. |
| Tesla | all | The ball zaps nearby pegs with lightning. |
| AI | all | Shows a predicted score for every zone. Sometimes it hallucinates. |
| Black Hole | all | Eats the pegs around it, then pulls the ball in and slingshots it back up. |
| Rocket | all | The ball is a rocket: tap (or Enter) to fire the engine where the nose points. |
| Laser Eyes | all | The first three hits fire lasers that slice the whole peg row. |
| Pinball | all | Three bumpers pop up for the drop. Every bump pays +3. |
| Portal | all | Fall into the blue portal and come out above the best bucket. |
| Upside Down | all | Halfway down the board flips over and the ball falls back up. |
| Unboxing | Jingle | Gift ball. In the bucket it unwraps a multiplier, stars or socks. |
| Secret Santa | Jingle | +10 to a team you pick, +25 to you. |
| Santa's Sack | Jingle | Two random power-ups at once. |
| Snowball | Jingle | Grows with every hit. Bigger ball, bigger points. |
| Chimney | Jingle | The ball skips the top half of the board. |
| Snowed In | Jingle | Snow covers the two best buckets on a team's next drop. |
| Mistletoe | Jingle | Pick a team. You both get your points +10. |
| Silent Night | Jingle | No one else can use power-ups until your next turn. |
| Sleigh Ride | Jingle | Santa flies over and drops three presents. They bounce off the pegs and each pays its bucket. |
| Fairy Lights | Jingle | Three strings of lights hang over the board. Touch one and it lights up, +3 a bulb; light all three for +20 more. |
| Candy Cane | Jingle | A candy cane catches the ball on a ribbon and swings it through the pegs. Tap (or Enter) to let go. |
| Christmas Tree | Jingle | The pegs gather into a tree of gold and silver ornaments. Hit the star on top for +25. |
| Jack Frost | Jingle | The board freezes over: pegs pay double and the ball bounces harder. |
| Snowman | Jingle | A snowman stands on the board. Hit him and he bursts into three snowballs that all score. |
| Fireworks | Ballz Drop | Blows the glass off every bucket. |
| Disco Ball | Ballz Drop | Three random buckets pay ×2. |
| Pop Off | Ballz Drop | After landing the ball pops out and drops again. Both count. |
| Called It | Ballz Drop | Call a bucket. Land in it for ×2. |
| **Mr. Bruno** | legendary | The ball becomes a MacBook, smashes straight down and pays ×2. Once per game: the last-place team gets it in the final round (Jingle: 3% from Unboxing). |

Hover a power-up card on desktop to see what it does. Cards are drawn by weight: the flashy ones come up about twice as often as the quiet ones (Landlord, Bouncer, Chimney and friends), and a card offered in the last few turns is very unlikely to show up again right away.

## Controls

| Key | Action |
| --- | --- |
| Click / tap the team ball, Enter | Open the question |
| Enter / Space | Check, then Okay |
| X / Backspace | Oops |
| 1 to 9 | Pick a multiple-choice answer, a power-up card or a team |
| T / F | True or false |
| Click / tap a zone, 1 to 9, arrows + Enter | Drop the ball |
| Esc | Pause menu (switch mode, restart, main menu); in the editor: back |

## Run locally

No build step, plain ES modules. Serve the folder with any static server:

```bash
python3 Niepotrzebne/devserver.py 8862
```

Then open <http://localhost:8862>.

## Files

- `index.html`, `css/style.css`: screens, layout, themes, editor and UI
- `js/main.js`: setup screen, game flow, question cards, end screen
- `js/engine.js`: board layout per round and the deterministic ball physics (240 Hz fixed step)
- `js/board.js`: canvas renderer, animations, glass, aiming, drops and every power-up effect on the board
- `js/powerups.js`: power-up list, icons and the card draw
- `js/decks.js`: saved decks, validation, bulk parser, import and export
- `js/editor.js`: question and power-up editor
- `js/themes.js`: palettes and painters for the three modes
- `js/fx.js`: snow, fireworks and the winner confetti
- `js/audio.js`, `sounds/`, `music/`: sound effects, Mr. Bruno's voice and the mode music
- `js/deck.js`: the demo question deck
- `js/deck-spanish.js`: the built-in Spanish deck
- `fonts/`: Grandstander and Nunito, self-hosted
- `worker/`: the GIPHY search proxy (Cloudflare Worker)
- `Niepotrzebne/`: dev server, headless screenshot and physics simulation scripts, the sound specs

## Credits

- Fonts, both SIL Open Font License 1.1:
  - [Grandstander](https://fonts.google.com/specimen/Grandstander) by Etcetera Type Co
  - [Nunito](https://fonts.google.com/specimen/Nunito) by Vernon Adams and contributors
- Music:
  - Jingle Ballz: "Christmas Special 5" by Pro Sensory, CC0
  - Ballz Drop: ["Little Party"](https://opengameart.org/content/little-party) by Snabisch, CC BY 3.0
- Mr. Bruno's voice: generated with Gemini text-to-speech (voice Leda).
- Sounds: rendered with [earshot](https://github.com/Leonxlnx/earshot) from public-domain recordings, free to use without credit (specs in `Niepotrzebne/sfx/`).
- GIF search powered by [GIPHY](https://giphy.com). The Spanish deck's GIFs are linked from GIPHY.
- Demo deck GIFs from Wikimedia Commons:
  - [Newton's cradle](https://commons.wikimedia.org/wiki/File:Newtons_cradle_animation_book_2.gif) by DemonDeLuxe (Dominique Toussaint), CC BY-SA 3.0
  - [Race horse](https://commons.wikimedia.org/wiki/File:Muybridge_race_horse_animated.gif) by Eadweard Muybridge, public domain
  - [Rotating earth](https://commons.wikimedia.org/wiki/File:Rotating_earth_(large).gif) by Marvel, CC BY-SA 3.0
  - [Oscillating pendulum](https://commons.wikimedia.org/wiki/File:Oscillating_pendulum.gif) by Ruryk, CC BY-SA 3.0
- Inspired by classroom plinko quiz games. All art, code and sounds are original.
