# Deck Chess — Visual Design

This file defines how the site looks: colours, type, sizes and the layout of the screens. `DESIGN.md` defines what the site does. If a screen has an option that is not mentioned here, the option stays and follows the rules below.

All sizes are CSS pixels.

## 1. Principles

- The board is the centre of every screen. Everything else is quiet.
- The identity comes from the colours and from one sign: a hidden setup is shown as a row of face-down red cards.
- No slogans, no headings larger than 20px, no marketing columns, patterns, gradients, shadows or decorative icons.
- Red marks the one main action of a screen and face-down cards. It is never used for leaving or resigning.
- The colours of the board and the pieces (cburnett) do not change.

## 2. Colours

| Token | Value | Use |
| --- | --- | --- |
| `--page` | `#10201b` | Page background, background of text fields |
| `--panel` | `#1a3029` | Panels, secondary buttons directly on the page |
| `--raised` | `#264239` | Options and secondary buttons inside a panel; hover of secondary buttons on the page |
| `--line` | `#48635a` | Separators |
| `--field-line` | `#6d877d` | Border of text fields |
| `--text` | `#f3ead8` | Main text |
| `--text-2` | `#c3d0c7` | Explanations, navigation links |
| `--label` | `#a9bbb0` | Labels above groups, game number, footer |
| `--selected` | `#f0d9b5` | Selected option, countdown |
| `--on-selected` | `#2a1a10` | Text on `--selected` |
| `--primary` | `#c9412f` | Main button, face-down card |
| `--on-primary` | `#ffffff` | Text on `--primary` |
| `--primary-off` | `#48322d` | Main button while it is disabled |
| `--on-primary-off` | `#e4cfc6` | Text on `--primary-off` |
| `--king-mark` | `#e8836f` | Square of a marked king |
| `--used-file` | `#f0907e` | Letter of a file that a king has used |
| Light square | `#f0d9b5` | |
| Dark square | `#b58863` | |

Further colours, for what the table above does not cover:

| Token | Value | Use |
| --- | --- | --- |
| `--raised-hover` | `#315247` | Hover of options and buttons inside a panel |
| `--primary-hover` | `#b53828` | Hover of the main button |
| `--error` | `#f7a898` | Errors, "disconnected" |
| `--alert` | `#6b4213` | Background of the line about a lost connection |
| `--earlier` | `#e9b44c` | "Earlier position" and the frame of the board |
| `--mistake`, `--blunder` | `#f0b429`, `#ff9c8f` | Judgements of the analysis |
| `--low-time` | `#f2a65a` | Background of a running clock below 20 seconds, with `--on-selected` |
| `--bar-dark`, `--bar-light`, `--bar-unknown`, `--bar-middle` | `#0a1512`, `#f3ead8`, `#48635a`, `#c9812f` | Evaluation bar and graph |

- The clock of the player to move has the colours of a selected option.
- The best move, castling and draw claims are shown in green on the board; files forbidden for the king are hatched in red.
- Text has a contrast of at least 4.5:1 against its background. This also holds for new colours that this table does not name (errors, warnings, "Earlier position", analysis judgements).
- Colour is never the only sign: a used file is also struck through, a selected option is also marked for screen readers.

## 3. Type

One family everywhere: **Figtree** (SIL Open Font License), served with the site, with `system-ui, sans-serif` as fallback. Weights 400, 600 and 700.

| Use | Size | Weight |
| --- | --- | --- |
| Heading of a page or dialog | 20 | 700 |
| Site name, score line, main button | 17 | 700 |
| Body text, text fields, secondary buttons, player names | 16 | 400 / 600 / 700 |
| Navigation, options, explanations in a panel | 15 | 400 / 600 |
| Labels above groups | 14 | 400 |
| File letters, footer | 13 | 400 |
| Clocks of the game | 28 | 700 |
| Number in the evaluation bar, which is only 30 wide | 11 | 700 |

Line height is 1.5 for running text and 1.2 for single lines. Clocks and countdowns use tabular figures.

## 4. Shapes and spacing

| Element | Value |
| --- | --- |
| Corner radius | board and setup strips 4, controls 5, panels 6 |
| Option | height 44, gap 6 |
| Secondary button | height 48, gap 10 |
| Main button | height 52; 58 on phones |
| Text field | height 44, padding 0 12, border 1 |
| Panel | padding 18, gap 14 between groups |
| Label to its group | 6 |
| Page margin | 24; 16 on phones |

- Everything that can be pressed is at least 44 high and 44 wide. Exceptions: links inside running text, and the moves in the move list, which are 32 high for a mouse and 44 for a finger.
- Keyboard focus: outline of 3 in `--selected`, offset 3.
- A piece fills 92 % of its square.
- A face-down card fills 72 % of its square, centred, radius 4, plain `--primary`.

## 5. Home screen

Reference size 1280 × 800.

```
┌ Deck Chess   How to play   My decks   Analysis board        (sound) ┐
│        ┌───────────────────────────┐  28  ┌──────────────────┐      │
│        │ red cards                 │      │ explanation      │      │
│        │ black pawns               │      │ Opponent         │      │
│        │                           │      │ Your name        │      │
│        │        640 × 640          │      │ Games in series  │      │
│        │                           │      │ Minutes + seconds│      │
│        │ white pawns               │      │ Time to build    │      │
│        │ R K B N Q B R N           │      │ [ Create a link ]│      │
│        └───────────────────────────┘      └── width 340 ─────┘      │
└ Free software, GPL-3.0. Source and credits                          ┘
```

- **Header:** padding 8 / 24, gap 28 (18 on phones), links in `--text-2`, not underlined. It stands on every screen without a board. Screens with a board have the score line or a heading there, 44 high, with the sound switch in the corner. Up to 480 wide the links stand in a second row below the name, because they do not fit next to it.
- **Main area:** padding 16 / 24 / 24; board and panel are centred as a pair, aligned at the top. The board shrinks with the window, so that board and panel stay visible without scrolling at 1280 × 800.
- **Board:** a picture, not playable. Top row face-down cards, bottom row `RKBNQBRN`.
- **Panel text:** "Both players arrange their back rank in secret. The rest is normal chess."
- **Groups**, each with its label:

| Label | Options | Columns | Preselected | Shown for |
| --- | --- | --- | --- | --- |
| Opponent | Friend, Computer, Same device | 3 | Friend | always |
| Your name | text field | – | last name | Friend |
| Level | 1 to 8 | 4 | last level | Computer |
| Games in the series | Free, 4, 6, 8 | 4 | 4 | always |
| Minutes + seconds per move | 3 + 2, 5 + 3, 10 + 0, 10 + 5, 15 + 10, 30 + 20 | 3 | 5 + 3 | Friend |
| Time to build a setup | 1 min, 2 min, 5 min | 3 | 1 min | Friend |

- The eight levels stand in two rows of four. The name of the chosen level stands on the right of the label.
- Explanations of a choice (15, `--text-2`) stand directly below its group. An unfinished match or room stands above the first group, with a button to go on.
- **Main button:** "Create a link" (Friend), "Play" (Computer), "Start" (Same device).
- **Below 1024 wide:** one column. Instead of the whole board only a strip of two rows is shown, the face-down cards above the own back rank; then the panel in full width.
- **Footer:** one line, `--label`, padding 10 / 24 / 14. It is the same on every screen, and on all but this one it ends with a link "Start page" on the right.

## 6. Setup screen

Reference size 390 × 844, padding 16, gap 14, from top to bottom:

1. **Status line:** game number left (15, `--label`), score in the middle (17 / 700), countdown right (15 / 700, `--on-selected` on `--selected`, padding 5 / 10, radius 5).
2. **Opponent's earlier setups**, newest first, each with a label such as "Boris, game 2" and its "Save" button. A setup is a strip of eight squares over the full width, so that its files stand exactly above those of the own board. The square of the king has `--king-mark`. The newest strip has full strength, older ones 70 % opacity.
3. **File letters** a to h under the strips. Files that the opponent's king has used are struck through in `--used-file`. Below: "Boris can't put the king on b or h again." Only in a series.
4. **Own setup:** label "Your setup", on the right "You play Black" once that is known, then two rows, pawns and back rank. While a piece on the board is selected, a button "Take back" stands on the right instead. Files forbidden for the own king stay hatched while the king is in hand.
5. **Pocket:** panel with padding 10 / 14; pieces of 52 on a light square, more than five in two rows. When only one piece is left, a short text stands next to it, for example "Place your king. You can't use a or g again." An empty pocket takes no space.
6. **Secondary buttons** in one row of three: My decks, Random, Classical.
7. **Main button:** Ready, disabled until all eight pieces stand.

Notes about the setup (15, `--text-2`) stand below the pocket, everything else (whether the opponent is ready, the own earlier setups, "Leave the series") below them. Items 6 and 7 stand at the bottom of the screen and stay there while the rest is scrolled. With more than two earlier setups the two newest are shown, the others after "Show earlier".

On wide screens the setups and the own board form the left column (at most 640 wide), the pocket and the buttons the right one (340).

## 7. Reveal

- The board and the player bars are those of the game screen; nothing jumps when the game begins.
- The opponent's back rank starts as eight face-down cards. They turn from the a-file to the h-file as seen on the screen from left to right: horizontal scale from 1 to 0 with the card, then 0 to 1 with the piece, 320 ms per card, each card 90 ms after the one before. The whole reveal takes 950 ms.
- On one device nobody has seen both setups, so both back ranks turn over at the same time.
- As soon as a move is made, all cards are gone; nobody has to wait for them. The computer's first move comes after the reveal.
- Both kings' squares have `--king-mark` until White's clock starts, and without clocks until the first move.
- "White's clock starts in 8 s" stands in the panel with the buttons, text 17, number bold on the right.
- With `prefers-reduced-motion` the pieces appear at once.

## 8. Other screens

Game, analysis, decks, series summary, invitation and error screens keep their layout and take over colours, type and shapes from this file. "Resign" and "Leave the series" are secondary buttons.

- On phones the board of a game is as wide as the screen, without the page margin, so that the squares are easy to hit. Panels keep the margin.
- Phones are screens up to 800 wide; there the column moves below the board.
- **How to play:** a panel 520 wide with four short parts, each with a picture made of the same squares and pieces as the boards. The castling examples show the two lower ranks before and after the move, side by side, on phones below each other.
- **Icon:** a face-down card on a light square. **Link preview:** 1200 × 630, name and one sentence on the left, the board of the home screen on the right.
