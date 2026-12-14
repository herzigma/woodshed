import { markEvent, useVisible } from '../lessons/progress';
import {
  BASS_SOUNDS,
  type BassSound,
  DRUM_IDS,
  KEYS_SOUNDS,
  type KeysSound,
  LEAD_SOUNDS,
  type LeadSound,
  type Song,
  type TrackId,
} from '../music/song';
import { updateSong, usePlay, useSong } from '../state/store';
import { Focus, Select, cx } from './common';

type LayerId = 'drums' | 'bass' | 'keys' | 'lead';

const LAYERS: { id: LayerId; name: string; color: string; tracks: TrackId[]; section: string }[] = [
  { id: 'drums', name: 'Drums', color: 'var(--drums)', tracks: [...DRUM_IDS], section: 'drums' },
  { id: 'bass', name: 'Bass', color: 'var(--bass)', tracks: ['bass'], section: 'bass' },
  { id: 'keys', name: 'Chords', color: 'var(--chords)', tracks: ['keys'], section: 'chords' },
  { id: 'lead', name: 'Melody', color: 'var(--melody)', tracks: ['lead'], section: 'melody' },
];

function setFlag(s: Song, tracks: TrackId[], flag: 'mute' | 'solo', value: boolean): Song {
  const mix = { ...s.mix };
  for (const t of tracks) mix[t] = { ...mix[t], [flag]: value };
  return { ...s, mix };
}

function LayerCard({ layer }: { layer: (typeof LAYERS)[number] }) {
  const mix = useSong((s) => s.mix);
  const sounds = useSong((s) => s.sounds);
  const showSounds = useVisible('sounds');
  const showMixer = useVisible('mixer');
  const muted = layer.tracks.every((t) => mix[t].mute);
  const solo = layer.tracks.every((t) => mix[t].solo);
  const vol = mix[layer.tracks[0]].vol;
  const hits = usePlay((p) => p.hits[layer.id]);
  return (
    <Focus id={`layer-${layer.id}`}>
      <div className={cx('layer', muted && 'muted')} style={{ ['--accent' as string]: layer.color }}>
        <div className="layer-top">
          <span key={hits} className={cx('dot', hits > 0 && 'blink')} />
          <span className="layer-name">{layer.name}</span>
          <div className="grow" />
          <button
            className={cx('ms', muted && 'on')}
            title={muted ? 'Unmute' : 'Mute'}
            onClick={() => {
              updateSong((s) => setFlag(s, layer.tracks, 'mute', !muted));
              if (!muted) markEvent(`mute:${layer.id}`);
            }}
          >
            M
          </button>
          <button
            className={cx('ms solo', solo && 'on')}
            title={solo ? 'Un-solo' : 'Solo: hear only this layer'}
            onClick={() => updateSong((s) => setFlag(s, layer.tracks, 'solo', !solo))}
          >
            S
          </button>
        </div>
        {showSounds && layer.id === 'bass' && (
          <Select<BassSound>
            value={sounds.bass}
            options={Object.entries(BASS_SOUNDS).map(([value, label]) => ({ value: value as BassSound, label }))}
            onChange={(v) => updateSong((s) => ({ ...s, sounds: { ...s.sounds, bass: v } }))}
          />
        )}
        {showSounds && layer.id === 'keys' && (
          <Select<KeysSound>
            value={sounds.keys}
            options={Object.entries(KEYS_SOUNDS).map(([value, label]) => ({ value: value as KeysSound, label }))}
            onChange={(v) => updateSong((s) => ({ ...s, sounds: { ...s.sounds, keys: v } }))}
          />
        )}
        {showSounds && layer.id === 'lead' && (
          <Select<LeadSound>
            value={sounds.lead}
            options={Object.entries(LEAD_SOUNDS).map(([value, label]) => ({ value: value as LeadSound, label }))}
            onChange={(v) => {
              updateSong((s) => ({ ...s, sounds: { ...s.sounds, lead: v } }));
              markEvent('sound:lead');
            }}
          />
        )}
        {showMixer && layer.id !== 'drums' && (
          <input
            className="mini-vol"
            type="range"
            min={0}
            max={100}
            value={Math.round(vol * 100)}
            title="Volume"
            style={{ ['--pct' as string]: `${vol * 100}%` }}
            onChange={(e) => {
              const v = Number(e.target.value) / 100;
              updateSong((s) => ({ ...s, mix: { ...s.mix, [layer.tracks[0]]: { ...s.mix[layer.tracks[0]], vol: v } } }), `vol-${layer.id}`);
            }}
          />
        )}
        {showMixer && layer.id === 'drums' && (
          <input
            className="mini-vol"
            type="range"
            min={0}
            max={150}
            value={Math.round((mix.kick.vol / 0.9) * 100)}
            title="Drums volume"
            style={{ ['--pct' as string]: `${((mix.kick.vol / 0.9) * 100) / 1.5}%` }}
            onChange={(e) => {
              const f = Number(e.target.value) / 100;
              const base: Record<string, number> = { kick: 0.9, snare: 0.8, rim: 0.6, hat: 0.55, ohat: 0.45, ride: 0.4, shaker: 0.4 };
              updateSong((s) => {
                const m = { ...s.mix };
                for (const t of DRUM_IDS) m[t] = { ...m[t], vol: Math.min(1, base[t] * f) };
                return { ...s, mix: m };
              }, 'vol-drums');
            }}
          />
        )}
      </div>
    </Focus>
  );
}

export function Layers() {
  const visible = useVisible('layers');
  if (!visible) return null;
  return (
    <Focus id="layers" className="layers-wrap">
      <div className="layers">
        {LAYERS.map((l) => (
          <LayerCard key={l.id} layer={l} />
        ))}
      </div>
    </Focus>
  );
}
