// Garden sounds, all synthesized: water droplets, a soft thump for planting,
// a coin chime for harvests, a rising arpeggio for perfect picks, pest buzzes
// and crow caws, under a gentle marimba-style loop.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let step = 0;

  function ensure() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.45;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, duration, type, volume, slideTo, delay) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noise(duration, volume, cutoff, delay) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime + (delay || 0);
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoff, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(now);
  }

  const MELODY = [392, 440, 523.25, 587.33, 523.25, 440, 349.23, 392, 329.63, 392, 440, 392, 293.66, 329.63, 392, 0];
  const BASSLINE = [130.81, 0, 98, 0, 110, 0, 98, 0, 87.31, 0, 98, 0, 130.81, 0, 98, 0];

  function musicStep() {
    if (muted || ctx === null) return;
    const note = MELODY[step % 16];
    if (note > 0) tone(note, 0.34, 'sine', 0.07);
    const bass = BASSLINE[step % 16];
    if (bass > 0) tone(bass, 0.4, 'triangle', 0.09);
    step += 1;
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      step = 0;
      musicTimer = window.setInterval(musicStep, 240);
    },
    stopMusic() {
      if (musicTimer !== null) window.clearInterval(musicTimer);
      musicTimer = null;
    },
    plant() {
      tone(180, 0.12, 'sine', 0.16, 90);
      noise(0.08, 0.08, 700);
    },
    water() {
      noise(0.22, 0.1, 2400);
      tone(900 + Math.random() * 300, 0.09, 'sine', 0.05, 500);
    },
    refill() {
      tone(520, 0.1, 'sine', 0.1, 780);
      tone(780, 0.14, 'sine', 0.09, 1040, 0.09);
    },
    harvest() {
      tone(784, 0.09, 'triangle', 0.13);
      tone(1047, 0.16, 'triangle', 0.11, null, 0.07);
    },
    perfect() {
      tone(659, 0.09, 'sine', 0.13);
      tone(880, 0.09, 'sine', 0.13, null, 0.07);
      tone(1175, 0.09, 'sine', 0.13, null, 0.14);
      tone(1568, 0.22, 'sine', 0.12, null, 0.21);
    },
    spray() {
      noise(0.18, 0.12, 3400);
    },
    pestDown() {
      tone(240, 0.1, 'square', 0.07, 90);
    },
    pestEat() {
      tone(150, 0.08, 'sawtooth', 0.05, 110);
    },
    crow() {
      tone(620, 0.14, 'sawtooth', 0.09, 380);
      tone(620, 0.12, 'sawtooth', 0.08, 340, 0.18);
    },
    wilt() {
      tone(330, 0.3, 'triangle', 0.12, 165);
    },
    heartLost() {
      tone(262, 0.25, 'triangle', 0.14, 196);
      tone(196, 0.4, 'triangle', 0.12, 147, 0.22);
    },
    dayStart() {
      tone(523, 0.12, 'sine', 0.11);
      tone(784, 0.2, 'sine', 0.11, null, 0.1);
    },
    seasonStart() {
      tone(440, 0.14, 'triangle', 0.12);
      tone(554, 0.14, 'triangle', 0.12, null, 0.12);
      tone(659, 0.24, 'triangle', 0.12, null, 0.24);
    },
    buy() {
      tone(988, 0.07, 'square', 0.07);
      tone(1319, 0.12, 'square', 0.06, null, 0.06);
    },
    denied() {
      tone(196, 0.14, 'square', 0.08, 147);
    },
    gameOver() {
      tone(392, 0.3, 'triangle', 0.13, 370);
      tone(330, 0.3, 'triangle', 0.13, 311, 0.28);
      tone(262, 0.55, 'triangle', 0.13, 247, 0.56);
    },
  };
}
