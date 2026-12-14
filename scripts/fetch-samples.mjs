#!/usr/bin/env node
// Downloads the small set of recorded samples Woodshed ships with, trims and
// converts them, and writes public/samples/** plus a manifest the app reads.
//
// Every source is CC0 (public domain). The processed files are committed to
// the repo, so you only need this script to change or rebuild the selection.
//
//   node scripts/fetch-samples.mjs
//
// Requires Node 18+ and ffmpeg on your PATH. Works on Windows, macOS, Linux.

import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'samples');
const TMP = join(tmpdir(), 'woodshed-samples-src');

const SOURCES = {
  drums: {
    name: 'Virtuosity Drums (lofi mic position)',
    authors: 'Versilian Studios and Karoryfer Samples',
    license: 'CC0-1.0',
    homepage: 'https://github.com/sfzinstruments/virtuosity_drums',
    raw: 'https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/master/Samples/',
  },
  bass: {
    name: 'D. Smolken Double Bass (pizzicato)',
    authors: 'Dan Smolken (via sfzinstruments)',
    license: 'CC0-1.0',
    homepage: 'https://github.com/sfzinstruments/dsmolken.double-bass',
    raw: 'https://raw.githubusercontent.com/sfzinstruments/dsmolken.double-bass/master/',
  },
};

// [source path, velocity layer 1=ghost 2=normal 3=accent, round robin]
// `eq` is a light ffmpeg correction for the "lofi" mic position: less boxy
// 400 Hz on the shells, a little more air on the cymbals.
const DRUMS = {
  kick: {
    maxLen: 1.1,
    eq: 'equalizer=f=400:t=q:w=1:g=-4',
    files: [
      ['lofi/kick/lofi_kick_snon_vl2_rr1.flac', 1, 1],
      ['lofi/kick/lofi_kick_snon_vl2_rr2.flac', 1, 2],
      ['lofi/kick/lofi_kick_snon_vl3_rr1.flac', 2, 1],
      ['lofi/kick/lofi_kick_snon_vl3_rr2.flac', 2, 2],
      ['lofi/kick/lofi_kick_snon_vl4_rr1.flac', 3, 1],
      ['lofi/kick/lofi_kick_snon_vl4_rr2.flac', 3, 2],
    ],
  },
  snare: {
    maxLen: 1.0,
    eq: 'equalizer=f=450:t=q:w=1:g=-3,highshelf=f=5000:g=3',
    files: [
      ['lofi/snare/lofi_snare_center_vl6.flac', 1, 1],
      ['lofi/snare/lofi_snare_center_vl9.flac', 1, 2],
      ['lofi/snare/lofi_snare_center_vl22.flac', 2, 1],
      ['lofi/snare/lofi_snare_center_vl25.flac', 2, 2],
      ['lofi/snare/lofi_snare_center_vl33.flac', 3, 1],
      ['lofi/snare/lofi_snare_center_vl36.flac', 3, 2],
    ],
  },
  rim: {
    maxLen: 0.7,
    files: [
      ['lofi/snare/lofi_snare_crossstick_vl4.flac', 1, 1],
      ['lofi/snare/lofi_snare_crossstick_vl10.flac', 2, 1],
      ['lofi/snare/lofi_snare_crossstick_vl15.flac', 3, 1],
    ],
  },
  hat: {
    maxLen: 0.5,
    eq: 'highshelf=f=6000:g=6',
    files: [
      ['lofi/hh/lofi_hh_closed_vl1_rr1.flac', 1, 1],
      ['lofi/hh/lofi_hh_closed_vl1_rr2.flac', 1, 2],
      ['lofi/hh/lofi_hh_closed_vl3_rr1.flac', 2, 1],
      ['lofi/hh/lofi_hh_closed_vl3_rr2.flac', 2, 2],
      ['lofi/hh/lofi_hh_closed_vl4_rr1.flac', 3, 1],
      ['lofi/hh/lofi_hh_closed_vl4_rr2.flac', 3, 2],
    ],
  },
  ohat: {
    maxLen: 1.4,
    eq: 'highshelf=f=6000:g=6',
    files: [
      ['lofi/hh/lofi_hh_half_vl2_rr1.flac', 1, 1],
      ['lofi/hh/lofi_hh_half_vl3_rr1.flac', 2, 1],
      ['lofi/hh/lofi_hh_half_vl4_rr1.flac', 3, 1],
    ],
  },
  ride: {
    maxLen: 2.4,
    eq: 'highshelf=f=6000:g=5',
    files: [
      ['lofi/ride/lofi_ride_ride_vl1_rr1.flac', 1, 1],
      ['lofi/ride/lofi_ride_ride_vl2_rr1.flac', 2, 1],
      ['lofi/ride/lofi_ride_ride_vl3_rr1.flac', 3, 1],
    ],
  },
};

// Pizzicato notes every 3-4 semitones across the bass range. MIDI key centers
// come from the library's own SFZ mapping (C4 = 60).
const BASS_NOTES = [
  ['eb1', 27],
  ['g1', 31],
  ['bb1', 34],
  ['d2', 38],
  ['f2', 41],
  ['a2', 45],
  ['c3', 48],
  ['e3', 52],
  ['g3', 55],
];
const BASS_MAXLEN = 2.0;

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr}`);
  return r;
}

function maxVolume(file, eq = '') {
  const af = eq ? `${eq},volumedetect` : 'volumedetect';
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', af, '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /max_volume:\s*(-?[\d.]+) dB/.exec(r.stderr);
  if (!m) throw new Error(`could not measure ${file}`);
  return Number(m[1]);
}

async function download(url, dest) {
  if (existsSync(dest)) return dest;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  return dest;
}

/** EQ, apply a group gain, trim leading silence, cap the length with a fade, write 16-bit mono FLAC. */
function processFile(src, dest, gainDb, maxLen, eq = '') {
  const fade = Math.min(0.35, maxLen * 0.35);
  const af = [
    ...(eq ? [eq] : []),
    `volume=${gainDb.toFixed(2)}dB`,
    'silenceremove=start_periods=1:start_threshold=-52dB:start_silence=0.002',
    `atrim=0:${maxLen}`,
    `afade=t=out:st=${(maxLen - fade).toFixed(3)}:d=${fade.toFixed(3)}`,
  ].join(',');
  mkdirSync(dirname(dest), { recursive: true });
  ffmpeg(['-y', '-i', src, '-af', af, '-ac', '1', '-ar', '44100', '-sample_fmt', 's16', '-compression_level', '8', dest]);
}

async function main() {
  if (spawnSync('ffmpeg', ['-version']).status !== 0) {
    console.error('ffmpeg was not found on your PATH. Install it (https://ffmpeg.org) and run again.');
    process.exit(1);
  }
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const manifest = { version: 1, sources: SOURCES, drums: {}, bass: [] };

  for (const [id, group] of Object.entries(DRUMS)) {
    const locals = [];
    for (const [path, vel, rr] of group.files) {
      locals.push([await download(SOURCES.drums.raw + path, join(TMP, 'drums', path)), vel, rr, path]);
    }
    // One gain per instrument keeps the velocity layers' natural dynamics.
    const loudest = Math.max(...locals.map(([f]) => maxVolume(f, group.eq)));
    const gain = -1 - loudest;
    manifest.drums[id] = [];
    for (const [file, vel, rr, path] of locals) {
      const name = `drums/${id}_v${vel}_r${rr}.flac`;
      processFile(file, join(OUT, name), gain, group.maxLen, group.eq);
      manifest.drums[id].push({ file: name, vel, rr, source: path });
      process.stdout.write('.');
    }
  }

  const bassLocals = [];
  for (const [note, midi] of BASS_NOTES) {
    for (const [layer, vel] of [
      ['ma', 2],
      ['fa', 3],
    ]) {
      const path = `pizz/pizz_${note}_${layer}.wav`;
      bassLocals.push([await download(SOURCES.bass.raw + path, join(TMP, 'bass', path)), midi, vel, path, note]);
    }
  }
  const loudestBass = Math.max(...bassLocals.map(([f]) => maxVolume(f)));
  for (const [file, midi, vel, path, note] of bassLocals) {
    const name = `bass/pizz_${note}_v${vel}.flac`;
    processFile(file, join(OUT, name), -1 - loudestBass, BASS_MAXLEN);
    manifest.bass.push({ file: name, midi, vel, source: path });
    process.stdout.write('.');
  }

  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  writeFileSync(
    join(OUT, 'LICENSE.md'),
    `# Sample licenses

All audio in this folder was derived (trimmed, lightly equalized, level-matched, converted to FLAC)
from these public-domain (CC0 1.0) libraries by \`scripts/fetch-samples.mjs\`:

${Object.values(SOURCES)
  .map((s) => `- **${s.name}** by ${s.authors}. License: ${s.license}. ${s.homepage}`)
  .join('\n')}

CC0 means no permission or credit is required, but these folks did lovely work
and deserve the thanks. The exact source file for every sample is listed in
\`manifest.json\`.
`,
  );
  console.log(`\nWrote ${manifest.bass.length + Object.values(manifest.drums).flat().length} samples to ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
