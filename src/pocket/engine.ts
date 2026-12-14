// The Stylus mode's sound engine. It plugs into the main engine as an
// alternative sequencer, so it shares the transport, the master chain
// (warmth, reverb, limiter) and WAV export.
//
//   beat voices ─► beat volume ─► drum compressor ─┐
//   layer voices ─► layer volume ─────────────────┼─► pocket bus ─► crunch ─► main mix bus
//   layer volume ─► echo send ─► echo ────────────┘
//   everything ─► reverb send (the main engine's room)

import * as Tone from 'tone';
import { Crusher } from '../audio/crush';
import { type MasterSettings, type Sequencer, engine } from '../audio/engine';
import { playStore } from '../state/store';
import {
  KEY_COUNT,
  KEY_LOW,
  POCKET_DRUMS,
  PVEL_GAIN,
  type PocketDrum,
  type PocketSong,
  type StylusTrack,
  audibleBeat,
  audibleTrack,
  snapToScale,
  stepsOf,
  writeNote,
} from './model';
import { pocketLive, pocketStore, pocketUi } from './store';
import { StylusVoice, metronomeClick, pocketDrum } from './voices';

const BEAT_SEND = 0.12;
const TRACK_SEND = [0.08, 0.3, 0.4];
/**
 * Level calibration per layer, measured (K-weighted) against the beat at the
 * default sliders: bass ~2.5 dB under the beat, riff ~3 dB under; the lead a
 * little higher, since its long notes carry echo and reverb.
 */
const TRACK_TRIM = [0.76, 1.4, 0.9];

type Listener = (e: string) => void;

class PocketEngine implements Sequencer {
  private built = false;
  private override: PocketSong | null = null;
  private beatVol!: Tone.Gain;
  private trackVol: Tone.Gain[] = [];
  private echoSend: Tone.Gain[] = [];
  private voices: StylusVoice[] = [];
  private live!: StylusVoice;
  private liveVol!: Tone.Gain;
  private liveEcho!: Tone.Gain;
  private echo!: Tone.FeedbackDelay;
  private echoReturn!: Tone.Gain;
  private crush!: Crusher;
  private drive!: Tone.WaveShaper;
  private clickOut!: Tone.Gain;
  private lastDrive = -1;
  private unsub: (() => void) | null = null;

  // Live playing / recording
  private liveMidi = -1;
  private want = -1; // the note the stylus is on, even before audio has started
  private liveStart = 0; // loop position where the current live note began
  private takeId = 0;
  private listeners = new Set<Listener>();

  song(): PocketSong {
    return this.override ?? pocketStore.get();
  }

  bpm() {
    return this.song().bpm;
  }
  steps() {
    return stepsOf(this.song());
  }
  master(): MasterSettings {
    const fx = this.song().fx;
    return { warmth: fx.warmth, vinyl: 0, space: fx.space };
  }

  /** Small event bus for the guide ("slide", "rec", "pad", ...). */
  on(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  emit(e: string) {
    this.listeners.forEach((l) => l(e));
  }

  async ensure() {
    await engine.ensure();
    if (!this.built) this.build();
  }

  /** Take over the transport (entering Stylus mode). */
  activate() {
    engine.setSequencer(this);
    if (this.built) this.apply(true);
  }

  deactivate() {
    this.release();
    engine.setSequencer(null);
  }

  private build() {
    const ctx = Tone.getContext();
    const { mix, reverb } = engine.buses();

    this.drive = new Tone.WaveShaper((x) => x, 2048).connect(mix);
    this.crush = new Crusher();
    this.crush.output.connect(this.drive);
    // Headroom: sustained pulse waves are dense, so the pocket runs ~4 dB under
    // unity to land near the main app's loudness without squashing the saturators.
    const pocketBus = new Tone.Gain(0.6).connect(this.crush.input);

    this.echo = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.38, wet: 1 });
    const echoLP = new Tone.Filter(3200, 'lowpass');
    const echoHP = new Tone.Filter(250, 'highpass');
    this.echoReturn = new Tone.Gain(0);
    this.echo.chain(echoHP, echoLP, this.echoReturn, pocketBus);

    const beatComp = new Tone.Compressor({ threshold: -14, ratio: 3, attack: 0.008, release: 0.12, knee: 6 }).connect(
      pocketBus,
    );
    this.beatVol = new Tone.Gain(0.85).connect(beatComp);
    this.beatVol.connect(new Tone.Gain(BEAT_SEND).connect(reverb));

    for (let i = 0; i < 3; i++) {
      const vol = new Tone.Gain(0.8).connect(pocketBus);
      vol.connect(new Tone.Gain(TRACK_SEND[i]).connect(reverb));
      const es = new Tone.Gain(0).connect(this.echo);
      vol.connect(es);
      this.trackVol.push(vol);
      this.echoSend.push(es);
      this.voices.push(new StylusVoice(ctx, vol.input as unknown as AudioNode));
    }
    // The live stylus gets its own channel that copies the armed layer's settings.
    this.liveVol = new Tone.Gain(0.8).connect(pocketBus);
    this.liveVol.connect(new Tone.Gain(0.3).connect(reverb));
    this.liveEcho = new Tone.Gain(0).connect(this.echo);
    this.liveVol.connect(this.liveEcho);
    this.live = new StylusVoice(ctx, this.liveVol.input as unknown as AudioNode);

    this.clickOut = new Tone.Gain(1).connect(mix);
    this.built = true;
    this.apply(true);
    this.unsub = pocketStore.subscribe(() => this.apply());
    pocketUi.subscribe(() => this.apply());
  }

  /** Push song settings into the graph. */
  apply(force = false) {
    if (!this.built) return;
    const song = this.song();
    const t = Tone.immediate();
    if (engine.playing || force) {
      const tr = Tone.getTransport();
      if (tr.bpm.value !== song.bpm) tr.bpm.value = song.bpm;
    }
    this.beatVol.gain.rampTo(audibleBeat(song) ? song.beatVol : 0, 0.03);
    song.tracks.forEach((tr, i) => {
      this.trackVol[i].gain.rampTo(audibleTrack(song, i) ? tr.vol * TRACK_TRIM[i] : 0, 0.03);
      this.echoSend[i].gain.rampTo(i === 0 ? 0 : 1, 0.05); // keep the bass dry
      this.voices[i].setSound(tr.sound, t);
      this.voices[i].setVibrato(tr.vibrato, t);
    });
    const armedIdx = song.tracks[pocketUi.get().armed] ? pocketUi.get().armed : 1;
    const armed = song.tracks[armedIdx];
    this.liveVol.gain.rampTo(armed.vol * TRACK_TRIM[armedIdx], 0.03);
    this.liveEcho.gain.rampTo(pocketUi.get().armed === 0 ? 0 : 1, 0.05);
    this.live.setSound(armed.sound, t);
    this.live.setVibrato(armed.vibrato, t);

    const fx = song.fx;
    this.echoReturn.gain.rampTo(fx.echo * 0.7, 0.05);
    this.echo.feedback.rampTo(0.2 + fx.echo * 0.35, 0.05);
    this.crush.setBits(16 - fx.crunch * 9);
    const d = 1 + fx.crunch * 2.5;
    if (Math.abs(d - this.lastDrive) > 0.01) {
      this.lastDrive = d;
      this.drive.setMap((x) => Math.tanh(d * x) / d);
    }
    if (engine.ready) engine.applyMaster(this.master());
  }

  // -------------------------------------------------------------------------
  // Sequencer

  tick(time: number, s: number, sixteenth: number) {
    if (!this.built) this.build();
    const song = this.song();
    const ui = pocketUi.get();
    const loop = stepsOf(song);
    const ctx = Tone.getContext();
    const swing = s % 2 === 1 ? (song.swing / 100 - 0.5) * 2 * sixteenth : 0;
    const t0 = time + swing;
    const hits = [false, false, false, false];
    const drumsHit: PocketDrum[] = [];

    if (audibleBeat(song)) {
      for (const d of POCKET_DRUMS) {
        const v = song.beat[d][s];
        if (!v || song.drumMute[d]) continue;
        pocketDrum(ctx, this.beatVol.input as unknown as AudioNode, d, t0, PVEL_GAIN[v]);
        hits[3] = true;
        drumsHit.push(d);
      }
    }

    const recording = ui.rec && !this.override;
    if (recording && ui.metronome && s % 4 === 0) {
      metronomeClick(ctx, this.clickOut.input as unknown as AudioNode, time, s % 16 === 0);
    }

    const lit: number[] = [];
    song.tracks.forEach((tr, i) => {
      const v = this.voices[i];
      const punchedIn = recording && i === ui.armed && this.liveMidi >= 0;
      if (!audibleTrack(song, i) || punchedIn) {
        v.off(t0);
        return;
      }
      const { start, endsHere } = noteEvents(tr, s, loop);
      if (start) {
        const midi = start.midi + 12 * tr.octave;
        if (endsHere && v.held === midi) v.retrigger(t0, midi);
        else v.on(t0, midi);
        hits[i] = true;
        lit.push(start.midi);
      } else if (endsHere) {
        v.off(t0);
      } else if (v.held >= 0) {
        lit.push(v.held - 12 * tr.octave);
      }
    });

    Tone.getDraw().schedule(() => {
      const live = pocketLive.get();
      const keys = new Set<number>();
      for (const m of lit) {
        const k = m - KEY_LOW;
        if (k >= 0 && k < KEY_COUNT) keys.add(k);
      }
      const drumHit = { ...live.drumHit };
      for (const d of drumsHit) drumHit[d] = (drumHit[d] ?? 0) + 1;
      playStore.set({ step: s });
      pocketLive.set({
        lit: keys,
        hits: live.hits.map((h, i) => h + (hits[i] ? 1 : 0)),
        drumHit,
      });
    }, time);
  }

  stopped() {
    this.voices.forEach((v) => v.silence());
    pocketLive.set({ lit: new Set() });
  }

  // -------------------------------------------------------------------------
  // A reference song for "Hear it" in the guide.

  setOverride(song: PocketSong | null) {
    this.override = song;
    this.apply(true);
  }
  get overriding() {
    return this.override !== null;
  }

  // -------------------------------------------------------------------------
  // Live playing

  /** The note a keyboard index plays, after safe keys (kept on the keyboard). */
  noteFor(key: number): number {
    const ui = pocketUi.get();
    const song = this.song();
    const raw = KEY_LOW + key;
    if (!ui.safeKeys || ui.riff) return raw;
    const snapped = snapToScale(raw, song.key, song.scale);
    if (snapped >= KEY_LOW && snapped < KEY_LOW + KEY_COUNT) return snapped;
    // Off the end of the keyboard: snap the other way.
    for (let d = 1; d < 12; d++) {
      const m = snapped < KEY_LOW ? raw + d : raw - d;
      if (snapToScale(m, song.key, song.scale) === m) return m;
    }
    return raw;
  }

  /** The stylus lands on (or slides onto) a note. `midi` excludes the layer's octave. */
  async touch(midi: number) {
    this.want = midi;
    await this.ensure();
    // The stylus may have lifted (or moved on) while audio was starting.
    if (this.want !== midi) return;
    const ui = pocketUi.get();
    const song = this.song();
    const tr = song.tracks[ui.armed];
    const t = Tone.immediate();
    if (midi === this.liveMidi) return;
    this.closeLiveNote(t);
    this.live.on(t, midi + 12 * tr.octave);
    this.liveMidi = midi;
    this.liveStart = this.loopPos(t);
    if (ui.rec && engine.playing) this.voices[ui.armed].off(t);
  }

  /** The stylus leaves the keyboard. */
  release() {
    this.want = -1;
    if (this.liveMidi < 0 || !this.built) return;
    const t = Tone.immediate();
    this.closeLiveNote(t);
    this.live.off(t);
  }

  private loopPos(t: number): number {
    const raw = this.built ? (Tone.getContext().rawContext as unknown as { outputLatency?: number }) : null;
    // We hear the loop a little late; place notes where they were heard.
    const lat = Math.min(0.08, raw?.outputLatency ?? 0);
    return engine.stepPosition(t - lat);
  }

  /** Finish the note being played and, if recording, write it into the armed layer. */
  private closeLiveNote(t: number) {
    if (this.liveMidi < 0) return;
    const ui = pocketUi.get();
    const midi = this.liveMidi;
    this.liveMidi = -1;
    if (!(ui.rec && engine.playing) || this.override) return;
    const song = this.song();
    const loop = stepsOf(song);
    const q = ui.quantize;
    const startQ = Math.round(this.liveStart / q) * q;
    const endQ = Math.round(this.loopPos(t));
    const len = Math.max(1, Math.min(loop, endQ - startQ));
    const step = ((startQ % loop) + loop) % loop;
    const armed = ui.armed;
    pocketStore.update(
      (s) => ({
        ...s,
        tracks: s.tracks.map((tr, i) => (i === armed ? { ...tr, notes: writeNote(tr.notes, { step, len, midi }, loop) } : tr)),
      }),
      `take:${this.takeId}`,
    );
    this.emit('rec');
  }

  /** Start a new recording take (one undo step). */
  newTake() {
    this.takeId++;
  }

  async hitDrum(d: PocketDrum, vel: number) {
    await this.ensure();
    const t = Tone.immediate();
    pocketDrum(Tone.getContext(), this.beatVol.input as unknown as AudioNode, d, t, PVEL_GAIN[vel]);
    const ui = pocketUi.get();
    if (ui.rec && engine.playing && !this.override) {
      const song = this.song();
      const loop = stepsOf(song);
      const q = ui.quantize;
      const step = ((Math.round(this.loopPos(t) / q) * q % loop) + loop) % loop;
      pocketStore.update(
        (s) => ({ ...s, beat: { ...s.beat, [d]: s.beat[d].map((v, i) => (i === step ? Math.max(v, vel) : v)) } }),
        `take:${this.takeId}`,
      );
      this.emit('rec-drum');
    }
    this.emit('pad');
  }

  /** Play a single note for auditioning (riff demos). */
  async demoNote(midi: number, dur: number, when = 0) {
    await this.ensure();
    const t = Tone.immediate() + when;
    const tr = this.song().tracks[pocketUi.get().armed];
    this.live.on(t, midi + 12 * tr.octave);
    this.live.off(t + dur);
  }

  dispose() {
    this.unsub?.();
  }
}

/** What a layer does at step `s`: a note starts, and/or the previous one ends. */
export function noteEvents(tr: StylusTrack, s: number, loop: number) {
  let start = null as StylusTrack['notes'][number] | null;
  let endsHere = false;
  for (const n of tr.notes) {
    if (n.step >= loop) continue;
    const end = Math.min(n.step + n.len, loop) % loop;
    if (n.step === s) start = n;
    if (end === s) endsHere = true;
  }
  return { start, endsHere };
}

export const pocketEngine = new PocketEngine();
