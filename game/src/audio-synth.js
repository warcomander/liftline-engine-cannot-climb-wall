// LIFTLINE sound: synthesized engine, wind and variometer, no audio files.
// The variometer beeps faster as lift rises, exactly like a real glider:
// you can fly the green line with your ears while watching the rotor.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;
  let lastBeep = 0;

  function ensureStarted() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();
    return true;
  }

  function beep(freq, dur, gainValue) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    start() { ensureStarted(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    update(state, timeSec) {
      if (!ctx) return;
      const target = muted ? 0 : 0.018 + state.throttle * 0.05;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(52 + state.throttle * 58, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.09, state.speedKt / 1400), ctx.currentTime, 0.15);
      // Variometer: rising beeps in lift, a low groan in sink.
      if (state.varioFpm > 180) {
        const interval = Math.max(0.16, 0.85 - state.varioFpm / 2200);
        if (timeSec - lastBeep > interval) {
          lastBeep = timeSec;
          beep(620 + Math.min(700, state.varioFpm * 0.42), 0.11, 0.045);
        }
      } else if (state.varioFpm < -520 && timeSec - lastBeep > 0.9) {
        lastBeep = timeSec;
        beep(196, 0.34, 0.04);
      }
    },
    ringChime(combo) { beep(880 + combo * 90, 0.16, 0.06); beep(1320 + combo * 90, 0.2, 0.04); },
    callAlarm() { beep(440, 0.18, 0.06); setTimeout(() => beep(440, 0.18, 0.06), 220); },
    touchdown() { beep(130, 0.4, 0.09); },
  };
}
