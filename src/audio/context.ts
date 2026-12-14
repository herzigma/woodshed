// Imported first by main.tsx, before anything builds an audio node.
import * as Tone from 'tone';

// Woodshed is a sequencer first, so it trades a few milliseconds of latency for
// steady playback. Tone's default ("interactive") asks for the smallest buffer
// the device offers, 10 ms on Windows, and slower machines crackle with it.
// 20 ms doubles the slack there and is still quick enough to play the Stylus.
// (The "balanced" category gave Windows the same 10 ms; "playback" can be far
// longer on a Mac.) For troubleshooting, ?audio=40 asks for 40 ms, and
// ?audio=interactive or ?audio=playback picks a category.
const DEFAULT_SECONDS = 0.02;

function latencyHint(): AudioContextLatencyCategory | number {
  const asked = new URLSearchParams(location.search).get('audio');
  if (asked === 'interactive' || asked === 'balanced' || asked === 'playback') return asked;
  const ms = Number(asked);
  return asked && ms >= 5 && ms <= 500 ? ms / 1000 : DEFAULT_SECONDS;
}

// Tone hands latencyHint straight to the AudioContext, which takes seconds too;
// only Tone's type is narrower.
if (typeof AudioContext !== 'undefined') {
  Tone.setContext(new Tone.Context({ latencyHint: latencyHint() as AudioContextLatencyCategory }), true);
}
