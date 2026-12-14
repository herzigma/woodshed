# Woodshed

**A beat machine that teaches.** Woodshed runs in your browser and walks you, one layer at a time, from "I can barely
play an instrument" to a layered jazz-rap beat you'd be happy to play for someone: drums with real swing, jazzy
chords, a walking upright bass, a horn hook, and the dusty, warm sound of an old record.

It was built to solve three problems with the tools that already exist:

1. **Full-power software is too complicated.** A DAW shows you everything at once and teaches you nothing.
2. **Toy software sounds bad.** Woodshed uses recorded jazz drums and upright bass, carefully designed synths, and a
   "record" chain (tape wobble, 12-bit grit, vinyl crackle, glue compression), all level-matched by measurement.
3. **Nothing has training wheels.** Woodshed has a guided course: every step tells you what to do and why. It can play
   you what the finished step sounds like, or do it for you. Then the training wheels come off.

It also has a second instrument: **Stylus mode**, a pocket stylus synth and beat machine for building loops by touch,
inspired by the 1960s Stylophone and its beat-making descendants.

> "Woodshedding" is jazz slang for practicing on your own until you've got it.

## What's inside

**Learn mode**: eight short lessons. Each one starts from music, not a blank page.

| # | Lesson | You learn |
|---|---|---|
| 1 | Take it apart | Mute and solo the layers of a finished beat |
| 2 | Boom & bap | Kick and snare: the backbone |
| 3 | The swing | Hi-hats, ghost notes, swing and the head-nod |
| 4 | Chords | Chords by number and color, the 1–4 vamp, 7ths and 9ths |
| 5 | Bass | Lock in with the kick, walk with the chords |
| 6 | Melody | Call and response in a "no wrong notes" scale |
| 7 | Dust it off | Make it sound like a record |
| 8 | Make it yours | Variation, dice and sharing |

Every step shows **Hear it** (an A/B preview of the step done), **Show me** (do it for me), and **Skip**. Sections unlock as
you go, so you never face the whole machine before you're ready.

**Practice mode**: drills that train your ear. Each drill plays you a target, and you rebuild it.

- **Hear it, rebuild it.** While the loop plays, flip between **Target** and **Mine**. Each instrument in the drill has
  its own **M**ute and **S**olo, and they apply to both, so you can solo the kick and flip back and forth.
- **Check** tells you which parts are right and how many hits are off, but never where. **Hint** starts vague and gets
  specific ("the kick plays 3 times in each bar", then "there's a kick on step 8"). **Fill in** does one part for you, and
  **Show answer** does the lot.
- **Stars** show how much help you used: ★★★ on your own, ★★ with hints, ★ with parts filled in.
- Every lesson ends with its drills. After the course come the **exercises**: rebuild whole beats from nothing.
- **Real records.** Some drills rebuild a famous drum break (the Amen break, Funky Drummer, Impeach the President, When
  the Levee Breaks and more) or a chord loop (Pete Rock, Nujabes, Souls of Mischief), with a link to hear the original.
  Only the pattern is used, played on Woodshed's own sounds. Transcriptions and sources are in
  [RESEARCH.md](RESEARCH.md#records-in-the-drills).
- Your own beat is set aside while you drill and comes back when you leave.

**Studio mode**: everything unlocked.

- **Drums**: 7 lanes (kick, snare, rim, hi-hat, open hat, ride, shaker), 16 steps per bar, 4 bars. Paint with three
  velocities (ghost, normal, accent). Edit all bars at once or one bar at a time. Recorded jazz kit or two synth kits.
- **Chords by number**: the seven chords of the key as colored pads (1 is home). One switch picks the color: simple,
  jazzy 7ths or lush 9ths. Voice leading is automatic, and a rhythm lane controls when the chords are played.
- **Bass** brushes are relative to the chord ("Root", "5th", "♭7", "approach the next chord"), so the line follows
  your chord changes.
- **Melody**: a piano roll locked to a scale (minor pentatonic by default, so there are no wrong notes), with the
  chord's root, 3rd and 5th glowing as safe landing notes. A "show all notes" escape hatch is one click away.
- **Key and mood**: pick a key and a mood ("Cool" = Dorian, "Dark" = minor, "Sunny" = major, "Soulful" =
  Mixolydian) instead of a mode name.
- **Vibe macros**: one knob each for Dust, Warmth, Wobble, Punch and Space, plus human feel, a lazy snare and a
  pushed or dragged hi-hat.
- **Dice** on every lane, constrained to sound musical (backbeat stays put, bass locks to the kick, melodies land on
  chord tones). **Unlimited undo**, autosave, and four original **starter beats** to study and remix.
- **Export**: record a WAV (1, 2 or 4 loops), copy a **share link** that holds the whole beat in the URL (no account
  needed), or save and open `.json` files.

**Stylus mode**: a pocket synth you play with a stylus, plus a beat machine, for building loops one layer at a time.

- **The keyboard**: 20 metal keys from A to E, numbered the way stylus-synth tabs are written (naturals 1–12, sharps
  x.5), so you can play the many tabs written for these instruments. Press and drag to slide across the keys. There is
  no glide; each key is its own pitch. Your computer keys play it too (Z X C for the bottom A, A#, B, then A W S E D F
  T G Y H U J K O L P ; like a piano). **Safe keys** glow when they fit the song and snap wrong notes to the nearest right
  one.
- **Four sounds**: *Vintage* (the thin, narrow-pulse buzz of the 1968 original), *Square* (the later 555-timer
  models), *Mellow* and *Whistle*. Each layer picks a range (Low for bass, Mid, High for leads) and can add vibrato that
  eases in, as on the original.
- **The beat machine**: eight synthesized drums (kick, snare, hats, clap, tom, cowbell, zap) as pads you tap live
  (number keys 1–8) and a 16-step grid you can paint, with per-sound mutes for dropping parts in and out.
- **Loop recording**: arm a layer (Bass, Riff or Lead), press **● Rec** (or <kbd>R</kbd>), and play along. Notes snap
  to quarters, 8ths or 16ths. Each pass overdubs, and one undo removes a whole take. Pads record into the beat the
  same way. Loops are 1, 2 or 4 bars.
- **Follow the lights**: learn a tune by touch. The keyboard lights the next key and shows the tab. Tunes include
  Twinkle Twinkle, Ode to Joy, Frère Jacques, In the Hall of the Mountain King, and an original.
- **An 11-step guide** that goes from touching the keys to a three-layer loop with echo, with the same **Hear it**,
  **Show me** and **Skip** as the lessons. Plus three starter pockets, four effect knobs (Echo, Space, Crunch, Warmth),
  WAV export, share links (`#p=…`) and `.pocket.json` files.

Shortcuts: <kbd>Space</kbd> play/stop, <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>
or <kbd>Ctrl</kbd>+<kbd>Y</kbd> redo.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or later.

```sh
npm install
npm run dev      # then open the URL it prints
```

```sh
npm test         # unit tests, including a simulation of the whole course
npm run lint
npm run build    # static site in dist/, deployable to any static host
```

If playback crackles on a slower machine, add `?audio=40` to the address to give the audio a bigger buffer (the
default is 20 ms).

The build is plain static files, so GitHub Pages, Netlify or any web server can host it. Tested in Chromium-based
browsers (Chrome, Edge). It should work in current Firefox and Safari, but they haven't been tested yet.

## How it sounds

- **Recorded** (all CC0, public domain): a jazz kit played with sticks, from *Virtuosity Drums* (Versilian Studios and
  Karoryfer Samples), using its "lofi" mic position; and a 1958 upright bass played pizzicato, from Dan Smolken's
  *Double Bass*. Woodshed ships 45 trimmed samples (2.3 MB) with velocity layers and round-robins.
- **Synthesized** in the browser: an FM electric piano (modeled on the classic DX7 "E.PIANO 1" ratios), an additive
  vibraphone (partials near 1:4:10), jazz organ, warm pad, muted trumpet and flute, plus two synth drum kits and two
  synth basses.
- **The record**: 12-bit-style grit, tape wow and flutter, warm saturation, a "crate" low-pass, kick ducking, a generated
  vinyl crackle, glue compression, a limiter and a soft safety clipper.
- **Stylus mode** is all synthesis: one always-running oscillator per layer (narrow pulse or square), a gentle gate,
  a small-speaker EQ, a 7 Hz vibrato, contact clicks, and drums built from sine sweeps, noise and six-square metallic
  hats.
- **Levels are measured, not guessed.** Each voice was rendered and metered so that recorded and synthesized sounds sit
  at matching loudness, and Stylus mode plays at the same loudness as the rest of the app. A typical beat plays at
  about −14 dB RMS with peaks around −4 dBFS, and nothing clips.

## How it teaches

The design comes from research into how people learn this skill and what makes music tools learnable. The full write-up,
with sources, is in [RESEARCH.md](RESEARCH.md). The short version:

- **Never a blank canvas.** Lesson 1 takes a finished beat apart. Every lesson goes *use → modify → create*.
- **Rhythm and feel first**, then chords, bass, melody, texture, and arrangement, in roughly the order the original
  records were made.
- **Numbers and colors, not theory words.** Chords are numbered by position in the key and keep their color
  everywhere. Moods replace mode names.
- **Safe by default, deep on demand.** Scale lock, triad glow and constrained dice keep it sounding good; ghost notes,
  9ths, chromatic approach notes and all twelve notes are one click away.
- **Throw away dimensions.** One "Dust" knob instead of five effect parameters.
- **Easy to explore, easy to back out.** Unlimited undo, A/B previews, autosave, share links.
- **Then make it stick.** The lessons show you how; the drills make you work it out by ear, with help that comes in
  small steps, so you only get as much of the answer as you need.

## Project layout

```
src/
  audio/     engine.ts (graph, sequencer, export), voices.ts (synths), samples.ts (recorded instruments),
             crush.ts (bit-depth grit), context.ts (audio buffer size)
  music/     theory.ts (scales, chords, voice leading), song.ts (the beat format), presets.ts, dice.ts
  lessons/   lessons.ts (the course), progress.ts
  practice/  drills.ts and records.ts (the drills), check.ts (compare, hint, fill in), session.ts (attempts, stars)
  pocket/    Stylus mode: model.ts (the pocket format), engine.ts (sequencer and graph), voices.ts (stylus synth and
             drums), guide.ts, riffs.ts, presets.ts, store.ts, ui/
  state/     store.ts (song with undo, UI and playback state)
  ui/        one component per section
public/samples/   the recorded instruments, their manifest and LICENSE
scripts/fetch-samples.mjs   rebuilds public/samples from the original CC0 libraries
```

## Rebuilding the samples

The processed samples are committed, so you don't need this unless you want to change them. The script downloads
the source files, then trims, equalizes, level-matches and converts them. It needs [ffmpeg](https://ffmpeg.org) on
your `PATH`.

```sh
npm run samples
```

## License

The code is [MIT](LICENSE). The recorded samples are CC0 (public domain); see
[public/samples/LICENSE.md](public/samples/LICENSE.md) for sources and credits. The starter beats are original
compositions written for Woodshed.

Stylus mode is inspired by the Dubreq Stylophone and the Stylophone Beat. Woodshed is not affiliated with or endorsed
by Dubreq. "Stylophone" is a registered trademark of its owner, and Woodshed's own interface and sounds are original.
