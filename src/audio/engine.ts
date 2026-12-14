// The audio engine: owns the effects graph and the step sequencer.
//
// Signal flow
//   drums ─► drum bus ─► compressor ─► 12-bit crush ─► lowpass ─┐
//   keys  ─► tremolo/chorus ─┐                                   │
//   lead  ─► tremolo/delay ──┴► "crate" bus: wow ► flutter ► HP ► LP ► crush ─► duck ─┤
//   bass  ─────────────────────────────────────────────────────────────────────► duck ─┤
//   every track ─► reverb send ──────────────────────────────────────────────────────┤
//                                                    mix bus ► tape warmth ► EQ ► glue ► limiter ► out
//   vinyl crackle ─────────────────────────────────────────────────────────────────────► limiter
//
// "duck" is a kick-triggered gain dip on the music (sidechain pumping).

import * as Tone from 'tone';
import {
  DRUM_IDS,
  type DrumId,
  type Song,
  TOTAL_STEPS,
  type TrackId,
  type Vel,
  TRACK_IDS,
  VEL_GAIN,
  bassMidi,
  derive,
  halfOf,
  melodyMidi,
} from '../music/song';
import { buildChord, voiceProgression } from '../music/theory';
import { playStore, songStore } from '../state/store';
import { Crusher } from './crush';
import { bank } from './samples';
import * as V from './voices';

/** Per-channel trims on top of the user's volume (chords are 5 notes at once). */
const TRIM: Partial<Record<TrackId, number>> = { keys: 0.5 };

const SEND: Record<TrackId, number> = {
  kick: 0.0,
  snare: 0.3,
  rim: 0.28,
  hat: 0.05,
  ohat: 0.1,
  ride: 0.16,
  shaker: 0.08,
  bass: 0.0,
  keys: 0.32,
  lead: 0.42,
};

type DrumFn = (ctx: Tone.BaseContext, out: AudioNode, t: number, v: number, tight: boolean) => void;
const DRUM_FN: Record<DrumId, DrumFn> = {
  kick: V.kick,
  snare: V.snare,
  rim: (c, o, t, v) => V.rim(c, o, t, v),
  hat: V.hat,
  ohat: V.openHat,
  ride: (c, o, t, v) => V.ride(c, o, t, v),
  shaker: (c, o, t, v) => V.shaker(c, o, t, v),
};

const expLerp = (a: number, b: number, x: number) => a * Math.pow(b / a, x);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

interface Channel {
  vol: Tone.Gain;
}

/** Master-chain settings that any mode can drive. */
export interface MasterSettings {
  warmth: number; // 0..1 tape saturation + warm tilt
  vinyl: number; // 0..1 crackle level
  space: number; // 0..1 reverb return
}

/**
 * An alternative step sequencer (e.g. the Stylus mode). While one is set, the
 * engine's transport, master chain and WAV export drive it instead of the song.
 */
export interface Sequencer {
  bpm(): number;
  /** Loop length in 16th-note steps. */
  steps(): number;
  tick(time: number, step: number, sixteenth: number): void;
  master(): MasterSettings;
  /** Called when playback stops, to silence held notes. */
  stopped(): void;
}

const CAPTURE_WORKLET = `
class WoodshedCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = true;
    this.buf = [[], []];
    this.n = 0;
    this.port.onmessage = (e) => { if (e.data === 'stop') { this.flush(); this.on = false; } };
  }
  flush() {
    if (!this.n) return;
    const out = this.buf.map((parts) => {
      const a = new Float32Array(this.n);
      let o = 0;
      for (const p of parts) { a.set(p, o); o += p.length; }
      return a;
    });
    this.port.postMessage(out, out.map((a) => a.buffer));
    this.buf = [[], []];
    this.n = 0;
  }
  process(inputs) {
    const inp = inputs[0];
    if (inp && inp.length) {
      this.buf[0].push(inp[0].slice(0));
      this.buf[1].push((inp[1] || inp[0]).slice(0));
      this.n += inp[0].length;
      if (this.n >= 16384) this.flush();
    }
    return this.on;
  }
}
registerProcessor('woodshed-capture', WoodshedCapture);
`;

export class Engine {
  private built = false;
  private building: Promise<void> | null = null;
  private ch!: Record<TrackId, Channel>;
  private drumBus!: Tone.Gain;
  private drumComp!: Tone.Compressor;
  private drumCrush!: Crusher;
  private drumLP!: Tone.Filter;
  private keysTrem!: Tone.Tremolo;
  private keysChorus!: Tone.Chorus;
  private leadTrem!: Tone.Tremolo;
  private leadDelay!: Tone.FeedbackDelay;
  private musicBus!: Tone.Gain;
  private wow!: Tone.Vibrato;
  private flutter!: Tone.Vibrato;
  private crateLP!: Tone.Filter;
  private crateCrush!: Crusher;
  private duck!: Tone.Gain;
  private reverb!: Tone.Reverb;
  private reverbReturn!: Tone.Gain;
  private reverbIn!: Tone.Gain;
  private mixBus!: Tone.Gain;
  private warm!: Tone.WaveShaper;
  private lowShelf!: Tone.Filter;
  private highShelf!: Tone.Filter;
  private glue!: Tone.Compressor;
  private limiter!: Tone.Limiter;
  private vinyl!: Tone.Player;
  private vinylGain!: Tone.Gain;
  private absStep = 0;
  private override: Song | null = null;
  /** Tracks silenced for listening only (drill M/S), on top of the song's own mix. */
  private silenced: ReadonlySet<TrackId> = new Set();
  private lastFxKey = '';
  private lastWarm = -1;
  private workletLoaded = false;
  private seq: Sequencer | null = null;
  private lastTickTime = 0;
  private lastTickAbs = 0;

  /** The song currently being played (a lesson can play a reference instead). */
  song(): Song {
    return this.override ?? songStore.get();
  }

  get ready() {
    return this.built;
  }

  /** Start audio (must be called from a user gesture the first time). */
  async ensure(): Promise<void> {
    if (this.built) {
      if (Tone.getContext().state !== 'running') await Tone.start();
      return;
    }
    if (!this.building) {
      this.building = (async () => {
        await Tone.start();
        this.build();
        await this.reverb.ready;
        this.built = true;
        void bank.load(); // recorded instruments arrive in the background
        this.applySong(this.song(), true);
        songStore.subscribe(() => this.applySong(this.song()));
        playStore.set({ audioReady: true });
      })();
    }
    return this.building;
  }

  private build() {
    const ctx = Tone.getContext();
    ctx.lookAhead = 0.1;
    // Keep UI updates (playhead, activity lights) even when the browser draws
    // slowly; Tone's default drops any that are more than 250 ms late.
    Tone.getDraw().expiration = 1;

    // Last line of defence: a transparent-until-it-isn't soft clipper so that
    // nothing ever hits the DAC above 0 dBFS.
    const safety = new Tone.WaveShaper((x) => {
      const a = Math.abs(x);
      return a <= 0.8 ? x : Math.sign(x) * (0.8 + 0.19 * Math.tanh((a - 0.8) / 0.19));
    }, 4096).toDestination();
    this.limiter = new Tone.Limiter(-2).connect(safety);
    this.glue = new Tone.Compressor({ threshold: -16, ratio: 2.2, attack: 0.025, release: 0.25, knee: 8 }).connect(
      this.limiter,
    );
    // Warm tilt EQ. Shelving filters, not Tone's EQ3: EQ3 sums its crossover
    // filters out of phase and notches about -19 dB at each crossover, even
    // with every band at 0 dB.
    this.highShelf = new Tone.Filter({ type: 'highshelf', frequency: 4000, gain: 0 }).connect(this.glue);
    this.lowShelf = new Tone.Filter({ type: 'lowshelf', frequency: 200, gain: 0 }).connect(this.highShelf);
    this.warm = new Tone.WaveShaper((x) => x, 2048).connect(this.lowShelf);
    this.warm.oversample = '2x';
    // Clear out sub-rumble below the kick's fundamental.
    const subCut = new Tone.Filter({ frequency: 32, type: 'highpass', rolloff: -12 }).connect(this.warm);
    this.mixBus = new Tone.Gain(0.9).connect(subCut);

    // Room reverb (send/return), filtered so it stays out of the low end.
    this.reverb = new Tone.Reverb({ decay: 1.9, preDelay: 0.018, wet: 1 });
    const revHP = new Tone.Filter(280, 'highpass');
    const revLP = new Tone.Filter(5500, 'lowpass');
    this.reverbReturn = new Tone.Gain(1);
    this.reverbIn = new Tone.Gain(1);
    this.reverbIn.chain(this.reverb, revHP, revLP, this.reverbReturn, this.mixBus);

    // Drums: compression with a slow-ish attack so the transients punch through, then SP-style grit.
    this.drumBus = new Tone.Gain(1);
    this.drumComp = new Tone.Compressor({ threshold: -16, ratio: 4, attack: 0.012, release: 0.14, knee: 4 });
    // Always fully wet: "Dust" sweeps the bit depth rather than blending in a crushed copy.
    this.drumCrush = new Crusher();
    this.drumLP = new Tone.Filter({ frequency: 12000, type: 'lowpass', rolloff: -12 });
    this.drumBus.chain(this.drumComp, this.drumCrush.input);
    this.drumCrush.output.chain(this.drumLP, this.mixBus);

    // The "crate": makes the melodic parts sound like they came off a record.
    this.duck = new Tone.Gain(1).connect(this.mixBus);
    this.musicBus = new Tone.Gain(1);
    this.wow = new Tone.Vibrato({ frequency: 0.55, depth: 0.2, maxDelay: 0.006 });
    this.flutter = new Tone.Vibrato({ frequency: 6.3, depth: 0.03, maxDelay: 0.002 });
    const crateHP = new Tone.Filter(110, 'highpass');
    this.crateLP = new Tone.Filter({ frequency: 9000, type: 'lowpass', rolloff: -24, Q: 0.6 });
    this.crateCrush = new Crusher();
    this.musicBus.chain(this.wow, this.flutter, crateHP, this.crateLP, this.crateCrush.input);
    this.crateCrush.output.connect(this.duck);

    this.keysTrem = new Tone.Tremolo({ frequency: 4.2, depth: 0.3, spread: 160 }).start();
    this.keysChorus = new Tone.Chorus({ frequency: 0.7, delayTime: 3.5, depth: 0.35, spread: 140, wet: 0.3 }).start();
    this.keysTrem.chain(this.keysChorus, this.musicBus);
    this.leadTrem = new Tone.Tremolo({ frequency: 5.6, depth: 0.35, spread: 0 }).start();
    this.leadDelay = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.22, wet: 0.12 });
    this.leadTrem.chain(this.leadDelay, this.musicBus);

    this.ch = {} as Record<TrackId, Channel>;
    for (const id of TRACK_IDS) {
      const vol = new Tone.Gain(0.8);
      const isDrum = (DRUM_IDS as readonly string[]).includes(id);
      if (isDrum) vol.connect(this.drumBus);
      else if (id === 'keys') vol.connect(this.keysTrem);
      else if (id === 'lead') vol.connect(this.leadTrem);
      else if (id === 'bass') vol.connect(this.duck);
      const send = new Tone.Gain(SEND[id]);
      vol.connect(send);
      send.connect(this.reverbIn);
      this.ch[id] = { vol };
    }

    // Vinyl bed.
    const buf = V.makeVinyl(ctx);
    this.vinyl = new Tone.Player(new Tone.ToneAudioBuffer(buf));
    this.vinyl.loop = true;
    const vinylHP = new Tone.Filter(180, 'highpass');
    const vinylLP = new Tone.Filter(9000, 'lowpass');
    this.vinylGain = new Tone.Gain(0);
    this.vinyl.chain(vinylHP, vinylLP, this.vinylGain, this.limiter);
    this.vinyl.start();

    const transport = Tone.getTransport();
    transport.scheduleRepeat((time) => this.tick(time), '16n');
  }

  private out(id: TrackId): AudioNode {
    return this.ch[id].vol.input as unknown as AudioNode;
  }

  private audible(song: Song, id: TrackId): boolean {
    const m = song.mix[id];
    if (m.mute || this.silenced.has(id)) return false;
    const anySolo = TRACK_IDS.some((t) => song.mix[t].solo);
    return !anySolo || m.solo;
  }

  /** Push song parameters (tempo, mix, macros) into the graph. Cheap; safe to call often. */
  applySong(song: Song, force = false) {
    if (!this.built) return;
    const transport = Tone.getTransport();
    if (transport.bpm.value !== song.bpm) transport.bpm.value = song.bpm;
    for (const id of TRACK_IDS) {
      const target = this.audible(song, id) ? song.mix[id].vol * (TRIM[id] ?? 1) : 0;
      this.ch[id].vol.gain.rampTo(target, 0.03);
    }
    const fx = song.fx;
    const key = JSON.stringify([fx, song.sounds]);
    if (!force && key === this.lastFxKey) return;
    this.lastFxKey = key;

    // Dust: filtering and bit-crush (the vinyl level is part of the master).
    this.crateLP.frequency.rampTo(expLerp(16000, 2800, fx.dust), 0.08);
    this.crateCrush.setBits(16 - 7.5 * fx.dust);
    this.drumLP.frequency.rampTo(expLerp(17000, 6000, fx.dust), 0.08);
    this.drumCrush.setBits(16 - 6 * fx.dust);
    if (!this.seq) this.applyMaster({ warmth: fx.warmth, vinyl: fx.dust, space: fx.space });

    // Wobble: tape wow & flutter on the melodic parts.
    this.wow.depth.rampTo(clamp01(fx.wobble * 0.7), 0.1);
    this.flutter.depth.rampTo(clamp01(fx.wobble * 0.25), 0.1);

    // Punch: drum compression (the kick ducking reads fx.punch at play time).
    this.drumComp.threshold.rampTo(-8 - fx.punch * 18, 0.08);
    this.drumComp.ratio.rampTo(2 + fx.punch * 5, 0.08);

    // Per-sound effect color.
    const k = song.sounds.keys;
    this.keysTrem.depth.rampTo(k === 'rhodes' ? 0.32 : k === 'vibes' ? 0.38 : k === 'organ' ? 0.22 : 0.05, 0.1);
    this.keysTrem.frequency.rampTo(k === 'organ' ? 6.4 : k === 'vibes' ? 5.4 : 4.2, 0.1);
    this.keysChorus.wet.rampTo(k === 'pad' || k === 'organ' ? 0.5 : 0.28, 0.1);
    const l = song.sounds.lead;
    this.leadTrem.depth.rampTo(l === 'vibes' ? 0.38 : l === 'rhodes' ? 0.25 : 0, 0.1);
    this.leadDelay.wet.rampTo(l === 'horn' ? 0.18 : 0.12, 0.1);
  }

  /** Warmth, vinyl and reverb: the parts of the chain every mode shares. */
  applyMaster(m: MasterSettings) {
    if (!this.built) return;
    // Warmth: tape-style saturation (unity gain for quiet signals, rounds off
    // the peaks) plus a warm tilt EQ.
    const drive = 1 + m.warmth * 3.2;
    if (Math.abs(drive - this.lastWarm) > 0.01) {
      this.lastWarm = drive;
      this.warm.setMap((x) => Math.tanh(drive * x) / drive);
    }
    this.lowShelf.gain.linearRampTo(m.warmth * 2.5, 0.08);
    this.highShelf.gain.linearRampTo(-m.warmth * 3.5, 0.08);
    this.vinylGain.gain.rampTo(this.playing ? 0.5 * m.vinyl : 0, 0.2);
    this.reverbReturn.gain.rampTo(m.space * 6, 0.08);
  }

  private master(): MasterSettings {
    if (this.seq) return this.seq.master();
    const fx = this.song().fx;
    return { warmth: fx.warmth, vinyl: fx.dust, space: fx.space };
  }

  /** Hand the transport to another sequencer (null = back to the song). Stops playback. */
  setSequencer(seq: Sequencer | null) {
    if (seq === this.seq) return;
    this.stop();
    this.seq = seq;
    if (this.built) {
      this.applySong(this.song(), true);
      this.applyMaster(this.master());
    }
  }

  /** Where another mode plugs in: the mix bus (pre master chain) and the reverb send. */
  buses(): { mix: Tone.Gain; reverb: Tone.Gain } {
    return { mix: this.mixBus, reverb: this.reverbIn };
  }

  /**
   * The loop position (in 16th steps, unswung, may be fractional) of an
   * AudioContext time while playing. Used to place live-recorded notes.
   */
  stepPosition(ctxTime: number): number {
    const bpm = this.seq ? this.seq.bpm() : this.song().bpm;
    return this.lastTickAbs + (ctxTime - this.lastTickTime) / (60 / bpm / 4);
  }

  // -------------------------------------------------------------------------
  // Sequencer

  private tick(time: number) {
    this.lastTickTime = time;
    this.lastTickAbs = this.absStep;
    if (this.seq) {
      const n = this.seq.steps();
      const s = this.absStep % n;
      this.absStep++;
      this.seq.tick(time, s, 60 / this.seq.bpm() / 4);
      return;
    }
    const song = this.song();
    const ctx = Tone.getContext();
    const s = this.absStep % TOTAL_STEPS;
    this.absStep++;
    const sixteenth = 60 / song.bpm / 4;
    // MPC-style swing: delay the 2nd 16th of every 8th note.
    const swing = s % 2 === 1 ? (song.swing / 100 - 0.5) * 2 * sixteenth : 0;
    const t0 = time + swing;
    const hum = song.humanize;
    const jitter = () => (Math.random() - 0.5) * hum * 0.016;
    const vjit = (v: number) => clamp01(v * (1 + (Math.random() - 0.5) * hum * 0.35));
    const hit = { drums: false, bass: false, keys: false, lead: false };

    for (const d of DRUM_IDS) {
      const v = song.drums[d][s];
      if (!v || !this.audible(song, d)) continue;
      hit.drums = true;
      const t = Math.max(time, t0 + jitter() + (song.nudge[d] ?? 0) / 1000);
      this.drum(song, d, t, v, vjit(VEL_GAIN[v]) / VEL_GAIN[v]);
      if (d === 'kick') this.duckAt(t, song.fx.punch, VEL_GAIN[v]);
    }

    const b = song.bass[s];
    if (b && this.audible(song, 'bass')) {
      let n = 1;
      while (n < 16 && !song.bass[(s + n) % TOTAL_STEPS]) n++;
      const dur = Math.min(n, 8) * sixteenth * 0.94;
      this.bassNote(song, Math.max(time, t0 + jitter() * 0.5), bassMidi(song, s, b), 0.85, dur);
      hit.bass = true;
    }

    if (this.audible(song, 'keys')) hit.keys = this.comp(song, s, t0, sixteenth);

    if (this.audible(song, 'lead')) {
      const notes = derive(song).melodyAt.get(s);
      if (notes) {
        hit.lead = true;
        const voice = V.LEAD_VOICES[song.sounds.lead] ?? V.vibes;
        for (const n of notes) {
          voice(
            ctx,
            this.out('lead'),
            Math.max(time, t0 + jitter()),
            melodyMidi(song, n.semi),
            vjit(VEL_GAIN[n.v || 2]),
            n.len * sixteenth * 0.92,
          );
        }
      }
    }

    Tone.getDraw().schedule(() => {
      const h = playStore.get().hits;
      playStore.set({
        step: s,
        hits: {
          drums: h.drums + (hit.drums ? 1 : 0),
          bass: h.bass + (hit.bass ? 1 : 0),
          keys: h.keys + (hit.keys ? 1 : 0),
          lead: h.lead + (hit.lead ? 1 : 0),
        },
      });
    }, time);
  }

  /** Play one drum hit: recorded kit when chosen and loaded, otherwise synthesized. */
  private drum(song: Song, d: DrumId, t: number, layer: Vel, human = 1) {
    const kit = song.sounds.kit;
    if (kit === 'jazz' && bank.has(d)) {
      bank.playDrum(Tone.getContext(), this.out(d), d, t, layer, human);
      if (d === 'kick') V.kickSub(Tone.getContext(), this.out(d), t, VEL_GAIN[layer] * human);
      return;
    }
    DRUM_FN[d](Tone.getContext(), this.out(d), t, VEL_GAIN[layer] * human, kit === 'tight');
  }

  private bassNote(song: Song, t: number, midi: number, v: number, dur: number) {
    if (song.sounds.bass === 'pizz' && bank.ready) {
      bank.playBass(Tone.getContext(), this.out('bass'), t, midi, v, dur);
      return;
    }
    const voice = V.BASS_VOICES[song.sounds.bass] ?? V.uprightBass;
    voice(Tone.getContext(), this.out('bass'), t, midi, v, dur);
  }

  /** Chord rhythm ("comping"). Chords ring until the next hit or chord change. */
  private comp(song: Song, s: number, t: number, sixteenth: number): boolean {
    const d = derive(song);
    const h = halfOf(s);
    const changeHere = s % 8 === 0 && d.changes[h];
    let vel = song.comp[s];
    if (!vel) {
      if (!changeHere || song.compLen < 0.5) return false;
      // A held chord carries over into a chord change: re-voice it there.
      let k = 1;
      while (k <= 16 && !song.comp[(s - k + TOTAL_STEPS) % TOTAL_STEPS]) k++;
      if (k > 16) return false;
      vel = song.comp[(s - k + TOTAL_STEPS) % TOTAL_STEPS];
    }
    let toHit = 1;
    while (toHit < TOTAL_STEPS && !song.comp[(s + toHit) % TOTAL_STEPS]) toHit++;
    let toChange = 1;
    while (toChange < TOTAL_STEPS) {
      const st = (s + toChange) % TOTAL_STEPS;
      if (st % 8 === 0 && d.changes[halfOf(st)]) break;
      toChange++;
    }
    const len = Math.min(toHit, toChange);
    const dur = Math.max(0.6, len * song.compLen) * sixteenth;
    this.playChord(song, d.halfVoicings[h], t, VEL_GAIN[vel], dur);
    return true;
  }

  private playChord(song: Song, voicing: { bass: number; upper: number[] }, t: number, v: number, dur: number) {
    const ctx = Tone.getContext();
    const voice = V.KEYS_VOICES[song.sounds.keys] ?? V.rhodes;
    const out = this.out('keys');
    const roll = song.humanize * 0.012;
    const lh = song.sounds.keys !== 'vibes';
    if (lh) voice(ctx, out, t, voicing.bass, v * 0.75, dur);
    voicing.upper.forEach((m, i) => voice(ctx, out, t + i * roll * Math.random(), m, v * (0.85 + 0.1 * Math.random()), dur));
  }

  private duckAt(t: number, punch: number, v: number) {
    const depth = punch * 0.42 * v;
    if (depth < 0.01) return;
    const g = this.duck.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(1, t);
    g.linearRampToValueAtTime(1 - depth, t + 0.01);
    g.linearRampToValueAtTime(1, t + 0.24);
  }

  // -------------------------------------------------------------------------
  // Transport

  get playing() {
    return Tone.getTransport().state === 'started';
  }

  async play() {
    await this.ensure();
    const tr = Tone.getTransport();
    if (tr.state === 'started') return;
    this.absStep = 0;
    tr.bpm.value = this.seq ? this.seq.bpm() : this.song().bpm;
    tr.position = 0;
    tr.start('+0.05');
    this.vinylGain.gain.rampTo(0.5 * this.master().vinyl, 0.3);
    playStore.set({ playing: true });
  }

  stop() {
    const tr = Tone.getTransport();
    if (tr.state !== 'started') return;
    tr.stop();
    // Cut ringing tails quickly so stop feels like stop.
    const now = Tone.now();
    this.mixBus.gain.cancelScheduledValues(now);
    this.mixBus.gain.setValueAtTime(this.mixBus.gain.value, now);
    this.mixBus.gain.linearRampToValueAtTime(0, now + 0.06);
    this.mixBus.gain.setValueAtTime(0, now + 0.5);
    this.mixBus.gain.linearRampToValueAtTime(0.9, now + 0.55);
    this.vinylGain.gain.rampTo(0, 0.2);
    // Drop UI updates already queued for steps that will never sound, or they
    // land after this and leave the playhead and activity lights stuck on.
    Tone.getDraw().cancel(0);
    this.seq?.stopped();
    playStore.set({ playing: false, step: -1 });
  }

  async toggle() {
    if (this.playing) this.stop();
    else await this.play();
  }

  /** Play a reference song instead of the user's (null to go back). */
  setOverride(song: Song | null) {
    this.override = song;
    if (this.built) this.applySong(this.song(), true);
  }

  get overriding() {
    return this.override !== null;
  }

  /** Silence some tracks while listening, without touching the song (empty to hear everything). */
  setSilenced(tracks: Iterable<TrackId>) {
    this.silenced = new Set(tracks);
    if (this.built) this.applySong(this.song());
  }

  // -------------------------------------------------------------------------
  // Auditioning (instant feedback when you click things)

  private async at(): Promise<number> {
    await this.ensure();
    return Tone.immediate() + 0.01;
  }

  async auditionDrum(id: DrumId, vel: number) {
    const t = await this.at();
    this.drum(this.song(), id, t, (Math.max(1, Math.min(3, vel)) as Vel));
  }

  async auditionChord(degree: number) {
    const t = await this.at();
    const song = songStore.get();
    const c = buildChord(song.key, song.mode, degree, song.chordColor);
    const [v] = voiceProgression([c]);
    this.playChord(song, v, t, 0.75, 1.4);
  }

  async auditionBass(step: number, deg: Parameters<typeof bassMidi>[2]) {
    const t = await this.at();
    const song = songStore.get();
    this.bassNote(song, t, bassMidi(song, step, deg), 0.85, 0.45);
  }

  async auditionNote(semi: number, len = 0.35) {
    const t = await this.at();
    const song = songStore.get();
    const voice = V.LEAD_VOICES[song.sounds.lead] ?? V.vibes;
    voice(Tone.getContext(), this.out('lead'), t, melodyMidi(song, semi), 0.75, len);
  }

  // -------------------------------------------------------------------------
  // Export: record the master output in real time, then encode a WAV.

  async recordWav(loops: number, onProgress: (p: number) => void): Promise<Blob> {
    await this.ensure();
    this.stop();
    const ctx = Tone.getContext();
    if (!this.workletLoaded) {
      const url = URL.createObjectURL(new Blob([CAPTURE_WORKLET], { type: 'application/javascript' }));
      // Not ctx.addAudioWorkletModule: Tone caches the first module it loads
      // and would silently skip any later one.
      await ctx.rawContext.audioWorklet!.addModule(url);
      URL.revokeObjectURL(url);
      this.workletLoaded = true;
    }
    const node = ctx.createAudioWorkletNode('woodshed-capture', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: 'explicit',
    });
    const silent = ctx.createGain();
    silent.gain.value = 0;
    node.connect(silent);
    silent.connect(ctx.rawContext.destination as unknown as AudioNode);
    const chunks: Float32Array[][] = [];
    node.port.onmessage = (e: MessageEvent) => chunks.push(e.data as Float32Array[]);
    this.limiter.connect(node);

    const steps = this.seq ? this.seq.steps() : TOTAL_STEPS;
    const bpm = this.seq ? this.seq.bpm() : this.song().bpm;
    const seconds = (loops * steps * 60) / bpm / 4;
    const tail = 2.2;
    playStore.set({ recording: true });
    await new Promise((r) => setTimeout(r, 150));
    await this.play();
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const iv = window.setInterval(() => {
        const el = (performance.now() - start) / 1000;
        onProgress(Math.min(1, el / (seconds + tail)));
        if (el >= seconds && this.playing) {
          // Let the last loop finish, then stop the transport and keep the tail.
          Tone.getTransport().stop();
          Tone.getDraw().cancel(0);
          this.seq?.stopped();
          playStore.set({ playing: false, step: -1 });
        }
        if (el >= seconds + tail) {
          window.clearInterval(iv);
          resolve();
        }
      }, 50);
    });
    node.port.postMessage('stop');
    await new Promise((r) => setTimeout(r, 120));
    this.limiter.disconnect(node);
    node.disconnect();
    silent.disconnect();
    playStore.set({ recording: false });
    this.vinylGain.gain.rampTo(0, 0.2);
    return encodeWav(chunks, ctx.sampleRate);
  }
}

function encodeWav(chunks: Float32Array[][], sampleRate: number): Blob {
  const total = chunks.reduce((n, c) => n + c[0].length, 0);
  // Trim leading silence (before the first beat) for a clean file.
  const L = new Float32Array(total);
  const R = new Float32Array(total);
  let o = 0;
  for (const c of chunks) {
    L.set(c[0], o);
    R.set(c[1] ?? c[0], o);
    o += c[0].length;
  }
  let start = 0;
  while (start < total && Math.abs(L[start]) < 1e-4 && Math.abs(R[start]) < 1e-4) start++;
  start = Math.max(0, start - 64);
  const n = total - start;
  const buf = new ArrayBuffer(44 + n * 4);
  const dv = new DataView(buf);
  const w = (off: number, s: string) => [...s].forEach((ch, i) => dv.setUint8(off + i, ch.charCodeAt(0)));
  w(0, 'RIFF');
  dv.setUint32(4, 36 + n * 4, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 2, true);
  dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * 4, true);
  dv.setUint16(32, 4, true);
  dv.setUint16(34, 16, true);
  w(36, 'data');
  dv.setUint32(40, n * 4, true);
  let p = 44;
  for (let i = start; i < total; i++) {
    for (const ch of [L, R]) {
      const x = Math.max(-1, Math.min(1, ch[i]));
      dv.setInt16(p, x < 0 ? x * 0x8000 : x * 0x7fff, true);
      p += 2;
    }
  }
  return new Blob([buf], { type: 'audio/wav' });
}

export const engine = new Engine();
