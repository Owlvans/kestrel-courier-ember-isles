// Synthesised audio: engine growl follows throttle, wind follows airspeed,
// plus chimes and thumps for mission events. No audio files, no network.
// Starts only after a user gesture; silent in ?shot= mode.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windSource = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let enabled = true;

  function ensureStarted() {
    if (ctx || !enabled) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();

    // Engine: two detuned saws through a lowpass, pitch tracks throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const subOsc = ctx.createOscillator();
    subOsc.type = 'square';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    subOsc.connect(engineFilter);
    engineFilter.connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    subOsc.start();
    engineOsc.userData = { subOsc, engineFilter };

    // Wind: looping filtered noise, gain + brightness track airspeed.
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 600;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter).connect(windGain).connect(ctx.destination);
    windSource.start();
  }

  function tone(freqStart, freqEnd, seconds, type = 'sine', volume = 0.16, delay = 0) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noiseBurst(seconds, volume, filterFreq) {
    if (!ctx || muted) return;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  return {
    start: ensureStarted,
    setEnabled(value) { enabled = value; },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    get muted() { return muted; },
    /** Continuous engine + wind, called every frame while flying. */
    update(plane) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const rpm = 52 + plane.throttle * 88 + plane.speedKt * 0.08;
      engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
      engineOsc.userData.subOsc.frequency.setTargetAtTime(rpm / 2, t, 0.08);
      engineOsc.userData.engineFilter.frequency.setTargetAtTime(320 + plane.throttle * 900, t, 0.1);
      engineGain.gain.setTargetAtTime(plane.engineOn ? 0.028 + plane.throttle * 0.055 : 0, t, 0.12);
      windFilter.frequency.setTargetAtTime(380 + plane.speedKt * 7, t, 0.15);
      windGain.gain.setTargetAtTime(Math.min(0.11, Math.max(0, (plane.speedKt - 40)) * 0.0011), t, 0.15);
    },
    silence() {
      if (!ctx) return;
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    },
    ringChime() { tone(880, 880, 0.22, 'sine', 0.18); tone(1318, 1318, 0.34, 'sine', 0.16, 0.09); },
    beaconPing() { tone(1046, 1046, 0.16, 'triangle', 0.18); tone(1568, 1568, 0.3, 'triangle', 0.15, 0.12); },
    dropWhistle() { tone(1500, 420, 0.85, 'sine', 0.1); },
    cargoThump(good) { noiseBurst(0.22, 0.3, 240); if (good) { tone(659, 659, 0.2, 'sine', 0.16, 0.08); tone(988, 988, 0.32, 'sine', 0.16, 0.2); } },
    touchdownThump(hard) { noiseBurst(hard ? 0.4 : 0.18, hard ? 0.5 : 0.26, hard ? 500 : 260); },
    crash() { noiseBurst(0.9, 0.6, 700); tone(160, 38, 0.9, 'sawtooth', 0.2); },
    stallBeep() { tone(1180, 1180, 0.13, 'square', 0.07); },
    gearClunk() { noiseBurst(0.12, 0.22, 380); tone(190, 120, 0.14, 'triangle', 0.12); },
    flapWhir() { noiseBurst(0.3, 0.1, 900); },
    completeFanfare() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, freq, 0.34, 'triangle', 0.17, i * 0.13));
    },
    uiClick() { tone(740, 740, 0.07, 'triangle', 0.1); },
  };
}
