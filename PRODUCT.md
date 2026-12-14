# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Laptop and desktop only. Phones and tablets are out of scope for layout work; they should get a short "best on a
computer" notice instead (not built yet). Tested in Chromium-based browsers (Chrome, Edge); Firefox and Safari are
untested.

## Users

Adult self-learners: non-musicians or lapsed players (a little childhood piano, some ukulele) who love the dusty,
early-'90s jazz-rap sound and teach themselves at home, alone, on a laptop with headphones. Their job is to go from
"I can barely play an instrument" to a layered beat they'd be happy to play for someone, and then to build the ear to
do it without help.

## Product Purpose

Woodshed is a beat machine that teaches. It walks a beginner, one layer at a time, from a finished beat to their own:
drums with real swing, jazzy chords, a walking upright bass, a horn hook, and the sound of an old record. Success is a
learner who has built a full beat they're proud of and can rebuild a beat by ear, needing little or no help.

"Woodshedding" is jazz slang for going off alone to practice until you get it.

## Positioning

It exists because the existing tools fail this learner in three ways: full-power software (a DAW) is too complicated,
toy software sounds bad, and nothing has training wheels. Woodshed answers all three at once:

- **It sounds good from the first click.** Recorded jazz drums and upright bass, carefully designed synths, and a
  record chain (tape wobble, grit, crackle, glue compression), all level-matched by measurement.
- **It has training wheels that come off.** A guided course where every step can be heard finished (Hear it), done
  for you (Show me) or skipped, and sections unlock as you go.
- **It makes the learning stick.** Ear-training drills, some built from famous drum breaks and chord loops, where you
  rebuild a target with help that comes in small steps.

It is free, open source (MIT), needs no account, and shares a whole beat in a link.

## Operating Context

- Used alone at home, in sessions of one lesson or a few drills. The loop keeps playing while you edit.
- Needs headphones or decent speakers: the bass sits below what laptop speakers can play.
- Learners show their work by share link (no account), WAV export (1, 2 or 4 loops), or `.json` files.
- Progress and the current beat autosave in the browser. A learner's own beat is set aside during drills and comes
  back afterward.

## Capabilities and Constraints

**Four modes**
- **Learn**: eight short lessons (Take it apart, Boom & bap, The swing, Chords, Bass, Melody, Dust it off, Make it
  yours). Each goes use, then modify, then create.
- **Practice**: 49 drills, ending with 7 exercises that rebuild whole beats from nothing. Target/Mine A/B listening, Check (says what is wrong, never where), hints
  that get more specific, Fill in, Show answer. Stars record how much help was used.
- **Studio**: everything unlocked. Seven drum lanes, 16 steps by 4 bars, three velocities; chord pads; relative bass
  brushes; a scale-locked melody roll; Vibe macros; dice on every lane; unlimited undo; four starter beats.
- **Stylus**: a pocket stylus synth (20 keys, A to E) and an 8-sound beat machine, with loop recording in three
  layers, "Follow the lights" tunes, and an 11-step guide.

**Terminology to keep**
- Chords by number, 1 to 7 ("1 is home"), each with a fixed color carried everywhere.
- Moods instead of mode names: Cool (Dorian), Dark (minor), Sunny (major), Soulful (Mixolydian).
- Layers: Drums, Bass, Chords, Melody. Vibe macros: Dust, Warmth, Wobble, Punch, Space. "Roll" for dice.
- Guide actions: Hear it, Show me, Skip. Drill actions: Target, Mine, Check, Hint, Fill in, Show answer.
- Bass brushes relative to the chord: Root, 3rd, 5th, 7th, Oct, approach the next chord.
- Stylus: tab numbers (naturals 1 to 12, sharps x.5), Safe keys, layers Bass, Riff and Lead.

**Technical**
- React 19, Tone.js, Vite. A fully client-side static site with no server and no accounts.
- `?audio=40` gives slower machines a bigger audio buffer.

**Undecided or not built**
- Hosting and a public URL are not recorded in the repo.
- Firefox and Safari support.
- The phone and tablet notice.
- The "Not built yet" list in [RESEARCH.md](RESEARCH.md): a pre-chopped jazz loop on pads, arrangement, performance
  effects, per-step depth, snapshots, more recorded instruments, and loading your own audio.

## Brand Commitments

- **Name and line:** Woodshed, "a beat machine that teaches."
- **Voice:** plain, warm and specific; first person in the welcome note, signed "Josh." Teach with music, not theory
  words. Say what to do and why. No hype words.
- **Origin story:** Digable Planets' "Slowe's Comb" heard on a late drive home; a non-musician who wanted to make
  something that sounds like that. This story is the welcome note and should stay true.
- **Stylus mode** is inspired by the Dubreq Stylophone and the Stylophone Beat. "STYLOPHONE" is a registered trademark:
  call the mode "Stylus", use generic words for everything else, credit the original as an inspiration, state there is
  no affiliation, and do not copy its look.
- **Records in drills** use only the drum pattern or chord numbers, played on Woodshed's own sounds. No audio, melody or
  lyrics from any record. "Hear the original" links are YouTube searches, never a specific upload.

## Evidence on Hand

- Recorded samples (CC0) in `public/samples/`, with sources and credits in `public/samples/LICENSE.md`.
- [RESEARCH.md](RESEARCH.md): the genre recipe, the teaching research and its sources, the drill transcriptions with
  confidence levels, and the Stylus research.
- Four original starter beats (Night Drive, Brownstone Steps, Sunday Vibes, Basement Tape) and three starter pockets.
- One learner's feedback, the founder's own: finishing all eight lessons still didn't build the skill to do it unaided,
  which is why Practice mode exists.
- Absent, do not invent: testimonials, user counts, usage data, press, reviews, or claims of classroom use.

## Product Principles

1. **Never a blank canvas.** Start from music. Every lesson goes use, then modify, then create.
2. **Safe by default, deep on demand.** Scale lock, safe keys and musical dice keep it sounding good; ghost notes, 9ths,
   approach notes and all twelve notes are one click away.
3. **Numbers, colors and moods, not theory words.** One knob instead of five parameters.
4. **Easy to explore, easy to back out.** Unlimited undo, A/B previews, autosave and share links.
5. **Then make it stick.** Drills make you work it out by ear, with help in small steps, so you take only as much of
   the answer as you need.

## Accessibility & Inclusion

Best effort, no formal standard. Fix obvious problems such as text contrast. Keyboard and screen-reader access to the
step grids is optional.
