// Sound, all of it made up on the spot: short WebAudio tones, no audio files, nothing
// loaded over the network. The context is created on the first user gesture, so the page
// stays silent until the player starts. M toggles mute.

export function createAudio() {
  let context = null;
  let muted = false;

  /** Create the context (or do nothing when the browser has no WebAudio). */
  function ensure() {
    if (context !== null) return;
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      context = new AudioContext();
    } catch {
      context = null;
    }
  }

  /**
   * One tone: `frequency` in Hz, `duration` in seconds, `type` a waveform, `gain` its
   * loudness. The gain falls away exponentially so notes never click at the end.
   */
  function tone(frequency, duration, type, gain) {
    if (context === null || muted) return;
    if (context.state === 'suspended') void context.resume();
    const oscillator = context.createOscillator();
    const amp = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    amp.gain.setValueAtTime(gain, context.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.connect(amp).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
  }

  return {
    ensure,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** A catch: the pitch climbs with the combo, so a long chain sounds like a climb. */
    catch(combo) {
      const base = 520 * 2 ** ((Math.min(combo, 8) - 1) / 12);
      tone(base, 0.12, 'sine', 0.16);
      tone(base * 1.5, 0.1, 'triangle', 0.08);
    },
    sun() {
      tone(880, 0.16, 'sine', 0.18);
      tone(1318, 0.22, 'sine', 0.12);
    },
    nearMiss() {
      tone(1400, 0.06, 'square', 0.05);
    },
    hit() {
      tone(160, 0.3, 'sawtooth', 0.22);
      tone(70, 0.4, 'sine', 0.25);
    },
    wave() {
      tone(392, 0.12, 'triangle', 0.14);
      tone(523, 0.12, 'triangle', 0.14);
      tone(659, 0.2, 'triangle', 0.14);
    },
    over() {
      tone(330, 0.25, 'triangle', 0.16);
      tone(247, 0.25, 'triangle', 0.16);
      tone(165, 0.5, 'triangle', 0.16);
    },
  };
}
