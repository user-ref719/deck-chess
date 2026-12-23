# Deck Chess — Design Document

Working name: **Deck Chess**. Status: v1 design, 2026-12-22.

## 1. Summary

Deck Chess is a chess variant in which each player builds their own back-rank setup before the game and brings it to the match without seeing the opponent's setup. Version 1 is a small website where friends play each other through invite links.

**Core idea: a setup is a deck.** As in collectible card games, each player keeps a library of named setups; some setups do well against others, and over time a "meta" forms. This is the difference from Placement Chess (Bronstein / Pre-Chess), where pieces are placed one at a time during the game, alternately and in reaction to the opponent. Here the setup is fixed in advance and hidden.

Other differences from Chess960: the king does not have to stand between the rooks, both bishops may stand on squares of the same colour, and castling is a relative rule that works the same way from every setup (Section 2.2).

## 2. Rules

Every rule other than castling is standard chess: pawn moves, en passant, promotion, check, checkmate, stalemate, the fifty-move rule and threefold repetition. Where this document is silent, the FIDE Laws of Chess apply.

### 2.1 Setup

- Pawns stand on their usual ranks (2nd and 7th).
- Each player places 8 pieces on their back rank: 1 king, 1 queen, 2 rooks, 2 bishops, 2 knights, in any order.
- The king need not stand between the rooks; the two bishops may stand on squares of the same colour.
- White's and Black's setups are independent; they do not have to mirror each other.

**Setup code:** a setup is written as 8 letters from the a-file to the h-file, using `K Q R B N`, for example `RNBQKBNR` (the classical setup) or `NRKBBQRN`. The code is the same for both colours; the colour decides which rank it is placed on.

### 2.2 Relative castling

The king moves **two squares** towards the rook; the rook jumps over the king and lands on the square the king passed over. This is FIDE's own definition of classical castling. Target files never appear in the definition, so the rule carries over to every setup unchanged.

| Start | Result | Note |
| --- | --- | --- |
| King e1, rook h1 | King g1, rook f1 | classical short castling |
| King e1, rook a1 | King c1, rook d1 | classical long castling |
| King b1, rook g1 | King d1, rook c1 | specific to this variant |

Conditions:

1. There must be **at least two squares** between the king and the rook, and every square between them must be empty. If the rook is one or two squares from the king, that rook cannot castle.
2. Neither the king nor that rook may have moved.
3. The king may not be in check, may not pass through an attacked square, and may not land on an attacked square.

Consequences: there is at most one castling move in each direction, because the farther rook's path is blocked by the nearer one. Which side of the board the rook stands on does not change the rule.

### 2.3 Notation and FEN

- **SAN:** `O-O` = castling towards the h-file, `O-O-O` = castling towards the a-file. Since there is at most one castling move per direction, this is unambiguous.
- **UCI / internal moves:** castling is encoded as "king captures own rook", as in Chess960 (for example `e1h1`). In the UI, dragging the king onto the rook or two squares towards it castles.
- **FEN:** castling rights use Shredder-FEN, i.e. the file letters of the rooks that may still castle (for example `HAha`). In the classical setup this means the same as `KQkq`.

### 2.4 Draws

Draws follow the FIDE Laws of Chess exactly.

- **Automatic:** stalemate, insufficient material, fivefold repetition, and 75 moves by each side without a capture or pawn move. If the last move gives checkmate, checkmate takes precedence.
- **On claim only:** threefold repetition, and 50 moves by each side without a capture or pawn move. The game continues unless a player claims. Only the player to move may claim, either for the position on the board or for the position that their next move will create.
- **By agreement:** one player offers, the other accepts.
- **Flag fall:** a player who runs out of time loses, unless the opponent has no possible way to give checkmate; then the game is a draw.
- **Known exception:** blocked positions in which neither side can ever give checkmate are not detected; they end by agreement, by claim or by the 75-move rule.

## 3. Free play, series and room flow

Two players meet in a room created through an invite link and play as many games there as they like. Whoever creates the room chooses between two formats. Matchmaking queues come later (Section 8).

| Format | Length | Restriction | What it rewards |
| --- | --- | --- | --- |
| Free play | unlimited rematches | none | trying out and refining one setup |
| Series (preselected, with 4 games) | 4, 6 or 8 games | king rule | a deck of several different setups |

### 3.1 Rules of both formats

- **Colours:** drawn at random at the reveal of the first game, then alternating from game to game. From the second game on, both players know their colour while they build, and the board and all setups are shown from that colour's side. Before that, they are shown from White's side.
- **Score:** a win is worth 1 point, a draw ½. The score and the number of the game are always visible.
- **Earlier setups:** both players' setups become public at the reveal. While building the next setup, a player sees the opponent's earlier setups of this room opposite the own back rank, with the files aligned to the board. The latest one stands out most. The own earlier setups can be shown as well.
- **PGN:** the PGN of one game or of all games so far can be copied, or downloaded as a file; all games together make one file. The summary of a series has a button for that too.

### 3.2 Free play

- There is no king rule.
- A rematch starts when both players want it. The previous setup, king included, is already on the board; the player may play it again unchanged or alter it.
- When the setup phase runs out, the previous setup is played.

### 3.3 Series

- **King rule: Within a series, a player's king may not start twice on the same file.** It applies to each player's own king only. In a series of 8 games, the king therefore starts on every file exactly once.
- The series ends early as soon as one player leads by more points than there are games left. If the score is level after the last game, the series is drawn.
- After a game, the next setup phase starts when both players have pressed "Next game", or after 30 seconds.
- Abandoning a game (resigning, or staying away until the opponent claims the win) loses that game only. A separate "Leave the series" button, which asks for confirmation, ends the whole series: the opponent wins it, whatever the score is. A game that is running at that moment is lost by resignation.
- The files on which the own king has already started are blocked, with a short explanation, and marked as long as the king is in hand. The files used by the opponent's king are visible too: they are struck through below the opponent's earlier setups.
- The previous setup is already on the board, but its king is back in the pocket.
- "Random" obeys the king rule; "Classical" is disabled if the king rule forbids it; saved setups that break the rule are greyed out and cannot be loaded.
- When the setup phase runs out, these are tried in order: the player's default setup, the mirror image of the previous setup, a random setup that obeys the king rule.
- At the end, a summary shows all setups and results side by side.
- A rematch after a finished series starts a new series of the same length. Score, earlier setups, king rule and colours start afresh.

### 3.4 Room flow

1. A player creates a room: chooses the format, the time control (for example 5+3) and the time to build a setup (1, 2 or 5 minutes; 1 is preselected) and receives an invite link.
2. The opponent joins through the link.
3. **Setup phase:** each player picks a saved setup or builds a new one. The phase lasts as long as the creator has chosen, in every game of the room. The invitation says how long that is, on the creator's page as well as on the one on which the opponent joins. If it runs out in the first game, the player's default setup is used, or the classical setup if none is saved; for later games see Sections 3.2 and 3.3.
4. The setup is sent to the server and **kept secret on the server**; a client never receives the opponent's setup before the reveal. The opponent only sees that the player is ready, not whether the setup was changed since the last game.
5. When both setups have arrived, the server reveals both setups at the same moment, together with the colours if they were still unknown.
6. After the reveal, both players have 10 seconds to look at the position while neither clock runs; then White's clock starts. The game is played with a normal chess clock. At the end, the result, the score and the PGN are shown.
7. In free play a "Rematch" button leads back to step 3. In a series "Next game" does so until the series is over; then come the summary and the rematch.

### 3.5 Playing on one device

Both formats work on one device without the server, with the same rules. The players are called Player 1 and Player 2. They build one after the other, Player 1 first; each sees the earlier setups, but not the one the other has just built. There are no clocks and no time limits, so one press on "Next game" or "Rematch" is enough. The player to move can resign, and a draw is agreed with a confirmation on the shared screen. "Leave the series" asks which of the two leaves.

### 3.6 Setup library

Each player can name and save setups ("decks"). Version 1 has no accounts, so the library is stored in the browser (localStorage). One saved setup can be marked as the default setup, which an online game uses when the setup phase runs out (Sections 3.3 and 3.4). Setups are exported and imported as setup codes.

- **My decks:** a page of its own (`?decks`), reached from the header, on which the library is looked after without a game. A new deck is built on the same half board as in the setup phase, with "Random" and "Classical"; it is always shown from White's side. Every deck can be edited (name and pieces), renamed, deleted after a confirmation, made the default, and its code can be copied. A pasted code opens as a new deck, which only needs a name.
- **Saving played setups:** next to every setup listed from an earlier game there is a "Save" button, for the own setups and the opponent's alike. They are listed in three places: in the setup phase (Section 3.1), with the result of a game, and in the summary of a series. One press saves the setup under the player's name and the number of the game, for example "Boris, game 2"; it can be renamed later. If the library already contains the setup, the button says "Saved".
- **Only revealed setups** can be saved this way. While the second player builds on one device, the buttons do not tell what the first player has just saved (Section 3.5).

## 4. Interface and look

Colours, type, sizes and the layout of the screens are defined in [VISUAL_DESIGN.md](VISUAL_DESIGN.md). This section says what the screens do. In the code, all colours and sizes stand in one file, `apps/web/src/theme.css`.

- **Board:** Chessground, Lichess's own board component. Dragging, last-move highlight, move destinations, premoves and arrows come ready.
- **Pieces:** the open-source set cburnett. The licence of everything that comes from others, also of the font and the sounds, is checked and credited on the page "Source and credits" (`?credits`), to which the footer of every screen leads.
- **Game screen:** board on the left; on the right the two clocks with the move list between them, and resign/draw buttons below. When a draw can be claimed (Section 2.4), the draw button becomes "Claim draw". On phones the clocks move above and below the board.
- **Browsing through the moves:** Section 4.2.
- **Header:** the screens without a board have a header with links to the home screen, "How to play", "My decks" (Section 3.6) and "Analysis board" (Section 4.4). Screens with a board have the score line instead; their way back is "Start page" in the footer.
- **Home screen:** a panel on which every new game is set up at once, next to the picture of a board. The opponent is a friend, the computer (Section 8.3) or somebody on the same device (Section 3.5); the format, the time control, the time to build a setup and the level are chosen in the same place. Only playing with a friend needs the server; if this copy of the site knows none, that choice is switched off and the page says so.
    - The last choices and the name are remembered in this browser.
    - **Nothing is lost:** a room in which the player was less than 30 minutes ago (the server closes unused rooms after that time), a running online game and a match against the computer are offered above the choices, to go on with. If a game or a series against the computer is not over, a new match asks first.
- **How to play:** a short page with pictures (`?help`): building a setup, the reveal, castling with two examples, the series and the king rule. Whoever has been invited can read it before joining; from there a button leads back to the invitation.
- **Link preview:** messengers show a title, a sentence and a picture below every link to the site, so also below an invitation.
- **Score line:** a narrow line above the setup and game screens shows the number of the game and the score, for example "Game 2 of 4 · Anna 1 – 0 Boris".
- **Setup screen:** the board shows only the player's own half; the 8 pieces wait in a pocket and are dragged onto the back rank, or pressed there one after the other. A piece on the board goes back when it is dragged off, or selected and sent back with "Take back". Further buttons: "My decks" (the saved setups, codes and saving), "Random", "Classical" and "Ready". From the second game on, the opponent's earlier setups stand above the board (Section 3.1), the two latest ones at first; files forbidden by the king rule are hatched while the king is in hand. The opponent is always called by name. Unusual choices (same-colour bishops, king not between rooks) get a small informational note, never a warning.
- **Castling hints:** when the king is selected, the destination of every legal castling move and the square the rook will land on are highlighted, so players learn the rule by seeing it.
- **Claiming a draw:** the draw button becomes "Claim draw" whenever the player to move has a valid claim (Section 2.4). If the position on the board already qualifies, one click ends the game. Otherwise the click highlights only the moves that would create a qualifying position; choosing one claims the draw without playing the move, and clicking anywhere else cancels. An invalid claim is therefore impossible in the UI; the server rejects one without a time penalty.
- **Reveal moment:** the opponent's setup lies on the board as eight face-down cards, which turn over one after the other in less than a second. On one device this happens to both setups. This is the one "show" moment, carrying the excitement of the hidden setup.
    - It lies within the 10 seconds of Section 3.4 and delays no clock. The computer waits for it with its first move.
    - It is shown once, by a page that was open at the reveal. After a reload or a reconnection the pieces are there at once.
    - The cards are drawn only when both setups are known. Before that, the page has no cards and nothing else that depends on the opponent's setup.
    - Whoever has asked the device for less motion sees the pieces at once.
- **Result of a game:** below the result and the button for what comes next, both setups of the game stand side by side. The analysis of the game (Section 4.3) stands next to the moves.
- **Series summary:** one row per game with both setups side by side in the colours in which they were played, the result between them, and the evaluation of the starting position.
- **Sounds:** both players hear every move; Section 4.1 says what is played when. A button on every screen turns all sounds off, and the browser remembers the choice.

**Licence note:** Chessground is GPL-3.0; a site that uses it must also publish its source code under the GPL. The repository is public from the start.

### 4.1 Sounds

There are six short sounds: move, capture, win, loss, draw and notification. They belong to the site and are loaded before they are needed. In the table, "piece" is the move or the capture sound, whichever fits the move (en passant is a capture); `@` gives the start in seconds, speed and volume are 1 unless given.

| Move | Sounds |
| --- | --- |
| Any other move | piece @ 0 |
| Castling | move @ 0; move @ 0.13, speed 0.94, volume 0.85 |
| Check | piece @ 0; notification @ 0.09 (after a capture @ 0.2), speed 1.5, volume 0.5 |
| Promotion | piece @ 0; notification @ 0.10, 0.20 and 0.30 with speeds 1.2, 1.5 and 1.8, volume 0.45 (after a capture 0.1 later) |
| Stalemate | piece @ 0; move @ 0.18, speed 0.7, volume 0.7; result @ 0.65 |
| Checkmate | piece @ 0; move @ 0.18, speed 0.6; move @ 0.32, speed 0.5; result @ 0.75 |

- **One pattern per move:** if several fit, the first of checkmate, stalemate, promotion, check, castling is played. The one exception is castling with check: after the two strokes the check notification follows @ 0.22.
- **Result:** the winner hears the win, the loser the loss, and after a draw both hear the draw sound. If a move ended the game in another way than by checkmate or stalemate, the result starts @ 0.65. If the game also ends the series, only the result of the series counts. On one device a win by either player plays the win sound.
- **Notification:** when the opponent enters the room, at the reveal, and when the opponent offers a draw or a rematch. Two in a row, once per game, when the own clock falls to 20 seconds.
- **Setup phase:** a quiet move sound (volume 0.4) in each of the last 5 seconds, unless the own setup has been submitted.
- **Nothing old:** what happened while the page was closed or disconnected stays silent, and so does everything before the first touch, because browsers forbid it.
- **Browsing through the moves (Section 4.2):** only the move or capture sound of the move that led to the position shown, castling with both strokes; the starting position has the plain move sound. The notifications for check and promotion, the extra strokes for mate and stalemate, and the result are not repeated.

### 4.2 Browsing through the moves

As on Lichess, every position of a game can be looked at again: online, on one device and against the computer, during the game and after it.

- **Four buttons** stand directly above the move list: to the start, one move back, one move forward, to the end. The start is the position before the first move.
- **Keyboard:** left and right arrow go one move back and forward, the up arrow goes to the start and the down arrow to the end. While something is being typed, the arrows belong to the text field.
- **Move list:** pressing a move shows the position after it. The move whose position is shown is highlighted and stays in view.
- **During the game**, no piece can be moved in an earlier position. The board then loses most of its colour and gets a yellow frame, and "Earlier position" stands between the buttons.
- **Back to the game:** as soon as a move is made, by either player, the board shows the latest position again. The end of a game without a move, for example by resignation, leaves the board where it is.
- **Nothing else changes:** the clocks run on, and resigning, offering, accepting and claiming a draw work as usual. If a draw is claimed, the board first returns to the latest position.
- **On phones**, the buttons and the move list stand between the board and the other buttons, the list as a single line that can be scrolled sideways. A pressed move and the board are thus always visible together.
- Browsing happens in the player's own browser only. The server and the opponent do not learn of it.

### 4.3 Analysis of finished games

When a game is over, online, on one device or against the computer, a chess engine (Section 5.3) looks at every position of it, by itself and in the player's own browser.

- **Order:** one position after the other. The starting positions come first, those of all games on the page, because they say how good the two setups are against each other; then the moves, those of the latest game first. How far it has come is shown. Nobody has to wait for it: the next game can start at any time, and the earlier games are finished in the background.
- **Effort:** 2,000,000 nodes for a starting position and 300,000 for every other one, so that the result does not depend on how fast the device is.
- **Score:** always from White's point of view, in pawns with one decimal: `+0.8` is good for White, `-1.2` for Black. A forced mate is `#3` if White gives it in three moves and `#-3` if Black does; checkmate on the board is `#`.
- **Evaluation bar:** a narrow bar beside the board, as on Lichess. The side at the bottom of the board has its share at the bottom. It shows the position that is on the board, also while browsing. Without an evaluation yet it is grey.
- **Starting position:** "Starting position: +0.9" stands out above everything else in the analysis. From -0.6 to +0.6 it says "about equal": White moves first, and for that alone the engine gives up to about +0.6 when both sides have the same setup. The series summary shows the same next to every game.
- **Graph:** the evaluation after every move, White's advantage above the middle line and Black's below. Pressing it shows that position on the board.
- **Mistakes and blunders:** a score is turned into winning chances between -1 and 1 with Lichess's formula, `2 / (1 + exp(-0.00368208 * centipawns)) - 1`; a mate counts like a very high score. A move that costs its player 0.2 or more is a mistake (`?`), 0.3 or more a blunder (`??`). Both are marked in the move list and in the graph. When such a move is shown, the text next to the graph names the best move instead of it.
- **Best move:** an arrow on the board shows the best move in the position on the board.
- **"Analyse"** opens the game on the analysis board (Section 4.4) in a new tab, so that the room or the running series stays open.
- **Fair play: as long as an online game is running, the engine does not run and no score is visible anywhere on the site.** This counts from the reveal to the end of the game and for all tabs of the browser, not only for the one with the game: an analysis that is under way stops and goes on after the game. Between two games of a room, in the setup phase, the engine may work on the finished games.
- **How the tabs know:** the tab with the game notes in localStorage that the game is running, and until when at the latest: until both clocks would have run out. The note is renewed with every move and removed at the end. So a player who closes the page in the middle of a game does not get the engine back at once, and neither is it locked for ever if the server has restarted.
- **If the engine cannot be loaded**, the page says so and offers to try again. Everything else works as before.

### 4.4 Analysis board

A board on which one person moves the pieces of both sides, with the engine next to it.

- **Opening it:** from the header (`?analysis`), with two setup codes, a FEN or a PGN; from a finished game with "Analyse"; or through a link. From a PGN the main line is taken, without its variations. What cannot be read gets an explanation.
- **Moves:** every legal move can be played, for both sides. A different move in an earlier position starts a variation; nothing that was there is lost. The move list shows variations in brackets. Buttons, arrow keys and sounds work as in Section 4.2.
- **Engine:** it looks at the position on the board and shows the evaluation bar, the score, the depth and the three best continuations, whose first moves can be pressed to play them. It stops after 30 seconds per position. It can be switched off, and the browser remembers that.
- **Link:** the page's address always describes what is shown: the starting position, the moves of the line that is being looked at, which of its positions is on the board, and the side from which it is seen. "Copy link" copies it; whoever opens it sees the same position and can go through the same line. Other variations are not part of the link. The FEN can be copied too.
- **During an online game** in the same browser the board cannot be opened, and one that is open is closed: instead of it, the page says why and leads back to the game (Section 4.3). It opens by itself when the game is over.

## 5. Architecture

Everything is written in TypeScript, in one repository (pnpm workspaces), except for the chess engine. The rules engine runs with the same code on the server and in the browser: the server decides, the browser only uses it for move hints.

| Part | Technology | Responsibility |
| --- | --- | --- |
| `packages/rules` | TypeScript + chessops | Board, move generation, relative castling, check/mate/stalemate, FEN, SAN and PGN; score, colours and king rule of a series. No UI or network dependencies. |
| `apps/server` | Node.js + Fastify + WebSocket, SQLite | Rooms, secret setups, move validation, clocks. Finished games are written to SQLite as PGN. |
| `packages/engine` | Fairy-Stockfish (C++), compiled to WebAssembly with Emscripten | Evaluates positions in the browser (Section 5.3) and is the opponent of Section 8.3. Knows nothing about rooms or screens. |
| `apps/web` | Vite + TypeScript + Svelte + Chessground | Room, setup, game and analysis screens. |

Why these choices:

- **chessops:** Lichess's TypeScript rules library; board representation, attack tables, FEN and SAN are ready. It implements castling with fixed target squares (Chess960 style), so castling and castling rights are rewritten in a separate module inside `packages/rules`; everything else is reused from chessops.
- **Server authority:** because setups are secret, the server never sends the opponent's setup to any client before the reveal, and it validates every move and the clock. The browser is not trusted.
- **Svelte:** little code and readable components; easier to follow than React for someone with little coding experience.
- **SQLite:** no separate database server; a single file that is easy to back up.
- **Why not the Lichess server (lila):** it is written in Scala and far too large for one variant. A move to a fork of pychess-variants will be reconsidered at the "real site" stage.

**Deployment (friends version):** the web app stays on GitHub Pages; the server runs on Render's free plan in Frankfurt, as a single process. The free server sleeps after 15 minutes without traffic, so the web app shows that it is waking up (about one minute). Its disk is not kept, so saved games may disappear; players can copy the PGN. Rooms live in memory; if the server restarts, running games are lost. This is acceptable for version 1. The first deployment happens in stage 4, because two devices cannot meet without a server.

**Serious launch:** when the site opens to everyone, hosting is chosen again: a server that never sleeps, saved games on a permanent disk, limits per network address and an own domain. Until then no code may depend on Render; addresses, port and database path come from settings.

### 5.1 Repository layout

```
deck-chess/
  DESIGN.md               # what the site does
  VISUAL_DESIGN.md        # how it looks
  CLAUDE.md
  package.json            # pnpm workspace root
  packages/
    rules/                # pure rules engine + tests
    engine/               # Fairy-Stockfish: patches, build script, compiled engine + tests
  apps/
    server/               # Fastify + WebSocket server + tests
    web/                  # Vite + Svelte + Chessground client
  e2e/                    # Playwright end-to-end tests
  render.yaml             # how Render builds and starts the server
```

### 5.2 Server–client messages

All messages are JSON over one WebSocket connection per player.

| Message | Direction | Payload |
| --- | --- | --- |
| `room:create` | client → server | series length (4, 6, 8, or `null` for free play), time control, minutes to build a setup (1, 2 or 5; 1 if they are missing), player name, default setup code (optional) |
| `room:created` | server → client | room id, invite link, player token |
| `room:join` | client → server | room id, player name, default setup code (optional) |
| `room:joined` | server → client | room id, player token |
| `room:reconnect` | client → server | room id, player token |
| `room:state` | server → clients | series length, time control, minutes to build a setup, players present, phase (waiting / setup / playing / finished), number of the game, who is ready, time left in the setup phase or until the next game, when the win can be claimed against a disconnected player, who offers a rematch, how the series ended |
| `room:history` | server → clients | all finished games of the room or series: both setups, who played White, winner, reason, PGN |
| `setup:default` | client → server | the player's new default setup code, or none |
| `setup:submit` | client → server | setup code |
| `game:start` | server → both clients | both setup codes, colours, starting FEN, clocks |
| `game:sync` | server → reconnected client | everything in `game:start`, moves so far, current FEN, open draw offer |
| `move` | client → server | UCI move |
| `move:ok` | server → both clients | move, new FEN, remaining times, open draw offer |
| `move:rejected` | server → sender | reason |
| `draw:offer` / `draw:accept` / `resign` | client → server | — |
| `draw:offered` | server → both clients | colour of the player who offers |
| `draw:claim` | client → server | optional UCI move that creates the claimed position |
| `win:claim` | client → server | — |
| `game:end` | server → both clients | result, reason, PGN, final clocks |
| `rematch:offer` / `rematch:accept` | client → server | — |
| `game:next` | client → server | — |
| `series:leave` | client → server | — |
| `keepalive` | client → server | — |
| `heartbeat` | server → client | — |
| `error` | server → sender | error code, fixed English text |

- **Reconnecting:** the player token is a secret that the server gives to one player only; the browser keeps it. Whoever sends it with `room:reconnect` gets that player's seat back, and an older connection of the same player is closed. The room id, which is part of the invite link, is not enough.
- **Invite link:** `?room=` and the room id. If the players have 2 or 5 minutes to build, `&build=` and that number follow, so that the invited player knows before joining. This is only information; the server alone decides when the time is up.
- **Default setup:** it is as secret as a submitted setup. The server needs it in advance, because the player may be disconnected when the setup phase runs out. The player can choose another one at any time; it counts from the next reveal.
- **Look time:** moves are rejected during the 10 seconds after the reveal, so both players really get them.
- **Draw offer:** it stays open until the opponent accepts it or makes a move.
- **Disconnected opponent:** the clock keeps running. `win:claim` succeeds once the opponent has been disconnected for 60 s without a break; time before White's clock starts does not count.
- **Rematch:** when both players agree, the same room returns to the setup phase. In free play the history goes on; after a series it is emptied and new colours are drawn.
- **King rule:** the server checks it for every submitted setup. A refusal goes to the sender only; the opponent does not learn of the attempt.
- **History:** it is sent after every game, at the start of a new series and, before `room:state`, after a reconnection. Score, colours, used king files and earlier setups all follow from it, so a player who comes back sees them again. It never contains a setup of a game that has not been revealed.
- **Ready:** in the setup phase it means that a setup has been submitted, and after a game of a series that "Next game" has been pressed. It never tells more than that.
- **Browser and seat:** the browser stores the player token together with the room id. Opening the invite link again in the same browser therefore leads back to the player's own seat, never to the opponent's.
- **Keepalive:** as long as a player's page is open in a room, it sends `keepalive` every 4 minutes, so that the server does not fall asleep while somebody thinks or waits. Pages outside a room send nothing.
- **Heartbeat:** the server sends `heartbeat` every 15 seconds. A client that hears nothing for 40 seconds treats the connection as lost and connects again.
- **Waking the server:** before connecting, the web app asks the server's `/health` address. Until it answers, the page shows that the server is waking up, and then continues by itself.
- **Errors:** an error text never repeats what a client sent, so it cannot give a setup away.

### 5.3 Chess engine

- **Which one:** Fairy-Stockfish, GPL-3.0, commit `4779441312a5ddfbee5e340ce46a6b95d23cd421`, with its classical evaluation; there is no neural network for this variant.
- **Relative castling:** `relative-castling.patch` adds the setting `relativeCastling`. The variant is defined as

    ```ini
    [deckchess:chess]
    chess960 = true
    relativeCastling = true
    ```

    `castling-rights-at-root.patch` corrects it for the case that both rooks start on the same side of the king and one of them has moved. Castling is written as "king captures own rook", as in Section 2.3. The engine only ever receives positions and moves that the rules engine has accepted.
- **One thread:** the usual WebAssembly builds need `SharedArrayBuffer`, and with it two HTTP headers that GitHub Pages does not send. `single-thread.patch` therefore lets the engine search in the thread that calls it. Every 40 ms it lets waiting messages through (Emscripten's Asyncify), so that a search can be stopped.
- **Building:** `packages/engine/build.sh` fetches exactly this commit and exactly one version of the Emscripten compiler, applies the patches and compiles. The compiled engine is in the repository, so that nobody needs the compiler to work on the site. A workflow on GitHub builds it again whenever something in `packages/engine` changes, and fails unless the result is the same byte for byte.
- **In the browser:** it runs in a web worker of its own and is only downloaded when something is to be analysed or the computer is to play for the first time (about 1 MB).
- **Licence:** the site names Fairy-Stockfish and its licence and links to the exact source, that is the patches and the build script.

## 6. Testing strategy

The rules engine is written first, and no UI work starts until its tests pass. The relative castling rule makes testing easier: with the king on e1 and the rooks on a1 and h1, it is identical to classical castling, so the known numbers of classical chess serve as direct checks.

1. **Perft tests:** count all legal move sequences up to depth k from a given position. From the standard start position and from well-known castling test positions (for example "Kiwipete"), the counts must match classical chess exactly. Any mismatch means a bug.
2. **Castling unit tests:** every row of the table and every condition in Section 2.2 is a test: no castling when the rook is one or two squares away; none when a square between is occupied; none when the king passes through an attacked square; only the nearer rook when two rooks stand on the same side.
3. **Differential random testing:** in random positions with the classical king and rook placement, the engine's legal move list is compared with chessops'; a single difference across thousands of positions counts as a bug.
4. **Secrecy test:** a server test checks that no message sent to a client before the game starts contains the opponent's setup. From the second game on, it also checks that the messages are the same whether the player keeps the previous setup, changes it or tries a forbidden one.
5. **Clock tests:** flag fall, increment, and clock behaviour on disconnect. The time to build a setup is as long as chosen, and the server refuses every other number.
6. **End-to-end test:** an automated test (Playwright) opens two browser contexts: create a room, join, submit setups, play a few moves, resign. Two longer ones play a full series of 4 games, in which a forbidden king file is refused and a player loses the connection and comes back, and free play with two rematches with the same setups. Further tests cover coming back after a lost connection or a reload, the creator opening the own invite link, a sleeping server and a restarted one.
7. **Series tests:** every rule of Section 3 has a test, including that exactly one king file is left in the last game of a series of 8.
8. **Sound tests:** every row of the table in Section 4.1, their order of precedence, the results from each player's side, and the silence after a reload or a reconnection. An end-to-end test checks which sounds the browser really starts.
9. **Browsing tests:** the four steps and the arrow keys, also at both ends of a game; the position, last move and sound of every step; the return to the latest position when a move arrives. An end-to-end test checks that nothing can be moved in an earlier position while clocks and buttons go on, and that the move list works on a phone.
10. **Deck tests:** creating, editing, renaming, deleting, default and codes, with decks saved by an older version of the site; saving played setups, once and only after they have been revealed.

11. **Engine tests:** the compiled engine itself is tested, not a separate build. In the classical setup, perft 5 must be 4,865,609. In thousands of positions from games with random setups, its legal moves must be the same as those of `packages/rules`, and after every move its position must be the same too; the positions must include many with castling moves in both directions and with both rooks on the same side of the king.
12. **Analysis tests:** scores and their texts, mistakes and blunders, the order of the work, stopping, going on, and an engine that cannot be loaded. An end-to-end test analyses a real game, also on a phone.
13. **Fair play test:** while an online game is running, no engine is started, none keeps running and no score is on the page, neither in the tab with the game nor in another tab of the same browser. The analysis board does not open.
14. **Analysis board tests:** setup codes, FEN, PGN and links, also unreadable ones; variations; switching the engine off.
15. **Computer opponent tests:** the function that chooses the setup never gets the player's new setup, and the choice is the same whatever the player builds; the king rule over whole series, the frequency of files and mirror images, the preference for the side of the player's king; the shortest and the longest time for a move, also with a slow engine; taking back, claiming, reloading in every phase and damaged storage. Level 2 beats level 1, and levels 3 to 6 beat the one two below, in a few games with the real engine, and level 1 loses against the simulated beginner; neighbouring levels and the two strongest ones, whose games take longer, are compared only in the measurement of Section 8.3. A match saved when there were five levels goes on with the same strength. An end-to-end test plays on a phone, reloads the page, finishes a game and checks that nothing gives a score away while it is running and that an online game closes the match.
16. **Tests of the look:** a unit test calculates the contrast of every text with its background from `theme.css`. End-to-end tests check that the home screen offers every option on a computer and on a phone, remembers the choices, leads back into rooms and matches, asks before it replaces a match, and switches "Friend" off without a server; and that all licences are on their page.
17. **Reveal tests:** the cards appear once, only for the setups that this screen has not seen, never before the reveal and never after a reload; the time to look stays the same; no cards with less motion.
18. **Tests of files and links:** the downloaded PGN is the same as the copied one, one file holds all games; an invited player gets from the invitation to the explanation and back; title, description, picture and icon are there.

Tests run automatically on every push (GitHub Actions). No new feature is added while a test is red.

## 7. Roadmap

Eight stages, each built on the previous one. A stage is not left until its exit criterion is met.

1. **Rules engine.** `packages/rules`: board, move generation, relative castling, mate/stalemate/draws, FEN and SAN.
    - Exit: tests 1–3 of Section 6 pass.
2. **Local board.** One browser, two people taking turns (Chessground + rules engine), starting from two random setups.
    - Exit: in a game played by hand, castling, en passant, promotion and mate all work.
3. **Setup screen.** Drag-from-pocket setup building, Random/Classical buttons, saved setups in the browser. Both players share one browser: White builds first, then Black; the first setup stays hidden until both are ready.
    - Exit: a built setup produces the correct starting FEN.
4. **Online room and clock.** Server, invite link, secret setups, simultaneous reveal, server-side clock, resign/draw, rematch. Built in two sessions: first the server with its tests, then the online screens and the first deployment.
    - Exit: secrecy and clock tests pass; a full game is played between two different devices.
5. **Free play and series.** Unlimited rematches and series of 4, 6 or 8 games with the king rule (Section 3), online and on one device.
    - Exit: the end-to-end tests pass for both formats.
6. **Polish and launch.** Phone layout, sounds, browsing through the moves, the page for decks, deployment. Then the look of VISUAL_DESIGN.md with the new home screen, and after it: reveal animation, a page that explains the game, a choice of the time to build, eight levels of the computer, PGN download, icon and link preview.
    - Exit: one evening of games with friends runs without problems.
7. **Engine and analysis.** Fairy-Stockfish in the browser, analysis of finished games, analysis board (Sections 4.3, 4.4 and 5.3).
    - Exit: tests 11–14 of Section 6 pass.
8. **Playing against the computer** (Section 8.3).
    - Exit: test 15 of Section 6 passes, each level is measured against the one below in at least 100 games, with a target of 65 to 90 % (Section 8.3 names the pairs that miss it), and on a phone every move of the computer comes within 2 seconds.

## 8. Future plans

Larger extensions beyond version 1. Order: playing against the computer first (Section 8.3, stage 8 of the roadmap), then the clock-bidding mode, and the real site if the player base grows.

### 8.1 Clock-bidding mode

The advantage of knowing a setup is balanced with **clock time** instead of money or points, similar to time bidding in Armageddon chess.

1. A player publicly posts a setup and the colour it will play: "I play this setup with Black; can you beat it with White?"
2. Challengers submit secret bids: how many minutes they accept to play with against this setup.
3. The lowest bid plays; the poster plays with the standard time.
4. Later: multi-game series. Setup information revealed in each game affects the next bid; the series is scored with a point unit.

No real money is ever involved; only in-app points and time. Details (bidding window, minimum time, ties) will be settled through play.

### 8.2 Real site

- Accounts, Glicko-2 ratings and a matchmaking queue per format.
- Server-side setup library and setup statistics: how often each setup is played and how well it scores with each colour. This makes the meta visible.
- Alternative route: add the variant to a fork of pychess-variants; accounts, ratings and tournaments come ready.

### 8.3 Playing against the computer

One person plays against the engine of Section 5.3, in the own browser and without the game server. It is set up on the home screen.

**The match**

- **Formats:** free play and series of 4, 6 or 8 games, with the rules of Section 3. The king rule holds for both sides. There are no clocks and no time limit for building.
- **Colours:** in a series they are drawn for the first game and then alternate. In free play the player chooses White, Black or Random before every game; the first time Random is preselected, afterwards the colour that the player did not have in the last game.
- **Rules:** `packages/rules` alone decides which moves are legal and when a game is over. A move of the engine is checked like one of the player.
- **Buttons during the game:** "Take back", "Claim draw", "Resign" and, in a series, "Leave the series". Browsing (Section 4.2) and sounds (Section 4.1, from the player's side) work as in an online game.
- **Take back** leads to the position before the player's own last move, so it removes the computer's answer as well. It also works while the computer is thinking. It can be pressed as often as there are own moves. A finished game stays finished.
- **Draws:** the player can claim one as in Section 2.4. There are no draw offers. The computer claims a draw when it may and does not think that it is better.
- **No help during the game:** as long as a game is running, the page shows no score, no evaluation bar and no best move, and the analysis of the earlier games pauses, which also leaves the whole device to the opponent. After the game everything of Section 4.3 is there.
- **Reloading:** the match is kept in localStorage after every move, and the page's address (`?computer`) leads back to it. It goes on where it was, also from the home screen, which offers "Go on". "New match" leads to the home screen whenever neither a game nor a series is running. A new match set up there while one is still running asks before it takes its place. If two tabs show the match, both follow it. Until December 2026 there were five levels. Matches and choices from that time are stored without the number of levels; they go on with the same strength as levels 1, 2, 4, 6 and 8.
- **Online games:** while an online game is running in this browser, the match is closed in every tab, for the reason given in Section 4.3. The page says why and leads back to the online game; afterwards the match opens again by itself.
- **If the engine cannot be loaded**, the page says so and offers to try again; the match is not lost.

**Eight levels**

The engine names several good moves with their scores. A level is defined by how much the engine may look at and by how carefully the computer then chooses:

- **Effort:** a limit in depth or nodes, so that a level is equally strong on slow and fast devices. Only level 8 may reach the time limit first.
- **Inaccuracy:** every score gets a random error before the best one is taken. The larger the errors, the more often a worse move is played.
- **Carelessness:** the chance of playing any legal move without looking at all.

The levels are calibrated by letting them play against each other from the setups they would choose, with `pnpm --filter web measure-levels`. Each level should score 65 to 90 % against the one below: clearly stronger, but not hopeless. Level 1 also has to lose against a simulated beginner, who sees only what can be taken or mated in one move. In the measurement level 8 gets 200,000 nodes per move, about what a slow phone manages in its time.

| Level | Moves compared | Effort | Inaccuracy (centipawns) | Carelessness | Score against the level below |
| --- | --- | --- | --- | --- | --- |
| 1 Beginner | all | depth 1 | 130 | 40 % | 20.5 % against the simulated beginner |
| 2 Easy | all | depth 2 | 60 | 6 % | 100 % |
| 3 Casual | 12 | 1,100 nodes | 50 | 2 % | 85 % |
| 4 Medium | 8 | 2,000 nodes | 40 | – | 85 % |
| 5 Advanced | 4 | 7,000 nodes | 32 | 1 % | 92 % |
| 6 Hard | 3 | 15,000 nodes | 15 | – | 91.5 % |
| 7 Very hard | 2 | 40,000 nodes | 10 | – | 74 % |
| 8 Expert | 1 | 1.5 seconds | – | – | 70.5 % |

These are the results of 100 games for every pair, measured in December 2026. Three pairs miss the target:

- **2 against 1:** both levels are older than the target and were kept as they were.
- **5 against 4 and 6 against 5:** a little too far apart. Level 6 scored 99 % against level 4 before there was a level between them, and one level cannot divide so large a distance into two parts below 90 %.

**Time for a move:** the computer never answers sooner than after 0.6 to 1.2 seconds (drawn anew for every move; 1.2 for the first move of a game, so that the reveal is over), and it always answers within 2 seconds: the search ends after 1.5 seconds, and after 1.8 seconds the page takes the best that has been found so far. The engine is loaded while the player is still building.

**How the computer chooses its setup**

- **It never sees the player's new setup.** It chooses before the player starts to build, and the function that chooses gets nothing but the level, the format and the finished games. Its choice is neither on the page nor in the storage before the reveal.
- **Levels 1 and 2** play any legal setup that the king rule allows; all of them are equally likely.
- **Levels 3 to 8** choose from the list below, half of the time mirrored, so that every king file occurs. First every king file that is still allowed is equally likely, then every setup with the king on that file. So the weak files (c, d, e and f) are neither avoided nor saved for the end, and the order in which the files are used cannot be foreseen.
- **Levels 5 to 8** also look at the finished games and guess on which side the player's king will stand next. In a series only the files count that the king rule leaves to the player; a, b, g and h count three times as much as the others, because players prefer them. In free play every earlier king file counts as well, because players like to repeat a setup. The more a setup aims at that side, the more likely it becomes, by up to a half; the more it aims at the other side, the less likely. Rooks and the queen aim at the side on which they stand, bishops along their long diagonal at the opposite one; pieces near the edge count more than those in the middle.

| King file | Setups |
| --- | --- |
| a (mirrored: h) | `KBBNNRRQ` `KBNNRQRB` `KBBRNQRN` `KNBRNRQB` `KNNRRQBB` `KBNRBNRQ` `KBNBRQNR` `KQNNRRBB` |
| b (mirrored: g) | `BKBRRQNN` `BKNQRNRB` `NKNRBRQB` `NKBRNQRB` `NKBRRQNB` `BKNRBNRQ` `NKNRQBRB` `NKQRRBBN` |
| c (mirrored: f) | `NBKNQRRB` `NBKNRRQB` `NBKNRQRB` `BNKNRRQB` `NNKRRQBB` `BNKNQRRB` `BNKNRQRB` `NRKNBRQB` |
| d (mirrored: e) | `BRBKNRQN` `BRBKNQRN` `BQBKNRRN` `BNBKRRQN` `BRBKRQNN` `BRBKQRNN` `BRBKRNQN` |

## 9. Open questions

These do not block version 1; each starts with the default answer and is revisited after play.

- [ ] How long should the setup phase be? (The creator of a room chooses 1, 2 or 5 minutes; 1 is preselected.)
- [ ] Should a disconnected player's clock keep running, and when may the opponent claim the win? (Default: the clock runs; after 60 s the opponent may claim the win.)
- [ ] Does White's first-move advantage grow with hidden setups? White/Black results from friendly games will be collected; if a clear gap appears, a balancing rule will be considered.
- [ ] Final name: "Deck Chess" is a working name.
