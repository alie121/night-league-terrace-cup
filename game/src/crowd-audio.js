// Procedural WebAudio: every sound is synthesised when its event fires,
// so the game ships no audio files. The context is created on the first
// user gesture; until then every call is a silent no-op. Noise comes from
// a seeded generator, like everything else in the game.
import { createRandom } from './random.js';
export function createCrowdAudio() {
  let context = null;
  let master = null;
  let crowdGain = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      crowdGain = context.createGain();
      crowdGain.gain.value = 0.0;
      crowdGain.connect(master);
      startCrowdBed();
      return true;
    } catch {
      return false;
    }
  }

  /** The terrace never goes fully quiet: a low looped murmur under play. */
  function startCrowdBed() {
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    const noise = createRandom(777);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = noise() * 2 - 1;
      last = last * 0.96 + white * 0.04;
      data[i] = last * 0.5;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    source.connect(filter);
    filter.connect(crowdGain);
    source.start();
    crowdGain.gain.setTargetAtTime(0.05, context.currentTime, 0.5);
  }

  function thump(frequency, duration) {
    if (!ensure()) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, context.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * 0.35), context.currentTime + duration);
    gain.gain.setValueAtTime(0.5, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    osc.stop(context.currentTime + duration);
  }

  function whistleBlast(times) {
    if (!ensure()) return;
    for (let i = 0; i < times; i += 1) {
      const start = context.currentTime + i * 0.32;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
      gain.gain.setValueAtTime(0.12, start + 0.22);
      gain.gain.linearRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + 0.3);
    }
  }

  /** A roar: filtered noise swelling up, then falling away over seconds. */
  function roar(seconds) {
    if (!ensure()) return;
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    const noise = createRandom(1234);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = noise() * 2 - 1;
      last = last * 0.9 + white * 0.1;
      const envelope = Math.min(1, (i / context.sampleRate) * 6) * Math.max(0, 1 - i / length);
      data[i] = last * envelope * 1.6;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = context.createGain();
    gain.gain.value = 0.9;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    /** Unlock audio on a gesture (click or key): call from the menu handler. */
    unlock() { ensure(); },
    /** A boot hitting the ball. */
    kick(power) { thump(150 + power * 90, 0.14); },
    /** A shot's heavier thump. */
    shoot() { thump(110, 0.22); },
    /** A pass rolling away, soft and short. */
    pass() { thump(210, 0.08); },
    /** One peep for half-time, three for full-time. */
    whistle(times) { whistleBlast(times); },
    /** The terrace erupts after a goal. */
    cheer() { roar(3.2); },
    /** A near miss draws an "oooh" from the crowd. */
    groan() { roar(1.1); },
    /** Crowd level follows FLOW: the terrace rises when the chain lights. */
    setExcitement(level) {
      if (!context || !crowdGain) return;
      crowdGain.gain.setTargetAtTime(0.04 + level * 0.06, context.currentTime, 0.4);
    },
  };
}
