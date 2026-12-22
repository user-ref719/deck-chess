# Sound credits

The site plays only the copies in this folder; it never loads anything from the places named here. Section 4.1 of `DESIGN.md` says when each sound is played.

| File | Made by | Licence | Original | Copied from |
| --- | --- | --- | --- | --- |
| `move.wav` | JJTaynos | CC0 1.0 | ["Chess Pieces Move (Close)"](https://freesound.org/people/JJTaynos/sounds/733927/) on Freesound | [SikamikanikoBG/patzer](https://github.com/SikamikanikoBG/patzer), `web/src/assets/sounds/board-move.wav`, commit `c6699b2` |
| `capture.wav` | the PyChess project | GPL-3.0 | `capture2.ogg` of [PyChess](https://github.com/pychess/pychess); its credits do not name a person for this sound | [pychess/pychess](https://github.com/pychess/pychess), `sounds/capture2.ogg`, commit `83a9f54` |
| `win.wav` | Kenney (kenney.nl) | CC0 1.0 | [Music Jingles](https://www.kenney.nl/assets/music-jingles), pizzicato 02 | [brianhliou/mistboard](https://github.com/brianhliou/mistboard), `apps/web/public/sound/wood/win.ogg`, commit `5fd0a77` |
| `loss.wav` | Kenney (kenney.nl) | CC0 1.0 | [Music Jingles](https://www.kenney.nl/assets/music-jingles), pizzicato 01 | the same folder, `loss.ogg` |
| `draw.wav` | Kenney (kenney.nl) | CC0 1.0 | [Music Jingles](https://www.kenney.nl/assets/music-jingles), pizzicato 12 | the same folder, `draw.ogg` |
| `notify.wav` | Kenney (kenney.nl) | CC0 1.0 | [Interface Sounds](https://www.kenney.nl/assets/interface-sounds), bong_001 | [LarsArvid27/custom-chess](https://github.com/LarsArvid27/custom-chess), `public/sounds/ui-bong-0.mp3`, commit `e7b2ba3` |

Licence texts: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/); the GPL is in `LICENSE` at the top of this repository.

## Changes

Made on 2026-12-22 with ffmpeg. Every file was mixed down to mono, got fades against clicks (1 ms at the start) and was saved as 16-bit WAV at 44.1 kHz. All browsers, Safari on the iPhone included, can play WAV, and unlike MP3 and AAC it adds no silence at the start.

| File | Cut at the start | Kept until | Fade at the end | Volume |
| --- | --- | --- | --- | --- |
| `move.wav` | 3.3 ms | 200 ms | 30 ms | unchanged |
| `capture.wav` | 0.4 ms | 210 ms | 10 ms | +0.2 dB |
| `win.wav` | 9.5 ms | the end | 30 ms | −16.9 dB |
| `loss.wav` | 14.5 ms | the end | 30 ms | −16.8 dB |
| `draw.wav` | 18.5 ms | the end | 30 ms | −17.5 dB |
| `notify.wav` | nothing | the end | 15 ms | +0.9 dB |

The volumes follow the loudest moment of each sound, weighted like human hearing (K-weighting of ITU-R BS.1770, 125 ms). Move and capture are equally loud; the notification is 1.4 dB and the results are 2.9 dB below them, so that they do not drown the moves.
