/**
 * RETRO TECH CLINIC: AKIHABARA '95
 * Audio Engine:
 *  - Plays assets/workshop.mid in seamless loop at 20% volume (0.20)
 *    using WebAudioTinySynth, with automatic base64 fallback (file:// safe)
 *    and a built-in pure Web Audio SMF MIDI synthesizer fallback if CDN is blocked.
 *  - Procedural Web Audio SFX: screw clack, chip click-zap, 7 bespoke device boot
 *    sequences (Game Boy ba-ding, Walkman City Pop synth, Tamagotchi egg chirps,
 *    Mini 4WD screaming electric motor, Controller chime, Gadget beep, Akihabara Synth),
 *    and cartoon short-circuit (BZZT + BOING spring + purple smoke fizzle).
 */

(function () {
  'use strict';

  function base64ToArrayBuffer(b64) {
    const binary = atob(b64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  /**
   * Minimal pure Web Audio Standard MIDI File (Format 0/1) synth fallback
   * Used ONLY if WebAudioTinySynth CDN script failed to load.
   */
  class FallbackMidiPlayer {
    constructor(audioCtx) {
      this.ctx = audioCtx;
      this.events = [];
      this.durationSec = 10;
      this.isPlaying = false;
      this.volume = 0.07;
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.timer = null;
      this.startTime = 0;
      this.cursor = 0;
    }

    setVolume(v) {
      this.volume = v;
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04);
      }
    }

    loadBuffer(arrayBuffer) {
      const view = new DataView(arrayBuffer);
      let pos = 0;
      const readStr = (n) => {
        let s = '';
        for (let i = 0; i < n; i++) s += String.fromCharCode(view.getUint8(pos++));
        return s;
      };
      const readU32 = () => { const v = view.getUint32(pos); pos += 4; return v; };
      const readU16 = () => { const v = view.getUint16(pos); pos += 2; return v; };
      const readVarLen = () => {
        let val = 0;
        while (pos < view.byteLength) {
          const b = view.getUint8(pos++);
          val = (val << 7) | (b & 0x7f);
          if (!(b & 0x80)) break;
        }
        return val;
      };

      if (readStr(4) !== 'MThd') return;
      readU32(); // header len
      readU16(); // format
      const numTracks = readU16();
      const division = readU16();
      const rawEvents = [];
      const tempos = [{ tick: 0, usPerBeat: 500000 }];

      for (let t = 0; t < numTracks; t++) {
        if (pos + 8 > view.byteLength) break;
        const id = readStr(4);
        const len = readU32();
        const end = Math.min(pos + len, view.byteLength);
        if (id !== 'MTrk') { pos = end; continue; }

        let tick = 0;
        let runningStatus = 0;
        while (pos < end) {
          tick += readVarLen();
          if (pos >= end) break;
          let status = view.getUint8(pos);
          if (status & 0x80) {
            pos++;
            if (status < 0xf0) runningStatus = status;
          } else {
            status = runningStatus;
          }

          if (status === 0xff) {
            const metaType = view.getUint8(pos++);
            const mLen = readVarLen();
            if (metaType === 0x51 && mLen === 3) {
              const us = (view.getUint8(pos) << 16) | (view.getUint8(pos + 1) << 8) | view.getUint8(pos + 2);
              tempos.push({ tick, usPerBeat: us });
            }
            pos += mLen;
          } else if (status === 0xf0 || status === 0xf7) {
            const sLen = readVarLen();
            pos += sLen;
          } else {
            const type = status & 0xf0;
            const ch = status & 0x0f;
            if (type === 0x90 || type === 0x80) {
              const note = view.getUint8(pos++);
              const vel = view.getUint8(pos++);
              if (type === 0x90 && vel > 0 && ch !== 9) {
                rawEvents.push({ tick, ch, note, vel });
              }
            } else if (type === 0xc0 || type === 0xd0) {
              pos += 1;
            } else {
              pos += 2;
            }
          }
        }
        pos = end;
      }

      tempos.sort((a, b) => a.tick - b.tick);
      rawEvents.sort((a, b) => a.tick - b.tick);

      const tickToSec = (targetTick) => {
        let sec = 0;
        let lastTick = 0;
        let usPerBeat = 500000;
        for (let i = 0; i < tempos.length; i++) {
          if (tempos[i].tick >= targetTick) break;
          sec += ((tempos[i].tick - lastTick) / division) * (usPerBeat / 1e6);
          lastTick = tempos[i].tick;
          usPerBeat = tempos[i].usPerBeat;
        }
        sec += ((targetTick - lastTick) / division) * (usPerBeat / 1e6);
        return sec;
      };

      this.events = rawEvents.map((e) => ({
        time: tickToSec(e.tick),
        ch: e.ch,
        note: e.note,
        vel: e.vel / 127
      }));

      this.durationSec = this.events.length
        ? this.events[this.events.length - 1].time + 1.2
        : 10;
    }

    play() {
      if (this.isPlaying || !this.events.length) return;
      this.isPlaying = true;
      this.startTime = this.ctx.currentTime + 0.05;
      this.cursor = 0;

      const schedule = () => {
        if (!this.isPlaying) return;
        const now = this.ctx.currentTime;
        const elapsed = now - this.startTime;

        if (elapsed >= this.durationSec) {
          this.startTime = now + 0.05;
          this.cursor = 0;
        }

        const lookAhead = elapsed + 0.22;
        while (this.cursor < this.events.length && this.events[this.cursor].time <= lookAhead) {
          const ev = this.events[this.cursor++];
          const t = this.startTime + ev.time;
          if (t >= now - 0.05) {
            this.triggerNote(ev.note, ev.vel, ev.ch, Math.max(t, now));
          }
        }
        this.timer = setTimeout(schedule, 80);
      };
      schedule();
    }

    triggerNote(midiNote, vel, ch, when) {
      const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = ch % 3 === 0 ? 'triangle' : (ch % 3 === 1 ? 'sine' : 'square');
      osc.frequency.setValueAtTime(freq, when);
      const peak = Math.min(0.14, vel * (osc.type === 'square' ? 0.06 : 0.12));
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(peak, when + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(when);
      osc.stop(when + 0.36);
    }

    stop() {
      this.isPlaying = false;
      if (this.timer) clearTimeout(this.timer);
    }
  }

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.sfxGain = null;
      this.bgmSynth = null;
      this.fallbackMidi = null;
      this.bgmLoaded = false;
      this.bgmStarted = false;
      this.bgmLoading = false;
      this.bgmVolume = 0.07; // Soft background level (~ -23 dB) for dense 16-track MIDI
      this.bgmMuted = false;
      this.sfxMuted = false;
      this.midiArrayBuffer = null;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.sfxGain = this.ctx.createGain();
          this.sfxGain.gain.value = 0.85;
          this.sfxGain.connect(this.ctx.destination);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      this._initBgm();
    }

    _initBgm() {
      if (this.bgmLoading || this.bgmLoaded) {
        this.ensureBgmPlaying();
        return;
      }
      this.bgmLoading = true;

      const loadMidiBuffer = () => {
        if (this.midiArrayBuffer) return Promise.resolve(this.midiArrayBuffer);
        return fetch('assets/workshop.mid')
          .then((res) => {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.arrayBuffer();
          })
          .catch(() => {
            if (window.WORKSHOP_MIDI_B64) {
              return base64ToArrayBuffer(window.WORKSHOP_MIDI_B64);
            }
            throw new Error('No workshop.mid available');
          })
          .then((buf) => {
            this.midiArrayBuffer = buf;
            return buf;
          });
      };

      loadMidiBuffer()
        .then((buf) => {
          if (typeof window.WebAudioTinySynth === 'function') {
            try {
              this.bgmSynth = new window.WebAudioTinySynth({ voices: 64, quality: 1 });
              this.bgmSynth.setLoop(1);
              this.bgmSynth.setMasterVol(this.bgmMuted ? 0 : this.bgmVolume);
              this.bgmSynth.loadMIDI(buf);
              this.bgmLoaded = true;
              this.ensureBgmPlaying();
              return;
            } catch (e) {
              console.warn('WebAudioTinySynth init failed, using fallback:', e);
            }
          }
          // Fallback pure Web Audio MIDI player
          if (this.ctx) {
            this.fallbackMidi = new FallbackMidiPlayer(this.ctx);
            this.fallbackMidi.setVolume(this.bgmMuted ? 0 : this.bgmVolume);
            this.fallbackMidi.loadBuffer(buf);
            this.bgmLoaded = true;
            this.ensureBgmPlaying();
          }
        })
        .catch((err) => {
          this.bgmLoading = false;
          console.warn('MIDI load skipped:', err);
        });
    }

    ensureBgmPlaying() {
      if (this.bgmSynth) {
        try {
          const mCtx = this.bgmSynth.getAudioContext && this.bgmSynth.getAudioContext();
          if (mCtx && mCtx.state === 'suspended') {
            mCtx.resume().catch(() => {});
          }
          const targetVol = this.bgmMuted ? 0 : this.bgmVolume;
          this.bgmSynth.setMasterVol(targetVol);
          if (this.bgmLoaded) {
            const st = this.bgmSynth.getPlayStatus ? this.bgmSynth.getPlayStatus() : { play: 0 };
            if (!st.play || !this.bgmStarted) {
              this.bgmSynth.playMIDI();
              this.bgmStarted = true;
              this.bgmSynth.setMasterVol(targetVol);
            }
          }
          if (this.bgmSynth.out && this.bgmSynth.out.gain) {
            this.bgmSynth.out.gain.value = targetVol;
          }
        } catch (e) {}
      } else if (this.fallbackMidi && this.bgmLoaded) {
        this.fallbackMidi.setVolume(this.bgmMuted ? 0 : this.bgmVolume);
        if (!this.bgmStarted) {
          this.fallbackMidi.play();
          this.bgmStarted = true;
        }
      }
    }

    toggleBgmMute() {
      this.bgmMuted = !this.bgmMuted;
      this.init();
      const targetVol = this.bgmMuted ? 0 : this.bgmVolume;
      if (this.bgmSynth) {
        this.bgmSynth.setMasterVol(targetVol);
      }
      if (this.fallbackMidi) {
        this.fallbackMidi.setVolume(targetVol);
      }
      return this.bgmMuted;
    }

    toggleSfxMute() {
      this.sfxMuted = !this.sfxMuted;
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(this.sfxMuted ? 0 : 0.85, this.ctx.currentTime, 0.02);
      }
      return this.sfxMuted;
    }

    // =========================================================================
    // LOW-LEVEL SYNTH HELPERS
    // =========================================================================
    _ready() {
      if (this.sfxMuted) return false;
      this.init();
      return !!(this.ctx && this.sfxGain);
    }

    _tone(freq, type, duration, gainVal, delay = 0, slideToFreq = null) {
      if (!this._ready()) return;
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideToFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), t0 + duration);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gainVal, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    }

    _noise(duration, gainVal, delay = 0, filterType = 'bandpass', freq = 1800, q = 1.4) {
      if (!this._ready()) return;
      const t0 = this.ctx.currentTime + delay;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.max(1, Math.floor(sampleRate * duration));
      const buf = this.ctx.createBuffer(1, length, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, t0);
      filter.Q.setValueAtTime(q, t0);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainVal, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(t0);
      src.stop(t0 + duration + 0.02);
    }

    // =========================================================================
    // WORKBENCH TACTILE SFX
    // =========================================================================
    playDeviceSlide() {
      if (!this._ready()) return;
      this._noise(0.18, 0.10, 0, 'lowpass', 720, 0.9);
      this._tone(110, 'triangle', 0.14, 0.16, 0.09, 58);
    }

    playScrewClack() {
      if (!this._ready()) return;
      // Metallic Phillips screw spin + crisp plastic back-cover *clack!*
      this._noise(0.05, 0.14, 0.00, 'highpass', 3200, 2.0);
      this._tone(1420, 'square', 0.035, 0.07, 0.02, 920);
      this._tone(1680, 'square', 0.035, 0.07, 0.065, 1180);
      // Latch pop
      this._noise(0.08, 0.24, 0.11, 'bandpass', 1500, 1.5);
      this._tone(440, 'triangle', 0.09, 0.20, 0.11, 210);
      this._tone(880, 'sine', 0.12, 0.08, 0.14, 1320);
    }

    playChipHover() {
      if (!this._ready()) return;
      this._tone(1180, 'sine', 0.035, 0.04, 0, 1480);
    }

    playChipSnap() {
      if (!this._ready()) return;
      // Crisp DIP pin *CLICK* + hot soldering iron *ZAP!*
      this._tone(980, 'square', 0.04, 0.12, 0, 320);
      this._noise(0.045, 0.20, 0.01, 'highpass', 4200, 2.5);
      // Solder zap sizzle
      this._noise(0.16, 0.18, 0.04, 'bandpass', 5400, 1.8);
      this._tone(1950, 'sawtooth', 0.08, 0.07, 0.04, 720);
    }

    // =========================================================================
    // SIGNATURE CATEGORY BOOT SEQUENCES
    // =========================================================================
    playDeviceBoot(bootTheme) {
      if (!this._ready()) return;
      switch (bootTheme) {
        case 'handheld':
          this.playBootHandheld();
          break;
        case 'audio':
          this.playBootAudio();
          break;
        case 'vpet':
          this.playBootVpet();
          break;
        case 'racer':
          this.playBootRacer();
          break;
        case 'controller':
          this.playBootController();
          break;
        case 'gadget':
          this.playBootGadget();
          break;
        case 'synth':
          this.playBootSynth();
          break;
        default:
          this.playBootHandheld();
      }
    }

    // Classic Game Boy descending/ascending coin square-wave *ba-DING!*
    playBootHandheld() {
      this._tone(1046.5, 'square', 0.11, 0.16, 0.05); // C6
      this._tone(2093.0, 'square', 0.62, 0.15, 0.15); // C7 crystalline ba-DING!
      this._tone(2093.0, 'triangle', 0.68, 0.12, 0.15);
      this._tone(3136.0, 'sine', 0.42, 0.06, 0.16);   // harmonic sparkle
    }

    // Walkman / Discman / MiniDisc: tape door snap + crisp 2-second 90s City Pop synth riff!
    playBootAudio() {
      // Tape door mechanical ka-chunk
      this._noise(0.06, 0.20, 0.0, 'bandpass', 1200, 2.2);
      this._tone(180, 'triangle', 0.07, 0.22, 0.0, 95);
      // Subtle reel spin up
      this._tone(220, 'sine', 0.22, 0.04, 0.06, 480);

      // 1995 Tokyo City Pop FM Electric-Piano + Synth Brass Riff (~1.8s)
      const chords = [
        { t: 0.16, notes: [349.23, 440.0, 523.25, 659.25] }, // Fmaj7
        { t: 0.56, notes: [392.0, 493.88, 587.33, 698.46] }, // G7
        { t: 0.96, notes: [329.63, 392.0, 493.88, 587.33] }, // Em7
        { t: 1.32, notes: [440.0, 523.25, 659.25, 783.99] }  // Am7
      ];
      chords.forEach((c) => {
        c.notes.forEach((n) => {
          this._tone(n, 'triangle', 0.36, 0.07, c.t);
          this._tone(n * 2, 'sine', 0.16, 0.03, c.t);
        });
      });

      // Funky brass lead melody on top
      const lead = [
        [880.0, 0.18, 0.14],
        [1046.5, 0.34, 0.14],
        [1174.66, 0.54, 0.22],
        [1046.5, 0.80, 0.14],
        [987.77, 0.96, 0.24],
        [1318.5, 1.30, 0.45]
      ];
      lead.forEach(([f, t, d]) => {
        this._tone(f, 'sawtooth', d, 0.055, t);
        this._tone(f, 'triangle', d, 0.065, t);
      });
    }

    // Tamagotchi / V-Pet: Egg crack pops + happy 8-bit bouncing chirps
    playBootVpet() {
      // Egg shell crack *pop-pop*
      this._tone(520, 'square', 0.05, 0.12, 0.02, 860);
      this._tone(640, 'square', 0.05, 0.12, 0.11, 1080);
      // Cheerful 8-bit creature jingle
      const notes = [
        [784.0, 0.22, 0.09],
        [987.77, 0.32, 0.09],
        [1174.66, 0.42, 0.09],
        [1567.98, 0.54, 0.16],
        [1318.51, 0.72, 0.10],
        [1567.98, 0.84, 0.32]
      ];
      notes.forEach(([f, t, d]) => {
        this._tone(f, 'square', d, 0.10, t);
      });
    }

    // Mini 4WD Racer: Copper coil sparks + screaming rising electric RC motor whine!
    playBootRacer() {
      // Spark crackle
      this._noise(0.10, 0.20, 0.0, 'highpass', 4800, 2.0);
      this._noise(0.08, 0.16, 0.12, 'highpass', 5200, 2.5);

      const t0 = this.ctx.currentTime + 0.06;
      const motor1 = this.ctx.createOscillator();
      const motor2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      motor1.type = 'sawtooth';
      motor2.type = 'triangle';
      motor1.frequency.setValueAtTime(160, t0);
      motor1.frequency.exponentialRampToValueAtTime(1480, t0 + 0.85);
      motor1.frequency.exponentialRampToValueAtTime(1180, t0 + 1.25);

      motor2.frequency.setValueAtTime(320, t0);
      motor2.frequency.exponentialRampToValueAtTime(2960, t0 + 0.85);
      motor2.frequency.exponentialRampToValueAtTime(2360, t0 + 1.25);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, t0);
      filter.frequency.exponentialRampToValueAtTime(3400, t0 + 0.85);
      filter.Q.value = 1.6;

      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.18);
      g.gain.setValueAtTime(0.14, t0 + 0.88);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.32);

      motor1.connect(filter);
      motor2.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      motor1.start(t0);
      motor2.start(t0);
      motor1.stop(t0 + 1.35);
      motor2.stop(t0 + 1.35);

      // Turbo win ping at peak RPM
      this._tone(1760, 'square', 0.22, 0.09, 0.88);
    }

    // Famicom / Super Famicom Controller 16-bit console chime
    playBootController() {
      const arp = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      arp.forEach((f, idx) => {
        this._tone(f, 'square', 0.14, 0.10, 0.04 + idx * 0.07);
        this._tone(f * 0.5, 'triangle', 0.18, 0.11, 0.04 + idx * 0.07);
      });
      this._tone(1567.98, 'triangle', 0.45, 0.14, 0.42);
    }

    // Digital Watch / Pocket Dictionary / Pager piezo BEEP-BEEP!
    playBootGadget() {
      this._tone(2637, 'square', 0.075, 0.12, 0.03);
      this._tone(2637, 'square', 0.075, 0.12, 0.14);
      this._tone(2093, 'square', 0.09, 0.10, 0.28);
      this._tone(2637, 'square', 0.09, 0.10, 0.38);
      this._tone(3136, 'square', 0.26, 0.11, 0.48);
    }

    // Akihabara '95 Prototype Pocket Synth grand analog poly-synth chord sweep!
    playBootSynth() {
      const chord = [261.63, 329.63, 392.0, 493.88, 587.33]; // Cmaj9
      chord.forEach((f) => {
        this._tone(f, 'sawtooth', 1.35, 0.045, 0.05);
        this._tone(f * 1.006, 'sawtooth', 1.35, 0.045, 0.05);
        this._tone(f * 0.5, 'triangle', 1.4, 0.05, 0.05);
      });
      const sparkle = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98, 2093.0];
      sparkle.forEach((f, i) => {
        this._tone(f, 'triangle', 0.28, 0.08, 0.12 + i * 0.11);
        this._tone(f, 'sine', 0.35, 0.05, 0.12 + i * 0.11);
      });
    }

    // =========================================================================
    // WRONG CHIP — CARTOON CHAOS (BZZT + BOING SPRING + PURPLE SMOKE FIZZLE)
    // =========================================================================
    playShortCircuit() {
      if (!this._ready()) return;
      const t0 = this.ctx.currentTime;

      // 1. Harsh electric short-circuit BZZT!
      this._tone(135, 'sawtooth', 0.22, 0.22, 0, 72);
      this._tone(142, 'square', 0.20, 0.15, 0.02, 65);
      this._noise(0.18, 0.25, 0, 'bandpass', 2400, 1.2);

      // 2. Exaggerated cartoon coiled spring BOING-oing-oing!
      const springOsc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const springGain = this.ctx.createGain();

      springOsc.type = 'triangle';
      springOsc.frequency.setValueAtTime(190, t0 + 0.12);
      springOsc.frequency.exponentialRampToValueAtTime(590, t0 + 0.36);
      springOsc.frequency.exponentialRampToValueAtTime(320, t0 + 0.85);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(19, t0 + 0.12);
      lfoGain.gain.setValueAtTime(95, t0 + 0.12);
      lfoGain.gain.exponentialRampToValueAtTime(8, t0 + 0.86);

      springGain.gain.setValueAtTime(0.001, t0 + 0.12);
      springGain.gain.linearRampToValueAtTime(0.24, t0 + 0.16);
      springGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.88);

      lfo.connect(lfoGain);
      lfoGain.connect(springOsc.frequency);
      springOsc.connect(springGain);
      springGain.connect(this.sfxGain);

      lfo.start(t0 + 0.12);
      springOsc.start(t0 + 0.12);
      lfo.stop(t0 + 0.90);
      springOsc.stop(t0 + 0.90);

      // 3. Billowing purple magic smoke coughing fizzle
      this._noise(0.45, 0.14, 0.22, 'lowpass', 1100, 0.8);
      this._noise(0.32, 0.10, 0.45, 'bandpass', 720, 1.5);
    }

    playShelfChime(isGold = false) {
      if (!this._ready()) return;
      if (isGold) {
        this._tone(1046.5, 'triangle', 0.25, 0.12, 0);
        this._tone(1318.5, 'triangle', 0.25, 0.12, 0.08);
        this._tone(1568.0, 'triangle', 0.35, 0.13, 0.16);
        this._tone(2093.0, 'sine', 0.55, 0.12, 0.24);
      } else {
        this._tone(880, 'sine', 0.20, 0.11, 0);
        this._tone(1318.5, 'sine', 0.34, 0.11, 0.09);
      }
    }

    playShiftTransition(shiftNum) {
      if (!this._ready()) return;
      // Neon ballast flicker buzz
      this._tone(120, 'sawtooth', 0.12, 0.07, 0);
      this._tone(120, 'sawtooth', 0.08, 0.06, 0.16);
      if (shiftNum === 3) {
        // Midnight distant thunder rumble + golden synth swell
        this._noise(1.1, 0.22, 0.05, 'lowpass', 240, 0.7);
        this._tone(220, 'sawtooth', 0.8, 0.07, 0.2, 440);
        this._tone(659.25, 'triangle', 0.7, 0.10, 0.35);
      } else {
        this._tone(440, 'triangle', 0.22, 0.10, 0.18);
        this._tone(659.25, 'triangle', 0.24, 0.10, 0.30);
        this._tone(880, 'triangle', 0.38, 0.11, 0.42);
      }
    }
  }

  window.AudioEngine = AudioEngine;
})();
