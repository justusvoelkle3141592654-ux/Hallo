// Procedural music and sound effects with the Web Audio API.
// All melodies are original compositions written for this game.

const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function freq(name) {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
  if (!m) return 0;
  const midi = 12 * (+m[2] + 1) + NOTE[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}
const P = (s) => s.replace(/\|/g, ' ').trim().split(/\s+/);

const SONGS = {
  title: {
    bpm: 96,
    tracks: [
      { inst: 'soft', vol: 0.5, p: P('A4 - C5 - F5 - E5 - D5 - C5 - A4 - - - | Bb4 - D5 - G5 - F5 - E5 - D5 - C5 - - - | A4 - C5 - F5 - A5 - G5 - F5 - E5 - D5 - | C5 - - - A4 - - - C5 - - - - - - -') },
      { inst: 'bass', vol: 0.55, p: P('F2 - - - C3 - - - F2 - - - C3 - - - | G2 - - - D3 - - - C3 - - - G2 - - - | F2 - - - C3 - - - D3 - - - A2 - - - | Bb2 - - - C3 - - - F2 - - - - - - -') },
      { inst: 'pad', vol: 0.18, p: P('F4:A4:C5 - - - - - - - - - - - - - - - | G4:Bb4:D5 - - - - - - - C4:E4:G4 - - - - - - - | F4:A4:C5 - - - - - - - D4:F4:A4 - - - - - - - | Bb3:D4:F4 - - - C4:E4:G4 - - - F4:A4:C5 - - - - - - -') },
      { inst: 'drum', vol: 0.4, p: P('k . . . h . . . s . . . h . . h') },
    ],
  },
  meadow: {
    bpm: 132,
    tracks: [
      { inst: 'lead', vol: 0.32, p: P('C5 . E5 G5 A5 - G5 . E5 . C5 . D5 - - . | E5 . G5 C6 B5 - A5 . G5 - E5 . G5 - - . | F5 . A5 C6 B5 - A5 . G5 . E5 . F5 - D5 . | E5 - C5 . D5 - G4 . C5 - - - . . . .') },
      { inst: 'bass', vol: 0.55, p: P('C3 . G3 . C3 . G3 . C3 . G3 . C3 . E3 . | A2 . E3 . A2 . E3 . A2 . E3 . A2 . C3 . | F2 . C3 . F2 . C3 . F2 . C3 . G2 . B2 . | G2 . D3 . G2 . D3 . C3 . G2 . C3 . . .') },
      { inst: 'pluck', vol: 0.16, p: P('C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4 | A3 C4 E4 C4 A3 C4 E4 C4 A3 C4 E4 C4 A3 C4 E4 C4 | F3 A3 C4 A3 F3 A3 C4 A3 G3 B3 D4 B3 G3 B3 D4 B3 | G3 B3 D4 B3 G3 B3 D4 B3 C4 E4 G4 E4 C4 E4 G4 E4') },
      { inst: 'drum', vol: 0.5, p: P('k . h . s . h . k k h . s . h h') },
    ],
  },
  sky: {
    bpm: 118,
    tracks: [
      { inst: 'soft', vol: 0.5, p: P('D5 - G5 - B5 - A5 G5 - - D5 - E5 - - - | C5 - E5 - A5 - G5 F#5 - - D5 - E5 - - - | B4 - D5 - G5 - B5 - C6 - B5 - A5 - G5 - | A5 - - - F#5 - - - G5 - - - - - - -') },
      { inst: 'bass', vol: 0.5, p: P('G2 . . . D3 . . . G2 . . . D3 . . . | C3 . . . G3 . . . C3 . . . G2 . . . | E2 . . . B2 . . . E3 . . . B2 . . . | D3 . . . A2 . . . D3 . . . F#2 . . .') },
      { inst: 'pluck', vol: 0.14, p: P('G4 B4 D5 B4 G4 B4 D5 B4 G4 B4 D5 B4 G4 B4 D5 B4 | C5 E5 G5 E5 C5 E5 G5 E5 C5 E5 G5 E5 C5 E5 G5 E5 | E4 G4 B4 G4 E4 G4 B4 G4 E4 G4 B4 G4 E4 G4 B4 G4 | D4 F#4 A4 F#4 D4 F#4 A4 F#4 D4 F#4 A4 F#4 D4 F#4 A4 F#4') },
      { inst: 'drum', vol: 0.38, p: P('k . . h . . h . s . . h . . h .') },
    ],
  },
  cave: {
    bpm: 92,
    echo: 0.38,
    tracks: [
      { inst: 'bell', vol: 0.42, p: P('A4 . . . C5 . . . E5 . . . D5 . C5 . | B4 . . . . . . . G4 . . . A4 . . . | F4 . . . A4 . . . C5 . . . B4 . A4 . | G#4 . . . . . . . E4 . . . . . . .') },
      { inst: 'bass', vol: 0.5, p: P('A2 - - - - - - - E2 - - - - - - - | G2 - - - - - - - D2 - - - - - - - | F2 - - - - - - - C3 - - - - - - - | E2 - - - - - - - E2 - - - - - - -') },
      { inst: 'pad', vol: 0.12, p: P('A3:C4:E4 - - - - - - - - - - - - - - - | G3:B3:D4 - - - - - - - - - - - - - - - | F3:A3:C4 - - - - - - - - - - - - - - - | E3:G#3:B3 - - - - - - - - - - - - - - -') },
      { inst: 'drum', vol: 0.35, p: P('k . . . . . h . . . s . . . h .') },
    ],
  },
  night: {
    bpm: 108,
    swing: 0.2,
    tracks: [
      { inst: 'soft', vol: 0.45, p: P('D5 . F5 A5 . G5 F5 . E5 . D5 . C5 . A4 . | D5 . F5 A5 . C6 B5 . A5 . G5 . F5 . E5 . | F5 . A5 C6 . B5 A5 . G5 . F5 . E5 . D5 . | E5 . G5 . F5 . E5 . D5 - - - . . . .') },
      { inst: 'bass', vol: 0.55, p: P('D3 . F3 . A3 . C4 . G3 . B3 . D4 . B3 . | D3 . F3 . A3 . C4 . G3 . F3 . E3 . C3 . | Bb2 . D3 . F3 . A3 . A2 . C#3 . E3 . G3 . | D3 . A2 . D3 . F3 . A2 . . . A2 . . .') },
      { inst: 'pad', vol: 0.12, p: P('D4:F4:A4:C5 - - - - - - - G3:B3:D4:F4 - - - - - - - | D4:F4:A4:C5 - - - - - - - G3:B3:D4:F4 - - - - - - - | Bb3:D4:F4:A4 - - - - - - - A3:C#4:E4:G4 - - - - - - - | D4:F4:A4 - - - - - - - A3:C#4:E4 - - - - - - -') },
      { inst: 'drum', vol: 0.42, p: P('k . h . s . h h k . h . s . h .') },
    ],
  },
  snow: {
    bpm: 106,
    tracks: [
      { inst: 'bell', vol: 0.36, p: P('E5 . G#5 . B5 . G#5 . A5 . F#5 . E5 . D#5 . | C#5 . E5 . A5 . G#5 . F#5 . E5 . F#5 - - . | E5 . G#5 . B5 . E6 . D#6 . C#6 . B5 . A5 . | G#5 . F#5 . E5 . D#5 . E5 - - - . . . .') },
      { inst: 'soft', vol: 0.22, p: P('E4 - - - - - - - A4 - - - - - - - | C#5 - - - - - - - B4 - - - - - - - | E4 - - - - - - - A4 - - - - - - - | B4 - - - - - - - E4 - - - - - - -') },
      { inst: 'bass', vol: 0.5, p: P('E2 . . . B2 . . . E3 . . . B2 . . . | A2 . . . E3 . . . A2 . . . E3 . . . | C#3 . . . G#2 . . . C#3 . . . G#2 . . . | B2 . . . F#2 . . . B2 . . . E2 . . .') },
      { inst: 'drum', vol: 0.36, p: P('k . . . h . . . s . . . h . h .') },
    ],
  },
  boss: {
    bpm: 150,
    tracks: [
      { inst: 'lead', vol: 0.3, p: P('E5 . E5 . G5 . E5 . A5 . G5 . F#5 . D5 . | E5 . E5 . G5 . B5 . A#5 . B5 . F#5 - - . | C6 . B5 . A5 . G5 . A5 . G5 . F#5 . E5 . | D#5 . F#5 . B4 . D#5 . E5 - - - . . . .') },
      { inst: 'bass', vol: 0.55, p: P('E2 E2 E3 E2 E2 E2 E3 E2 E2 E2 E3 E2 D2 D2 D3 D2 | C2 C2 C3 C2 C2 C2 C3 C2 B1 B1 B2 B1 B1 B1 B2 B1 | A1 A1 A2 A1 A1 A1 A2 A1 C2 C2 C3 C2 C2 C2 C3 C2 | B1 B1 B2 B1 B1 B1 B2 B1 B1 B1 B2 B1 D#2 D#2 F#2 B1') },
      { inst: 'drum', vol: 0.55, p: P('k . h k s . h . k . h k s . h s') },
    ],
  },
  wonder: {
    bpm: 120,
    echo: 0.33,
    tracks: [
      { inst: 'bell', vol: 0.3, p: P('Bb4 D5 F5 A5 C6 A5 F5 D5 E5 G5 Bb5 D6 C6 Bb5 A5 G5 | C5 E5 G5 Bb5 D6 Bb5 G5 E5 F#5 A5 C6 E6 D6 C6 Bb5 A5') },
      { inst: 'soft', vol: 0.3, p: P('F5 - - - - - - - E5 - - - D5 - - - | G5 - - - - - - - F#5 - - - A5 - - -') },
      { inst: 'pad', vol: 0.14, p: P('Bb3:D4:F4:A4 - - - - - - - - - - - - - - - | C4:E4:G4:Bb4 - - - - - - - - - - - - - - -') },
      { inst: 'bass', vol: 0.45, p: P('Bb2 . . Bb2 . . F2 . Bb2 . . Bb2 . . F2 . | C3 . . C3 . . G2 . C3 . . C3 . . E2 .') },
      { inst: 'drum', vol: 0.45, p: P('k . h h s . h . k k h . s . h o') },
    ],
  },
  disco: {
    bpm: 122,
    tracks: [
      { inst: 'bass', vol: 0.6, p: P('A2 . A3 . A2 A2 . A3 G2 . G3 . G2 G2 . G3 | F2 . F3 . F2 F2 . F3 E2 . E3 . E2 E2 G#2 E3') },
      { inst: 'pluck', vol: 0.22, p: P('A4:C5:E5 . . A4:C5:E5 . . . . G4:B4:D5 . . G4:B4:D5 . . . . | F4:A4:C5 . . F4:A4:C5 . . . . E4:G#4:B4 . . E4:G#4:B4 . . . .') },
      { inst: 'lead', vol: 0.22, p: P('. . E5 . A5 . C6 . B5 . A5 . G5 . E5 . | . . F5 . A5 . C6 . B5 . G#5 . E5 - - .') },
      { inst: 'drum', vol: 0.55, p: P('k . o . s . o . k . o . s . o k') },
    ],
  },
  star: {
    bpm: 160,
    tracks: [
      { inst: 'lead', vol: 0.28, p: P('C5 E5 G5 C6 G5 E5 C5 E5 F5 A5 C6 F6 C6 A5 F5 A5') },
      { inst: 'bass', vol: 0.5, p: P('C3 . C3 . C3 . C3 . F2 . F2 . F2 . F2 .') },
      { inst: 'drum', vol: 0.5, p: P('k h s h k h s h k h s h k h s s') },
    ],
  },
};

const JINGLES = {
  clear: { bpm: 140, tracks: [
    { inst: 'lead', vol: 0.35, p: P('C5 E5 G5 C6 - - G5 C6 E6 - - - - - - -') },
    { inst: 'bass', vol: 0.5, p: P('C3 . . . G2 . . . C3 - - - - - - -') },
    { inst: 'drum', vol: 0.5, p: P('k . . . k . . . s . . . . . . .') },
  ] },
  gameover: { bpm: 84, tracks: [
    { inst: 'soft', vol: 0.5, p: P('G4 - E4 - C4 - - - D4 - B3 - C4 - - -') },
    { inst: 'bass', vol: 0.5, p: P('C3 - - - G2 - - - G2 - - - C2 - - -') },
  ] },
  start: { bpm: 150, tracks: [
    { inst: 'lead', vol: 0.32, p: P('C5 G4 C5 E5 G5 - - .') },
    { inst: 'bass', vol: 0.5, p: P('C3 . . . C3 - - .') },
  ] },
  boss: { bpm: 120, tracks: [
    { inst: 'lead', vol: 0.32, p: P('E4 . G4 . B4 . E5 - - - D#5 - - - - -') },
    { inst: 'bass', vol: 0.5, p: P('E2 - - - - - - - B1 - - - - - - -') },
  ] },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.musicVol = 0.55;
    this.sfxVol = 0.8;
    this.song = null;
    this.songName = null;
    this.timer = null;
    this.paused = false;
    this.stack = [];
  }

  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      } catch {
        return;
      }
      const c = this.ctx;
      this.master = c.createDynamicsCompressor();
      this.master.threshold.value = -14;
      this.master.ratio.value = 4;
      this.master.connect(c.destination);
      this.musicBus = c.createGain();
      this.sfxBus = c.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      // echo send for bells
      this.echo = c.createDelay(1);
      this.echo.delayTime.value = 0.32;
      this.echoFb = c.createGain();
      this.echoFb.gain.value = 0.35;
      this.echoOut = c.createGain();
      this.echoOut.gain.value = 0.0;
      this.echo.connect(this.echoFb);
      this.echoFb.connect(this.echo);
      this.echo.connect(this.echoOut);
      this.echoOut.connect(this.musicBus);
      const len = c.sampleRate * 1;
      this.noise = c.createBuffer(1, len, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolume();
      this.timer = setInterval(() => this.tick(), 25);
      if (this.pendingSong) {
        const name = this.pendingSong;
        this.pendingSong = null;
        this.playMusic(name);
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setVolume(music, sfx) {
    this.musicVol = music;
    this.sfxVol = sfx;
    this.applyVolume();
  }

  applyVolume() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.paused ? this.musicVol * 0.35 : this.musicVol, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.sfxVol, t, 0.02);
  }

  /** Stop all audio processing while the page is hidden. */
  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setPaused(p) {
    this.paused = p;
    this.applyVolume();
  }

  // ---------------------------------------------------------------- music
  playMusic(name, opts = {}) {
    if (!this.ctx) {
      this.pendingSong = name;
      return;
    }
    if (this.songName === name && !opts.restart) return;
    this.fadeOutSong();
    const def = SONGS[name];
    this.songName = name;
    if (!def) return;
    this.startSong(def, true);
  }

  startSong(def, loop) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(1, c.currentTime, 0.08);
    g.connect(this.musicBus);
    this.echoOut.gain.setTargetAtTime(def.echo || 0, c.currentTime, 0.1);
    this.song = { def, gain: g, step: 0, next: c.currentTime + 0.06, loop, done: false };
    return this.song;
  }

  fadeOutSong() {
    if (!this.song) return;
    const s = this.song;
    const t = this.ctx.currentTime;
    s.gain.gain.cancelScheduledValues(t);
    s.gain.gain.setTargetAtTime(0, t, 0.12);
    setTimeout(() => s.gain.disconnect(), 1200);
    this.song = null;
  }

  stopMusic() {
    if (this.ctx) this.fadeOutSong();
    this.songName = null;
  }

  /** Play a one-shot jingle, then optionally go back to a song. */
  jingle(name, then) {
    if (!this.ctx) {
      if (then) this.pendingSong = then;
      return;
    }
    this.fadeOutSong();
    this.songName = null;
    const s = this.startSong(JINGLES[name], false);
    s.then = then;
  }

  tick() {
    const c = this.ctx;
    if (!c || !this.song) return;
    const s = this.song;
    const def = s.def;
    const stepDur = 60 / def.bpm / 4;
    const len = Math.max(...def.tracks.map((t) => t.p.length));
    while (s.next < c.currentTime + 0.14) {
      if (!s.loop && s.step >= len) {
        if (!s.done) {
          s.done = true;
          const then = s.then;
          setTimeout(() => {
            if (this.song === s) {
              this.song = null;
              if (then) this.playMusic(then);
            }
          }, 600);
        }
        return;
      }
      const swing = def.swing && s.step % 2 === 1 ? def.swing * stepDur : 0;
      for (const tr of def.tracks) {
        const tok = tr.p[s.step % tr.p.length];
        if (tok === '.' || tok === '-') continue;
        let n = 1;
        while (tr.p[(s.step + n) % tr.p.length] === '-' && n < tr.p.length) n++;
        const time = s.next + swing;
        if (tr.inst === 'drum') this.drum(tok, time, tr.vol, s.gain);
        else for (const note of tok.split(':')) this.note(tr.inst, freq(note), time, n * stepDur, tr.vol, s.gain);
      }
      s.next += stepDur;
      s.step++;
    }
  }

  note(inst, f, t, dur, vol, dest) {
    if (!f) return;
    const c = this.ctx;
    const g = c.createGain();
    g.connect(dest);
    const o = c.createOscillator();
    let end = t + dur;
    if (inst === 'lead') {
      o.type = 'square';
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      o.connect(lp);
      lp.connect(g);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * 0.5, t + 0.006);
      g.gain.setTargetAtTime(vol * 0.32, t + 0.02, 0.08);
      g.gain.setTargetAtTime(0, end - 0.02, 0.03);
      end += 0.15;
    } else if (inst === 'soft') {
      o.type = 'triangle';
      o.connect(g);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.setTargetAtTime(vol * 0.7, t + 0.05, 0.1);
      g.gain.setTargetAtTime(0, end - 0.02, 0.05);
      end += 0.25;
      const vib = c.createOscillator();
      const vg = c.createGain();
      vib.frequency.value = 5.5;
      vg.gain.value = f * 0.006;
      vib.connect(vg);
      vg.connect(o.frequency);
      vib.start(t + 0.12);
      vib.stop(end);
    } else if (inst === 'bell') {
      o.type = 'sine';
      o.connect(g);
      const o2 = c.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = f * 2.01;
      const g2 = c.createGain();
      g2.gain.value = 0.25;
      o2.connect(g2);
      g2.connect(g);
      o2.start(t);
      o2.stop(t + 1.4);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
      end = t + 1.4;
      if (this.echo) {
        const send = c.createGain();
        send.gain.value = 0.6;
        g.connect(send);
        send.connect(this.echo);
      }
    } else if (inst === 'bass') {
      o.type = 'triangle';
      const o2 = c.createOscillator();
      o2.type = 'square';
      o2.frequency.value = f;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 700;
      const g2 = c.createGain();
      g2.gain.value = 0.18;
      o2.connect(g2);
      g2.connect(lp);
      o.connect(lp);
      lp.connect(g);
      o2.start(t);
      o2.stop(end + 0.1);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.setTargetAtTime(vol * 0.6, t + 0.03, 0.12);
      g.gain.setTargetAtTime(0, end - 0.03, 0.03);
      end += 0.1;
    } else if (inst === 'pluck') {
      o.type = 'sawtooth';
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, t);
      lp.frequency.exponentialRampToValueAtTime(500, t + 0.25);
      o.connect(lp);
      lp.connect(g);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.18, Math.min(dur, 0.4)));
      end = t + 0.45;
    } else if (inst === 'pad') {
      o.type = 'sawtooth';
      const o2 = c.createOscillator();
      o2.type = 'sawtooth';
      o2.frequency.value = f * 1.006;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1100;
      o.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      o2.start(t);
      o2.stop(end + 0.5);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.25);
      g.gain.setTargetAtTime(0, end - 0.05, 0.2);
      end += 0.6;
    }
    o.frequency.value = f;
    o.start(t);
    o.stop(end);
  }

  drum(tok, t, vol, dest) {
    const c = this.ctx;
    if (tok === 'k') {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(vol * 1.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 0.2);
    } else if (tok === 's') {
      this.noiseHit(t, 0.13, 'bandpass', 1800, vol * 0.55, dest);
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(190, t);
      g.gain.setValueAtTime(vol * 0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 0.1);
    } else if (tok === 'h') this.noiseHit(t, 0.035, 'highpass', 7000, vol * 0.25, dest);
    else if (tok === 'o') this.noiseHit(t, 0.16, 'highpass', 6500, vol * 0.22, dest);
  }

  noiseHit(t, dur, type, f, vol, dest) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const flt = c.createBiquadFilter();
    flt.type = type;
    flt.frequency.value = f;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  // ---------------------------------------------------------------- sfx
  tone(type, f0, f1, dur, vol, delay = 0, curve = 'exp') {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    else o.frequency.linearRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  arp(type, notes, step, vol, dur = 0.12) {
    notes.forEach((n, i) => {
      const f = freq(n);
      this.tone(type, f, f, dur, vol, i * step, 'lin');
    });
  }

  sfx(name) {
    if (!this.ctx || this.sfxVol <= 0) return;
    const c = this.ctx;
    const t = c.currentTime;
    switch (name) {
      case 'jump': this.tone('square', 280, 620, 0.13, 0.12); break;
      case 'jumpBig': this.tone('square', 200, 480, 0.15, 0.13); break;
      case 'airjump': this.tone('triangle', 500, 1100, 0.14, 0.2); break;
      case 'puff': this.noiseHit(t, 0.25, 'bandpass', 1200, 0.25, this.sfxBus); this.tone('sine', 600, 900, 0.2, 0.1); break;
      case 'walljump': this.tone('square', 350, 750, 0.1, 0.11); break;
      case 'coin': this.tone('square', 988, 988, 0.06, 0.09); this.tone('square', 1319, 1319, 0.28, 0.09, 0.06); break;
      case 'wcoin': this.tone('triangle', 1568, 1568, 0.06, 0.15); this.tone('triangle', 2093, 2093, 0.25, 0.15, 0.06); break;
      case 'stomp': this.tone('square', 420, 90, 0.12, 0.18); this.noiseHit(t, 0.06, 'lowpass', 1500, 0.2, this.sfxBus); break;
      case 'kick': this.tone('square', 200, 500, 0.08, 0.15); break;
      case 'bump': this.tone('square', 160, 110, 0.09, 0.16); break;
      case 'clunk': this.tone('triangle', 120, 70, 0.1, 0.25); break;
      case 'break': this.noiseHit(t, 0.28, 'bandpass', 900, 0.45, this.sfxBus); this.tone('square', 220, 60, 0.18, 0.1); break;
      case 'item': this.arp('triangle', ['G4', 'C5', 'E5', 'G5'], 0.05, 0.18, 0.1); break;
      case 'powerup': this.arp('triangle', ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'], 0.045, 0.2, 0.12); break;
      case 'powerdown': this.arp('square', ['G4', 'E4', 'C4', 'G3'], 0.07, 0.12, 0.12); break;
      case 'die': this.arp('square', ['B4', 'F5', 'F5', 'F5', 'E5', 'D5', 'C5'], 0.11, 0.12, 0.14); break;
      case 'spring': this.tone('sine', 180, 900, 0.32, 0.3); this.tone('sine', 240, 1200, 0.25, 0.12, 0.05); break;
      case 'throw': this.noiseHit(t, 0.12, 'bandpass', 2500, 0.2, this.sfxBus); this.tone('square', 700, 400, 0.07, 0.07); break;
      case 'pop': this.tone('sine', 900, 300, 0.08, 0.18); break;
      case 'pound': this.tone('sine', 110, 35, 0.3, 0.6); this.noiseHit(t, 0.2, 'lowpass', 700, 0.5, this.sfxBus); break;
      case 'poundStart': this.tone('triangle', 400, 900, 0.18, 0.12); break;
      case 'checkpoint': this.arp('triangle', ['C6', 'G6', 'C7'], 0.08, 0.18, 0.3); break;
      case 'life': this.arp('square', ['E5', 'G5', 'E6', 'C6', 'D6', 'G6'], 0.085, 0.1, 0.12); break;
      case 'bigcoin': this.arp('triangle', ['C6', 'E6', 'G6', 'C7', 'E7'], 0.06, 0.2, 0.25); break;
      case 'stone': this.arp('sine', ['E6', 'B6', 'E7', 'G#6', 'B6', 'E7'], 0.07, 0.25, 0.4); break;
      case 'wonder': {
        this.arp('sine', ['C5', 'E5', 'G5', 'B5', 'D6', 'F#6', 'A6', 'C7'], 0.06, 0.2, 0.5);
        this.noiseHit(t, 1.2, 'bandpass', 3000, 0.12, this.sfxBus);
        break;
      }
      case 'stoneAppear': this.arp('sine', ['A6', 'E7'], 0.1, 0.15, 0.3); break;
      case 'bark': this.bark(0); this.bark(0.16); break;
      case 'whine': this.tone('sawtooth', 900, 400, 0.4, 0.08); break;
      case 'spray': this.noiseHit(t, 0.2, 'highpass', 3000, 0.2, this.sfxBus); break;
      case 'splash': this.noiseHit(t, 0.5, 'lowpass', 1200, 0.5, this.sfxBus); break;
      case 'splashSmall': this.noiseHit(t, 0.12, 'lowpass', 2000, 0.15, this.sfxBus); break;
      case 'chirp': this.tone('sine', 2400, 3400, 0.07, 0.07); this.tone('sine', 2600, 3800, 0.07, 0.07, 0.1); break;
      case 'meow': this.meow(); break;
      case 'menu': this.tone('triangle', 660, 660, 0.05, 0.12); break;
      case 'select': this.tone('triangle', 880, 1320, 0.09, 0.15); break;
      case 'back': this.tone('triangle', 660, 440, 0.08, 0.12); break;
      case 'pause': this.arp('triangle', ['E6', 'B5'], 0.07, 0.15, 0.08); break;
      case 'bubble': this.tone('sine', 300, 900, 0.5, 0.2); break;
      case 'tunnel': this.tone('triangle', 700, 150, 0.35, 0.18); break;
      case 'bossHit': this.tone('square', 300, 50, 0.4, 0.25); this.noiseHit(t, 0.3, 'lowpass', 900, 0.5, this.sfxBus); break;
      case 'steam': this.noiseHit(t, 0.9, 'highpass', 2000, 0.25, this.sfxBus); break;
      case 'shoot': this.tone('sawtooth', 300, 120, 0.2, 0.12); break;
      case 'poof': this.noiseHit(t, 0.2, 'lowpass', 1500, 0.25, this.sfxBus); break;
      case 'shrink': this.arp('triangle', ['C7', 'G6', 'E6', 'C6'], 0.05, 0.15, 0.1); break;
      case 'goal': this.arp('square', ['G5', 'C6', 'E6', 'G6'], 0.08, 0.1, 0.2); break;
      case 'land': this.noiseHit(t, 0.07, 'lowpass', 600, 0.25, this.sfxBus); break;
    }
  }

  bark(delay) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(240, t + 0.12);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.16);
  }

  meow() {
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520, t);
    o.frequency.linearRampToValueAtTime(820, t + 0.16);
    o.frequency.linearRampToValueAtTime(560, t + 0.45);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4;
    bp.frequency.setValueAtTime(700, t);
    bp.frequency.linearRampToValueAtTime(1600, t + 0.18);
    bp.frequency.linearRampToValueAtTime(900, t + 0.45);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.4, t + 0.04);
    g.gain.setTargetAtTime(0, t + 0.32, 0.06);
    o.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.6);
  }

  /** Map simulation events to sounds. */
  handle(ev) {
    switch (ev.type) {
      case 'jump': this.sfx(ev.big ? 'jumpBig' : 'jump'); break;
      case 'airjump': this.sfx('airjump'); break;
      case 'puff': this.sfx('puff'); break;
      case 'walljump': this.sfx('walljump'); break;
      case 'coin': this.sfx(ev.wonder ? 'wcoin' : 'coin'); break;
      case 'popCoin': this.sfx('coin'); break;
      case 'stomp': this.sfx('stomp'); break;
      case 'enemyDie': this.sfx('kick'); break;
      case 'kick': this.sfx('kick'); break;
      case 'bump': this.sfx('bump'); break;
      case 'clunk': this.sfx('clunk'); break;
      case 'break': this.sfx('break'); break;
      case 'itemSpawn': this.sfx('item'); break;
      case 'powerup': this.sfx('powerup'); break;
      case 'powerdown': this.sfx('powerdown'); break;
      case 'die':
        // in multiplayer a single cat floats back in a bubble: the music goes on
        if (ev.wipe === false) this.sfx('powerdown');
        else {
          this.stopMusic();
          this.sfx('die');
        }
        break;
      case 'spring': this.sfx('spring'); break;
      case 'throw': this.sfx('throw'); break;
      case 'yarnPop': this.sfx('pop'); break;
      case 'pound': this.sfx('pound'); break;
      case 'poundStart': this.sfx('poundStart'); break;
      case 'checkpoint': this.sfx('checkpoint'); break;
      case 'life': this.sfx('life'); break;
      case 'bigcoin': this.sfx('bigcoin'); break;
      case 'stone': this.sfx('stone'); break;
      case 'stoneAppear': this.sfx('stoneAppear'); break;
      case 'wonderStart': this.sfx('wonder'); this.playMusic(ev.wonder === 'disco' ? 'disco' : 'wonder'); break;
      case 'bark': this.sfx('bark'); break;
      case 'whine': this.sfx('whine'); break;
      case 'spray': this.sfx('spray'); break;
      case 'splash': this.sfx('splash'); break;
      case 'splashSmall': this.sfx('splashSmall'); break;
      case 'chirp': this.sfx('chirp'); break;
      case 'bubble': this.sfx('bubble'); break;
      case 'bubblePop': this.sfx('pop'); break;
      case 'tunnel': this.sfx('tunnel'); break;
      case 'bossHit': this.sfx('bossHit'); break;
      case 'steam': this.sfx('steam'); break;
      case 'shoot': this.sfx('shoot'); break;
      case 'poof': this.sfx('poof'); break;
      case 'shrink': this.sfx('shrink'); break;
      case 'goal':
        if (ev.first !== false) this.stopMusic();
        this.sfx('goal');
        break;
      case 'clear': this.sfx('meow'); this.jingle('clear'); break;
      case 'land': if (ev.strength > 14) this.sfx('land'); break;
      case 'star': this.sfx('powerup'); this.playMusic('star'); break;
      case 'bossStart': this.jingle('boss', 'boss'); break;
    }
  }
}
