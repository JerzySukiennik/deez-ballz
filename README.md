# Deez Ballz

A party plinko quiz for classrooms and game nights. Teams take turns answering a question; a right answer earns a drop. Aim the ball, watch it bounce through the pegs, break them for bonus points and land in a bucket worth 10 to 70.

## Modes

- **OG Ballz**: the classic board.
- **Jingle Ballz**: snowy Christmas board with its own gift power-ups.
- **Ballz Drop**: New Year's Eve party board with fireworks and disco power-ups.

## How a game goes

1. Pick a mode, 1 to 6 teams, 1 to 12 rounds, questions and power-ups on or off and an optional timer.
2. Each round the board grows: more pegs, more buckets, fewer drop zones. Silver and gold pegs show up from round 2 and 3, solid pegs never break.
3. Every turn the team ball rolls in. Tap it (or press Enter) to open the question. Teams always keep their order on the side panel.
4. Question types:
   - **Reveal**: the host presses **Check** to show the answer, then **Okay** or **Oops**.
   - **Type the answer**: the team types, **Check** marks it green or red, the host confirms.
   - **True / false** and **multiple choice** with 2 or more cards: the wrong pick turns red, the right one green, the host confirms.
   - Any question can carry a GIF (`gif` field in the deck).
5. On a correct answer the team may play a power-up, then picks a zone along the top and the ball falls. Score = peg points + bucket value.
6. Every bucket starts each round behind glass. The first ball to reach a bucket shatters the glass and bounces off it.
7. Stars above some buckets pay out power-up cards: next turn the team picks one of them or skips.
8. After the last round the winner gets a trophy, a ranking and a review of every question.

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
| Landlord | all | Flag a bucket. Other teams landing there pay you rent this round. |
| Bouncer | all | Guard a bucket. Other teams bounce off it this round. |
| Copy Homework | all | Skip your drop and copy a team's last drop. |
| Steer | all | Time stops mid-board, the camera zooms in, pull back and fling the ball. |
| Tesla | all | The ball zaps nearby pegs with lightning. |
| AI | all | Shows a predicted score for every zone. Sometimes it hallucinates. |
| Unboxing | Jingle | Gift ball. In the bucket it unwraps a multiplier, stars or socks. |
| Secret Santa | Jingle | +10 to a team you pick, +25 to you. |
| Santa's Sack | Jingle | Two random power-ups at once. |
| Snowball | Jingle | Grows with every hit. Bigger ball, bigger points. |
| Chimney | Jingle | The ball skips the top half of the board. |
| Snowed In | Jingle | Snow covers the two best buckets on a team's next drop. |
| Mistletoe | Jingle | Pick a team. You both get your points +10. |
| Silent Night | Jingle | No one else can use power-ups until your next turn. |
| Fireworks | Ballz Drop | Blows the glass off every bucket. |
| Disco Ball | Ballz Drop | Three random buckets pay ×2. |
| Pop Off | Ballz Drop | After landing the ball pops out and drops again. Both count. |
| Called It | Ballz Drop | Call a bucket. Land in it for ×2. |
| **Mr. Bruno** | legendary | The ball becomes a MacBook, smashes straight down and pays ×2. Once per game: the last-place team gets it in the final round (Jingle: 3% from Unboxing). |

## Controls

| Key | Action |
| --- | --- |
| Click / tap the team ball, Enter | Open the question |
| Enter / Space | Check, then Okay |
| X / Backspace | Oops |
| 1 to 9 | Pick a multiple-choice answer, a power-up card or a team |
| T / F | True or false |
| Click / tap a zone, 1 to 9, arrows + Enter | Drop the ball |
| Esc | Pause menu (switch mode, restart, main menu) |

## Run locally

No build step, plain ES modules. Serve the folder with any static server:

```bash
python3 Niepotrzebne/devserver.py 8862
```

Then open <http://localhost:8862>.

## Files

- `index.html`, `css/style.css`: screens, layout, themes and UI
- `js/engine.js`: board layout per round and the deterministic ball physics (240 Hz fixed step)
- `js/board.js`: canvas renderer, animations, glass, aiming, drops and every power-up effect on the board
- `js/powerups.js`: power-up list, icons and the card draw
- `js/themes.js`: palettes and painters for the three modes
- `js/fx.js`: snow, fireworks and the winner confetti
- `js/audio.js`, `sounds/`: sound effects
- `js/deck.js`: the demo question deck
- `Niepotrzebne/`: dev server, headless screenshot and physics simulation scripts, the sound specs

## Credits

- Font: [Baloo 2](https://fonts.google.com/specimen/Baloo+2) by Ek Type, SIL Open Font License 1.1.
- Sounds: rendered with [earshot](https://github.com/Leonxlnx/earshot) from public-domain recordings, free to use without credit (specs in `Niepotrzebne/sfx/`).
- Demo deck GIFs from Wikimedia Commons:
  - [Newton's cradle](https://commons.wikimedia.org/wiki/File:Newtons_cradle_animation_book_2.gif) by DemonDeLuxe (Dominique Toussaint), CC BY-SA 3.0
  - [Race horse](https://commons.wikimedia.org/wiki/File:Muybridge_race_horse_animated.gif) by Eadweard Muybridge, public domain
  - [Rotating earth](https://commons.wikimedia.org/wiki/File:Rotating_earth_(large).gif) by Marvel, CC BY-SA 3.0
  - [Oscillating pendulum](https://commons.wikimedia.org/wiki/File:Oscillating_pendulum.gif) by Ruryk, CC BY-SA 3.0
- Inspired by classroom plinko quiz games. All art, code and sounds are original.
