# Research behind Woodshed

Woodshed began with one listening note: Digable Planets' "Slowe's Comb", the opening of *Blowout Comb* (1994), heard
on a late drive home. The question was how someone with a little piano and ukulele could learn to make something
that sounds like it. Three research passes answered three sub-questions:

1. **The sound.** What is actually on that record, and what are the programmable rules of early-'90s jazz rap?
2. **The learning.** How do novices learn beat-making, and what makes a music tool learnable without being a toy?
3. **The tech.** What open-source audio engine, samples and synthesis can deliver it in a browser under an
   open-source license?

This document summarizes the findings, says how Woodshed uses them, and lists what is still unbuilt. Items marked
**unverified** could not be confirmed from a primary source.

## 1. The target sound

**The track.** On streaming services it is "Slowes' Comb / The May 4th Movement Starring Doodlebug" (4:56), track 1 of
*Blowout Comb* (Pendulum/EMI, 1994). "Slowes' Comb" is the short brass intro: a fanfare over record crackle, then a
tom burst into the beat.

| | Finding |
|---|---|
| Tempo | About **91 BPM** (five AcousticBrainz analyses agree at 91.1–91.2) |
| Key | **F minor** by algorithm, moderate confidence. The recording may be tuned about 23 cents flat. **Unverified; check by ear.** |
| Production | Digable Planets, with Dave Darlington co-producing, engineering and mixing. Ishmael "Butterfly" Butler programmed the drums. |
| Samples | Wikipedia lists Motherlode's "Soft Shell" and Wes Montgomery's "Prelude to a Kiss". **Not checked against WhoSampled.** |
| Live players | Confirmed for the album: Butler said every song mixes live instruments and samples. Credits include five bassists, trumpet, trombone, tenor and alto sax, flute, vibes, guitar, keys and cello. **Which play on track 1 is unverified.** |
| Mood | Smooth, nocturnal and smoky, with crisp drums and the vocals sitting back in the mix |

**Touchstone tracks** used to cross-check the genre rules: "Rebirth of Slick (Cool Like Dat)" (about 98 BPM),
A Tribe Called Quest's "Electric Relaxation" (98 BPM, a 3-bar loop) and Pete Rock & CL Smooth's "They Reminisce Over
You" (101 BPM, a C Dorian descent: Cm – B♭ – B♭/A – Gm).

### The genre recipe

- **Tempo**: 85–102 BPM; the touchstones sit at 91–101.
- **Swing** (Roger Linn's MPC scale): swing delays the second 16th inside every 8th note. 50% is straight, 54% loosens
  without sounding swung, about 58–62% is the boom-bap head-nod, 66% is a full triplet. The delay is
  (swing − 0.5) × 2 × one 16th note.
- **Drums**: beats fall on steps 1, 5, 9 and 13. Snare on 2 and 4 (steps 5 and 13). Ghost snares sit next to the
  backbeat, never on it. Every second hi-hat is softer. A snare nudged a few milliseconds late feels lazy and
  relaxed.
- **Bass**: upright, sampled or played. Root with the kick on step 1, land again on later kicks, use the 5th and ♭7
  between kicks, and put a chromatic approach note on step 16, a half step from the next chord's root. A bassline can
  be the hook.
- **Harmony**: minor 7th and 9th chords. The classic move is a two-chord Dorian vamp, i9 to IV9 (in F: Fm9 to B♭9 or
  B♭13). Others: minor i–iv, a descending line in the style of "T.R.O.Y.", and a minor ii–V.
- **Melody**: minor pentatonic (F A♭ B♭ C E♭ in F). A horn motif of 3–6 notes over 2 bars, starting off the beat and
  resting on a chord tone. Call and response: horns in bars 1–2, an answer in bars 3–4, space for the MC.
- **Texture**: SP-1200-style grit (12-bit, 26 kHz), low-passed samples, drum-bus compression, the music ducking under
  the kick, a little snare reverb, vinyl crackle.

**How Woodshed uses it.** The first starter beat, *Night Drive*, is an original beat built on these rules: F Dorian,
91 BPM, 60% swing, a i9–IV9 vamp, a walking upright bass and a muted-trumpet call and response. The starter beats swing at
57–62%, and the swing lesson moves your own beat there from straight. The bass brushes include the step-16 chromatic approach. The melody defaults to minor pentatonic. The
"Dust" and "Punch" macros cover the texture list. Lessons 2–7 teach each rule in that order.

## 2. How people learn this, and how the interface should work

### Pedagogy

- **Order: rhythm and feel first, then harmony as numbers.** This adapts Ableton's Learning Music chapter order (beats,
  notes and scales, chords, basslines, melodies, structure) to how *Blowout Comb* was made: drums programmed first,
  live players recorded, everything arranged together. No controlled study proves drums-first is best; it is
  convention plus judgment.
- **Never open on a blank canvas.** NYU MusEDLab's Groove Pizza starts beginners from a fragment of a classic beat.
  Ableton's first lesson mixes pre-made patterns.
- **Use → Modify → Create** inside every lesson (Lee et al., 2011, later evaluated with young Scratch learners): hear
  it, tweak it, then make your own.
- **Feel is its own skill.** Swing, velocity and ghost notes come second, not last, because they are what make a beat
  boom-bap. Beat Kitchen's "funklet recreation" drill (loop your version against a reference until it grooves) is the
  model.
- **Listen, then copy music you chose.** Lucy Green's research found that popular musicians learn by copying
  recordings they identify with.
- **Make ideas salient, not forced** (Resnick, Papert). Feel swing on a slider before you name it. Teach scale degrees
  with colors that never change (Hookpad's red is always 1).
- **End units in a sandbox**, with "wide walls": if every learner's beat sounds alike, the tool failed.
- **Constant audible feedback**: the loop keeps playing while you edit.

### Interface

- **Scale-lock melodic lanes by default**, with an escape hatch one tap away (Push "In Key", Launchpad Scale mode,
  Chrome Music Lab's Song Maker).
- **Numbers and fixed colors instead of note names**, as Hookpad does; a ukulele player can carry the patterns to any
  key.
- **Chord pads** for the seven diatonic chords, with extensions behind one control.
- **16 steps per bar, three velocities on the surface**, depth (parameter locks, conditional trigs) behind a gesture.
  Elektron-style ratio conditions sound more musical than raw per-step probability.
- **Macros that throw away dimensions.** Resnick replaced a three-number color input with a single number and got more
  exploration. Hence one-knob Dust, Warmth and Swing.
- **Constrained randomize** per lane that respects scale, range and density (Ableton Live 12's generators), paired with
  undo.
- **Unlimited undo and easy backtracking** (the NSF creativity-support principles, Resnick, Shneiderman et al., 2005).
- **Share by URL with no account** (Song Maker).

**Anti-patterns to avoid**: a blank canvas on launch; several overlapping ways to do one thing; mode names like
"Lydian" (novice testers of aQWERTYon found them meaningless); unlabeled power features; making everything adjustable
instead of tuning the defaults; templates that only produce one beat; hiding the basics, or slowing experts down
with skeuomorphism.

### How Woodshed uses it

| Principle | In Woodshed |
|---|---|
| No blank canvas | Lesson 1 dissects a finished beat; lessons start from a prepared state |
| Use → Modify → Create | Each lesson: listen (Hear it), change one thing, then build your own; Studio is the sandbox |
| Feel second | Lesson 3 is swing, ghost notes and hats; human feel, lazy snare and hat push are macros |
| Numbers and colors | Chord pads 1–7 with fixed degree colors; the colors carry into the melody roll |
| Mood words | Cool / Dark / Sunny / Soulful instead of Dorian / Aeolian / Ionian / Mixolydian |
| Scale lock + escape hatch | Pentatonic or mode scale by default; "show all notes" in one click; triad glow marks safe landing notes |
| Throw away dimensions | Five one-knob macros (Dust, Warmth, Wobble, Punch, Space) |
| Constrained dice + undo | Dice on every lane, unlimited undo/redo, autosave |
| Training wheels | Hear it (A/B), Show me (do it for me) and Skip on every step; sections unlock as you go |
| Share without accounts | The whole beat is encoded in the share link |
| Recreate a reference by ear | Practice mode: rebuild a hidden target, with A/B listening and hints that get more specific |

### Practice drills

The course shows you how; it doesn't make you *do* it unaided, and that is where it falls short. A learner who
finished all eight lessons said they still didn't know what they were doing. Practice mode is the fix, and it is
built on two ideas from above: Beat Kitchen's funklet drill (loop your version against a reference until they match)
and Lucy Green's finding that musicians learn by copying recordings.

- **One goal, one target.** Each drill sets up a beat with one thing missing or wrong and plays the target, built
  with Woodshed's own sounds. You can flip between **Target** and **Mine**, with a mute and solo per
  instrument that apply to both, so one part can be compared on its own.
- **Feedback says what, not where.** Check reports each part as right or not, with counts ("2 of 3 right in each bar
  · 1 missing"), so you still have to find it by ear.
- **Help in small steps.** Hints go from the drill's own written hints, to a count or direction, to one exact position.
  Then **Fill in** does one part, and **Show answer** does the lot. Stars record how much help you used, so it pays to
  take as little as you need.
- **Drills follow the course.** Each lesson's drills use only the sections that lesson unlocked, and the drill
  highlights the control it is about. After the course, the exercises have you rebuild whole beats from nothing.
- **Records, without the recordings.** Some drills copy a famous drum break or chord progression from a record. They
  copy only the pattern or the chord numbers, played on Woodshed's own sounds; no audio, melody or lyric from a record
  is used. The link to hear the original is a YouTube search, so it never points at a particular upload.

### Records in the drills

Each drum pattern below is a transcription of the break, read from raw data or notation (not from a summary). Steps are
1–16, as drummers count them. Where sources disagree about a hit, Woodshed leaves it out. Tempos marked "about" are
whole-track estimates; where none could be verified, the drill picks one and says so.

| Record | Drill | What Woodshed uses | Confidence |
|---|---|---|---|
| The Honey Drippers, "Impeach the President" (1973) | Boom & bap | Kick 1 8 9 15, snare 5 13, hat 1 3 5 7 8 9 13 15, open hat 11; about 96 BPM | Medium (one transcription, consistent with two descriptions) |
| Led Zeppelin, "When the Levee Breaks" (1971) | Boom & bap | Kick 1 8 11 12, snare 5 13, hat on 8ths; about 72 BPM. A disputed kick on step 2 (likely echo) is left out | High |
| Billy Squier, "The Big Beat" (1980) | Boom & bap | Kick 1 4 7 9, snare 5 13, no hats; about 102 BPM | Medium-high |
| Skull Snaps, "It's a New Day" (1973) | Boom & bap | Kick 1 3 11 12 16, snare 5 13, hat on 8ths | Medium |
| James Brown, "Funky Drummer" (1970) | The swing; Exercises | Kick 1 3 11 14, snare 5 13 with ghosts 8 10 12, hat on every 16th, open on 14; about 98 BPM. Disputed open hats, ghost on 16 and extra kick left out | High (core) |
| The Soul Searchers, "Ashley's Roachclip" (1974) | The swing | Kick 1 3 7 10 11, snare 5 13, hat 1 3 5 7 9 13 15, open hat 11, tambourine (shaker) on 16ths | Medium |
| The Winstons, "Amen, Brother" (1969) | Make it yours | All four bars, including the bar 3 and 4 variations; played at 100 BPM (the record is about 136) | High (two transcriptions match note for note) |
| Melvin Bliss, "Synthetic Substitution" (1973) | Exercises | Kick 1 3 8 10 11 12 16, snare 5 13, hat on 8ths; disputed open hat left out | Medium |
| Bob James, "Take Me to the Mardi Gras" (1975) | Exercises | Both bars of the intro, without the bells | Medium |
| Pete Rock & CL Smooth, "They Reminisce Over You" (1992) | Chords | C Dorian: 1–7 \| 7–5 (Cm, B♭, B♭maj7/A, Gm), changes moved from the "and" of 2 to beat 3 | Medium (one analysis) |
| Nujabes, "Aruarian Dance" (2004) | Chords | F♯ major: 2 \| 5 (G♯m9, C♯13), the opening vamp | Medium |
| Nujabes feat. Shing02, "Luv (Sic.) Part 3" (2005) | Chords | A♭ major: 6 \| 2 \| 5 \| 1, without the sus chords and the last passing chord | Medium |
| Souls of Mischief, "93 'til Infinity" (1993) | Chords | E major: 6 \| 2 \| 5 \| 2 (the record's chords are suspended) | Medium |

Also researched, not used: Incredible Bongo Band "Apache" (most of the groove is bongos, which Woodshed has no lane
for); chord analyses for "Electric Relaxation", "Bonita Applebum" and "Word Play" (borrowed and chromatic chords that
the seven chord pads can't play), "The Questions" and "Feather" (a chord per beat), and "Stakes Is High" (irregular
chord lengths). No transcription could be found for "Think (About It)", "Hihache", "Nautilus" or "Let a Woman Be a
Woman", and no published chords for "Rebirth of Slick", "Passin' Me By", "Mass Appeal" or "Check the Rhime". No source
measures the swing percentage on any classic hip-hop record, so drills that set swing say it's an approximation.

### Not built yet

These came out of the research and are good next steps:

- **A pre-chopped jazz loop to play from pads**: the payoff of sampling before you have chopping skills. It needs
  CC0 or original source material, since real jazz records can't be shipped.
- **Arrangement**: intro, verse and hook sections, drop-outs and fills, and the "kick drop" intro.
- **Momentary performance effects plus "commit"** (as on the Teenage Engineering EP-133 K.O. II).
- **Per-step depth**: parameter locks and Elektron-style trig conditions (1 of 2, 1 of 4, fill).
- **Snapshots** of variations, beyond undo.
- **More recorded instruments**: VCSL vibraphone and the VSCO-2-CE harmon-mute trumpet (both CC0) would replace the
  synth versions.
- **Chopping your own sample**, and user-loaded audio.

## 3. Engine, samples and synthesis

### Engine

**Tone.js 15.1.22 (MIT)**, pinned. It provides the transport, scheduling and effects; Woodshed writes its own sequencer
step, swing (per step, so the swing can be MPC-style), velocity-layered sample voices and level calibration.

Lessons learned while building on it:

- Start audio with `Tone.start()` inside a click or key handler.
- Schedule sounds with the callback's `time` argument, and update the UI through `getDraw().schedule`.
- Tone's Sampler has no velocity layers or round-robins, so Woodshed has its own sample voice.
- `BitCrusher` reduces bit depth in an AudioWorklet: JavaScript on the audio thread for every sample, the likely
  cause of crackle reported on a Windows-on-ARM laptop. Woodshed does the same rounding with a native WaveShaper curve (`src/audio/crush.ts`),
  within -69 dB of Tone's output at the harshest setting and -84 dB at the starter beats'. It also maps "Dust" to bit
  depth rather than a wet/dry blend, since Tone's equal-power crossfade adds about 3 dB at 50% wet.
- Tone asks for the smallest audio buffer ("interactive"), 10 ms on Windows, where "balanced" gets the same. Woodshed
  asks for 20 ms in seconds instead (`src/audio/context.ts`); `?audio=40` in the address asks for 40 ms.
- `Context.addAudioWorkletModule` only ever loads the first module it is given, so Woodshed's WAV recorder registers
  its worklet directly through `audioWorklet.addModule`.
- Tone's Draw drops UI callbacks more than 250 ms late; Woodshed raises that to 1 s so the playhead and activity lights
  survive slow frames.

Rejected alternatives: raw Web Audio (rebuilds too much), Strudel/superdough (AGPL, incompatible with an MIT app),
Elementary Audio (no transport), WAM2 (a plugin-hosting standard, overkill here).

### Samples and licenses

| Source | License | Used for |
|---|---|---|
| **Virtuosity Drums** (Versilian Studios and Karoryfer Samples) | CC0 | The jazz kit, "lofi" mic position: kick, snare, cross-stick, closed and half-open hat, ride |
| **D. Smolken Double Bass** | CC0 | Pizzicato upright bass, two velocity layers across the range |
| VCSL (Versilian Community Sample Library) | CC0 | Candidate: vibraphone, percussion |
| VSCO-2-CE | CC0 (the readme asks for credit) | Candidate: harmon-mute trumpet, contrabass |
| Gogodze Phu Vol II, Karoryfer Sneakybass | CC0 | Candidates: dusty 1973-style kit, quiet bass |
| Salamander Grand, Greg Sullivan E-Pianos | CC-BY | Usable with attribution; not used |
| jRhodes | CC-BY-NC | **Avoided** (non-commercial) |
| Hydrogen kits | GPL | **Avoided** |
| tidal-drum-machines, Dirt-Samples, Tone's hosted drum samples | No license | **Avoided** |
| 99Sounds | No redistribution | **Avoided** |

No permissively licensed Rhodes samples were found, so the electric piano is synthesized.

### Synthesis recipes used

- **Electric piano (FM)**: modeled on the DX7 "E.PIANO 1" decode (a third-party decode, not checked against the ROM).
  A 1:1 body pair plus a 14:1 "tine" pair whose brightness falls fast and scales with velocity; a little
  tremolo and chorus.
- **Vibraphone (additive)**: partials near 1 : 4 : 10 with faster decay on the upper partials (about 3.2 s, 0.6 s and
  0.15 s in Woodshed), a mallet click and motor tremolo.
- **Upright bass (synth fallback)**: a saw and a sine through a sweeping low-pass, starting slightly sharp and
  settling within 40 ms, like a stretched string. The recorded bass is the default.
- **Drums**: recorded by default. A quiet sine "boom" under the recorded kick adds boom-bap weight, as the research
  suggested.
- **Record chain**: bit reduction, Tone.Vibrato for wow (about 0.5–1 Hz) and flutter (6–10 Hz), `tanh` saturation
  normalized to unity gain, low-pass and high-pass filters, glue compression (about 2:1, 25 ms attack), a limiter, and
  a generated vinyl bed. Kick ducking is scheduled as a gain dip on the music bus at each kick, because Web Audio's
  compressor has no sidechain input.

### Gain staging

Every voice was rendered offline and metered, then trimmed so that recorded and synthesized instruments match in
loudness (RMS), not just in peaks. Recorded drums are mostly transient, so matching their peaks to the synths would
make them sound weak. The master chain adds no gain at small signal levels. The result: a typical beat plays at about
−14 dB RMS with peaks around −4 dBFS and no clipping, and WAV exports match what you hear.

One finding worth passing on: Tone.js's `EQ3` is not flat with every band at 0 dB. It sums its crossover filters out of
phase, which cuts a notch of about −19 dB at each crossover (measured −9 dB at 180 Hz, −19 dB at 200 Hz, −13 dB at
230 Hz with a 200 Hz crossover). Woodshed's warmth tilt now uses two shelving filters instead, which measure flat.

## 4. Stylus mode

### The instruments

- **The Stylophone (Dubreq, 1968)** is a pocket synth played by touching a metal stylus to a printed-circuit keyboard.
  The original is a relaxation oscillator: each key switches in a different resistor, so the stylus selects a pitch
  and there is no glide between keys. Its standard keyboard has 20 keys, 12 naturals and 8 sharps, from A2 to E4
  (110–330 Hz); bass and treble models shift that an octave down or up, and later models offer three octave
  positions. The original's wave is a narrow pulse; later reissues use a 555 timer, which gives a square.
- **Its sound**: a buzzy, nasal tone through a tiny speaker (the line output on the original is low-passed around
  150 Hz), a soft attack and release from the gate circuit, a crackle of contact noise, and a vibrato near 7 Hz,
  triangle-shaped, which takes about half a second to come in after you switch it on.
- **How people play it**: slide the stylus for a run of notes or pick out separate notes, add vibrato on held notes,
  and read tabs that number the naturals 1–12 from the bottom A, with sharps as "x.5". Famous uses include *Space
  Oddity*, Kraftwerk's *Pocket Calculator* and Orbital's *Style*. Keys that fit the A-to-E range are A minor, C major and
  E minor.
- **The Stylophone Beat (2023)** is a pocket beat machine: a ring of 12 touch pads, four kits (rock, techno, hip-hop,
  beatbox), a bass mode, real-time recording with overdub, per-sound mutes, quantise, a click and a tempo lock. Sources
  disagree on loop length (1 or 2 bars) and pattern storage.

### What Stylus mode takes from them

- One oscillator per layer that is always running, a pitch jump with no glide, and a gate with a soft attack (12 ms)
  and release (about 8 ms).
- The 20-key A-to-E keyboard with tab numbers, and three ranges per layer.
- *Vintage* (a ~10% pulse) and *Square* waves, a small-speaker EQ that tracks low notes so a bass line keeps its
  fundamental, and a 7 Hz triangle vibrato that eases in.
- From the beat machine: live pads, real-time loop recording with overdub, quantise, a click, and mutes per sound.

### What it adds for learners

- **Safe keys** that snap to the song's scale, and a scale picker that explains each choice.
- **Follow the lights**: copying tunes by touch, the way most players start.
- **Layers** (bass, riff, lead) with one-undo takes, so recording is safe to try.
- **A guide** that goes *use → modify → create*: hear a finished pocket, play, copy a tune, then build a beat and three
  layers and send them to space with echo.

### Names and trademarks

"STYLOPHONE" is a live US trademark (registrations 4891907 and 5519123, synthesizers and sequencers). Woodshed calls
its mode "Stylus", uses generic words for everything else, credits the original as an inspiration, and does not copy
its look.

### Prior art

- *GabesOldStylophone*: CC0 recordings of an original Stylophone, useful as a tuning reference.
- *CorvusYe/stylophone* (MIT) and other browser stylophones.
- *simoninns/stylophone-1968*: a circuit-level recreation (GPL-3, not used).

## Sources

**The sound**

- Blowout Comb, Wikipedia: https://en.wikipedia.org/wiki/Blowout_Comb
- MusicBrainz recording search: https://musicbrainz.org/search?query=%22May+4th+Movement%22+Digable&type=recording
- AcousticBrainz analysis: https://acousticbrainz.org/fab4e2e3-ec5d-4925-9906-c9418275ba4c
- Time Is Illmatic on *Blowout Comb*: https://timeisillmatic.me/2019/10/08/digable-planets-blowout-comb-october-18-1994
- Vinyl Writers: https://vinylwriters.com/the-radical-blackness-of-digable-planets/
- The Fader on the reissue: https://www.thefader.com/2026/10/02/digable-planets-reissue-blowout-comb-vinyl
- Spin: https://www.spinmagazine.com/2025/11/that-was-too-many-blunts-ago/
- Rebirth of Slick, Wikipedia: https://en.wikipedia.org/wiki/Rebirth_of_Slick_(Cool_Like_Dat)
- uDiscover Music on *Reachin'*: https://www.udiscovermusic.com/stories/digable-planets-reachin-a-new-refutation-of-time-and-space-feature/
- Electric Relaxation, Wikipedia: https://en.wikipedia.org/wiki/Electric_Relaxation
- Hooktheory, Electric Relaxation: https://hooktheory.com/theorytab/view/a-tribe-called-quest/electric-relaxation
- Short jazzy loops: https://ragajunglism.org/guitar/short-jazzy-loops/
- They Reminisce Over You, Wikipedia: https://en.wikipedia.org/wiki/They_Reminisce_Over_You_(T.R.O.Y.)
- Hooktheory, T.R.O.Y.: https://hooktheory.com/theorytab/view/pete-rock-and-cl-smooth/they-reminisce-over-you
- Ethan Hein on T.R.O.Y.: https://ethanhein.substack.com/p/they-reminisce-over-you
- Roger Linn on swing (Attack): https://www.attackmagazine.com/features/interview/roger-linn-swing-groove-magic-mpc-timing/
- 90s boom-bap dissected (Attack): https://www.attackmagazine.com/technique/beat-dissected/90s-boom-bap-hip-hop/
- Old-school hip-hop beat (MusicRadar): https://www.musicradar.com/how-to/how-to-program-an-old-school-hip-hop-beat-in-your-daw
- What is boom bap (Native Instruments): https://www.native-instruments.com/blogs/blog/what-is-boom-bap
- SP-1200 (Rossum Electro-Music): https://www.rossum-electro.com/pages/education-sp-1200

**The learning**

- Ableton Learning Music: https://learningmusic.ableton.com/
- Resnick & Silverman, *Some Reflections on Designing Construction Kits for Kids* (2005): https://web.media.mit.edu/~mres/papers/IDC-2005.pdf
- Groove Pizza challenges (NYU MusEDLab): https://wp.nyu.edu/musedlab/tag/funk
- Groove Pizza: https://ethanhein.com/wp/groove-pizza
- Designing a more welcoming aQWERTYon: https://www.ethanhein.com/wp/2017/designing-a-more-welcoming-aqwertyon-experience/
- Hookpad user guide: https://www.hooktheory.com/hookpad-3-user-guide
- Hooktheory, music theory for beginners: https://www.hooktheory.com/blog/music-theory-beginners/
- Hooktheory, jazz chord progressions: https://www.hooktheory.com/blog/jazz-chord-progressions/
- Funklet recreation (Beat Kitchen): https://beatkitchen.io/guides/beat-building-jams/17-funklet-recreation/
- Swing in DAWs and drum machines (Attack): https://www.attackmagazine.com/technique/passing-notes/daw-drum-machine-swing/
- Use-Modify-Create progression: https://par.nsf.gov/biblio/10200190-extending-evaluating-use-modify-create-progression-engaging-youth-computational-thinking
- Design principles for tools to support creative thinking: https://kilthub.cmu.edu/articles/journal_contribution/Design_Principles_for_Tools_to_Support_Creative_Thinking/6621917/1
- Adapting popular musicians' practices in the classroom (UCL): https://www.ucl.ac.uk/ioe/research-projects/2022/jan/adapting-popular-musicians-practices-classroom
- OP-Z step components: https://teenage.engineering/guides/op-z/step-components
- EP-133 K.O. II review (Sound On Sound): https://www.soundonsound.com/reviews/teenage-engineering-ep-133-ko-ii
- Ableton Live 12 MIDI generators (Sound On Sound): https://www.soundonsound.com/techniques/ableton-live-12-midi-generators
- Scaler 2 review (Attack): https://www.attackmagazine.com/reviews/gear-software/plugin-boutique-scaler-2-your-new-composition-assistant/
- Trig conditions vs probability (Elektronauts): https://www.elektronauts.com/t/trig-condition-vs-probability/133488
- Launchpad X Note mode: https://userguides.novationmusic.com/hc/en-gb/articles/23731440690706-Using-Launchpad-X-s-Note-mode
- Chrome Music Lab Song Maker: https://blog.google/outreach-initiatives/education/simple-music-making-everyone/

**Records in the drills**

- Ethan Hein's breakbeat transcriptions (Google Sheet): https://docs.google.com/spreadsheets/d/0Avivo20O97AMdEU1ZlZELUFmaVdaX2hSQlBtNldrSEE (introduced at https://ethanhein.substack.com/p/my-collection-of-transcribed-rhythm-patterns)
- Amen break: https://www.elephantdrums.co.uk/blog/guides-and-resources/amen-break-drum-groove/ and https://en.wikipedia.org/wiki/Amen_break
- Funky Drummer: https://articles.roland.com/behind-the-beat-funky-drummer-by-james-brown/, https://www.drumeo.com/beat/10-funk-beats-every-drummer-should-learn/ and https://en.wikipedia.org/wiki/Funky_Drummer
- When the Levee Breaks: https://articles.roland.com/behind-the-beat-when-the-levee-breaks-by-led-zeppelin/
- Best drum breaks of all time (MusicRadar): https://www.musicradar.com/news/best-drum-breaks-of-all-time
- Impeach the President samples (Stereogum): https://www.stereogum.com/2012848/impeach-the-president-samples/franchises/columns/breaks-with-tradition/ and https://en.wikipedia.org/wiki/Impeach_the_President
- Wikipedia: https://en.wikipedia.org/wiki/Synthetic_Substitution, https://en.wikipedia.org/wiki/Skull_Snaps, https://en.wikipedia.org/wiki/The_Big_Beat_(song), https://en.wikipedia.org/wiki/Ashley%27s_Roachclip, https://en.wikipedia.org/wiki/Two_(Bob_James_album)
- Take Me to the Mardi Gras samples (Glide): https://glidemagazine.com/325832/golden-age-thursday-samples-bob-jamess-take-me-to-the-mardi-gras-1975-gets-filtered-through-the-colorful-lenses-of-run-dmc-1986-n-w-a-1988-aap-rocky-2015/
- Hooktheory TheoryTab, read from its chord data: https://www.hooktheory.com/theorytab/view/nujabes/aruarian-dance, https://www.hooktheory.com/theorytab/view/nujabes/luv-sic-pt-3, https://www.hooktheory.com/theorytab/view/souls-of-mischief/93-til-infinity (T.R.O.Y. is listed above)
- Teaching swing with fractions (Ethan Hein): https://ethanhein.substack.com/p/i-made-a-new-track-for-teaching-swing

**The tech**

- Tone.js: https://github.com/Tonejs/Tone.js (issues #950 and #774 on swing and scheduling)
- Virtuosity Drums: https://github.com/sfzinstruments/virtuosity_drums
- D. Smolken Double Bass: https://github.com/sfzinstruments/dsmolken.double-bass
- VCSL: https://github.com/sgossner/VCSL
- VSCO-2-CE: https://github.com/sgossner/VSCO-2-CE
- sfzinstruments catalog: https://sfzinstruments.github.io/drums and https://sfzinstruments.github.io/pianos
- Karoryfer Gogodze Phu Vol II: https://github.com/sfzinstruments/karoryfer.gogodze-phu-vol-ii
- Greg Sullivan E-Pianos: https://github.com/sfzinstruments/GregSullivan.E-Pianos
- Tone.js hosted audio (licensing notes): https://github.com/Tonejs/audio
- tidal-drum-machines license issue: https://github.com/geikha/tidal-drum-machines/issues/2
- Dirt-Samples license issue: https://github.com/tidalcycles/Dirt-Samples/issues/19
- 99Sounds license: https://99sounds.org/license/
- Freesound licensing FAQ: https://freesound.org/help/faq/
- DX7 patch decode: https://cdn.jsdelivr.net/npm/dx7-patches@1.0.1/readme.md
- FM synthesis in DecentSampler: https://decentsampler-developers-guide.readthedocs.io/en/1.23.1/topic-how-to-use-fm-synthesis.html
- WaveShaper (MDN): https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/createWaveShaper
- Strudel (license): https://github.com/tidalcycles/strudel

**Stylus mode**

- Stylophone, Wikipedia: https://en.wikipedia.org/wiki/Stylophone
- Stylophone in the V&A collection: https://collections.vam.ac.uk/item/O1781875/stylophone-dubreq-limited/
- Stylophone user guide (Dubreq): https://stylophone.com/wp-content/uploads/2024/04/Stylophone-User-Guide.pdf
- Stylophone Beat (Dubreq): https://stylophone.com/product/stylophone-beat
- Stylophone Beat (MusicRadar): https://musicradar.com/news/dubreq-stylophone-beat
- Stylophone Beat (RouteNote): https://routenote.com/blog/stylophone-beat-a-compact-beatmaker-designed-for-fun/
- Stylophone Beat reviews (Thomann): https://www.thomann.co.uk/duebreq_stylophone_beat_reviews.htm
- Stylophone Beat sync mod (iFixit): https://www.ifixit.com/Guide/Stylophone+Beat+analog+sync+out+MOD/196901
- Stylophone Beatbox review (TechCrunch): https://techcrunch.com/2009/10/21/review-stylophone-beatbox
- Stylophone On The Fly (Synth Anatomy): https://synthanatomy.com/2026/11/stylophone-on-the-fly-a-performance-no-menu-diving-sequencer.html
- Stylophone (Audiofanzine): https://en.audiofanzine.com/analog-synth/dubreq/Stylophone-Black-White/
- stylophone-1968 relaxation oscillator: https://github.com/simoninns/stylophone-1968/wiki/Relaxation-Oscillator
- GabesOldStylophone (CC0): https://github.com/sykesgabri/GabesOldStylophone
- CorvusYe/stylophone: https://github.com/CorvusYe/stylophone
- stuartmemo/stylophone: https://github.com/stuartmemo/stylophone
- USPTO, STYLOPHONE registrations: https://tsdr.uspto.gov/statusview/sn86593270 and https://tsdr.uspto.gov/statusview/sn87720767
