# Deez Ballz

A party plinko quiz for classrooms and game nights. Teams take turns answering a question; a right answer earns a drop. Aim the ball, watch it bounce through the pegs, break them for bonus points and land in a bucket worth 10 to 70.

Three maps with their own look: **Classic**, **Xmas** and **New Year**.

## How a game goes

1. Pick a map, 1 to 6 teams, 1 to 12 rounds, questions on or off and an optional timer.
2. Each round the board grows: more pegs, more buckets, fewer drop zones. Silver and gold pegs show up from round 2 and 3, solid pegs never break.
3. Every turn the team ball drops in, the question card opens, the host presses **Check** to reveal the answer and then **Okay** (correct) or **Oops** (wrong).
4. On a correct answer the team picks a zone along the top and the ball falls. Score = peg points + bucket value.
5. After the last round the winner gets a trophy, a ranking and a review of every question.

## Controls

| Key | Action |
| --- | --- |
| Click / tap a zone | Drop the ball |
| 1 to 9, arrows + Enter | Pick and drop a zone |
| Enter / Space | Check, then Okay |
| X / Backspace | Oops |
| Esc | Pause menu (switch map, restart, main menu) |

## Run locally

No build step, plain ES modules. Serve the folder with any static server:

```bash
python3 Niepotrzebne/devserver.py 8862
```

Then open <http://localhost:8862>.

## Files

- `index.html`, `css/style.css`: screens, themes and UI
- `js/engine.js`: board layout per round and the ball physics (240 Hz fixed step)
- `js/board.js`: canvas renderer, animations, aiming and drops
- `js/themes.js`: palettes and painters for the three maps
- `js/fx.js`: snow, fireworks and the winner confetti
- `js/audio.js`, `sounds/`: sound effects
- `js/deck.js`: the demo question deck
- `Niepotrzebne/`: dev server, headless screenshot and physics simulation scripts, the sound spec

## Credits

- Fonts: [Lilita One](https://fonts.google.com/specimen/Lilita+One) by Juan Montoreano and [Fredoka](https://fonts.google.com/specimen/Fredoka) by Milena Brandão, both SIL Open Font License 1.1.
- Sounds: rendered with [earshot](https://github.com/Leonxlnx/earshot) from public-domain recordings, free to use without credit (spec in `Niepotrzebne/sfx/spec.json`).
- Inspired by classroom plinko quiz games. All art, code and sounds are original.
