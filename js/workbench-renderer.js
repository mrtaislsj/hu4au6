/**
 * RETRO TECH CLINIC: AKIHABARA '95
 * High-DPI Procedural HTML5 Canvas Renderer:
 *  - AkihabaraBackdrop: Rainy neon Akihabara shop window (Shifts 1, 2, 3)
 *  - OscilloscopeCanvas: Live phosphor CRT waveform analyzer
 *  - DeviceArtRenderer: Bespoke procedural rendering for all 20 retro devices
 *    (front boot state, back cover with brass screw, popped-open glowing PCB)
 *  - WorkbenchStage: Interactive ESD repair bench, particles, cartoon spring +
 *    purple magic smoke, soldering sparks, chip flight & Gold Foil shimmer
 *  - InspectorCanvas: Live interactive close-up viewer for Glass Display Shelf
 */

(function () {
  'use strict';

  function roundRectPath(ctx, x, y, w, h, r) {
    if (w <= 0 || h <= 0) return;
    const rad = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function clearShadow(ctx) {
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  }

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const x = Math.max(0, Math.min(1, t));
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  // =========================================================================
  // 1. RAINY AKIHABARA WINDOW BACKDROP
  // =========================================================================
  class AkihabaraBackdrop {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.shift = 1;
      this.rain = [];
      this.lightningAlpha = 0;
      this.nextLightning = 4.5;
      this.w = 0;
      this.h = 0;
      this._initRain();
    }

    _initRain() {
      this.rain = [];
      for (let i = 0; i < 85; i++) {
        this.rain.push({
          x: Math.random(),
          y: Math.random(),
          len: 14 + Math.random() * 28,
          speed: 0.35 + Math.random() * 0.55,
          alpha: 0.10 + Math.random() * 0.24
        });
      }
    }

    setShift(shift) {
      this.shift = shift || 1;
    }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      this.w = Math.max(1, rect.width);
      this.h = Math.max(1, rect.height);
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    update(dt, time) {
      if (!this.ctx || !this.w) return;
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;

      // Sky gradient per shift
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      if (this.shift === 1) {
        // Shift 1: Warm twilight rainy Akihabara
        sky.addColorStop(0, '#0e1726');
        sky.addColorStop(0.55, '#162235');
        sky.addColorStop(1, '#1d2433');
      } else if (this.shift === 2) {
        // Shift 2: Neon Rush Hour (deep indigo + magenta/cyan glow)
        sky.addColorStop(0, '#0a0e1f');
        sky.addColorStop(0.5, '#151230');
        sky.addColorStop(1, '#1f102c');
      } else {
        // Shift 3: Midnight VIP Overclock (thunderstorm violet/obsidian)
        sky.addColorStop(0, '#060612');
        sky.addColorStop(0.55, '#110c26');
        sky.addColorStop(1, '#18102b');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Distant Akihabara building silhouettes
      ctx.fillStyle = this.shift === 1 ? 'rgba(8, 12, 20, 0.58)' : 'rgba(6, 7, 16, 0.72)';
      const bldgs = [
        [0.02, 0.16, 0.11], [0.14, 0.24, 0.10], [0.25, 0.12, 0.12],
        [0.64, 0.18, 0.11], [0.76, 0.10, 0.13], [0.89, 0.22, 0.11]
      ];
      bldgs.forEach(([bx, by, bw]) => {
        ctx.fillRect(bx * w, by * h, bw * w, h * (1 - by));
      });

      // Vertical glowing Akihabara Kanji signs on flanks
      const signs = this.shift === 1
        ? [
            { x: 0.055, y: 0.12, text: '秋葉原', color: '#ff9e44', alpha: 0.34 },
            { x: 0.92, y: 0.15, text: '修理處', color: '#39ff9e', alpha: 0.32 }
          ]
        : this.shift === 2
          ? [
              { x: 0.05, y: 0.10, text: '電器街', color: '#00e5ff', alpha: 0.48 },
              { x: 0.11, y: 0.26, text: '部品館', color: '#ff3cac', alpha: 0.42 },
              { x: 0.93, y: 0.11, text: '秋葉原', color: '#ff3cac', alpha: 0.48 },
              { x: 0.88, y: 0.28, text: '無線95', color: '#00e5ff', alpha: 0.40 }
            ]
          : [
              { x: 0.05, y: 0.10, text: '特級館', color: '#ffd700', alpha: 0.50 },
              { x: 0.11, y: 0.25, text: '深夜部', color: '#c084fc', alpha: 0.46 },
              { x: 0.93, y: 0.10, text: '秋葉95', color: '#ffd700', alpha: 0.50 },
              { x: 0.88, y: 0.26, text: '超頻處', color: '#a855f7', alpha: 0.44 }
            ];

      ctx.save();
      ctx.font = '700 18px "Noto Sans TC", "PingFang TC", sans-serif';
      ctx.textAlign = 'center';
      signs.forEach((s, idx) => {
        const flicker = 0.88 + 0.12 * Math.sin(time * (2.5 + idx * 1.1) + idx * 2.1);
        const sx = s.x * w;
        const sy = s.y * h;
        ctx.globalAlpha = s.alpha * flicker;
        ctx.fillStyle = 'rgba(8, 12, 22, 0.55)';
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.5;
        roundRectPath(ctx, sx - 16, sy - 6, 32, s.text.length * 24 + 14, 5);
        ctx.fill();
        ctx.stroke();

        ctx.shadowColor = s.color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = s.color;
        for (let c = 0; c < s.text.length; c++) {
          ctx.fillText(s.text[c], sx, sy + 16 + c * 23);
        }
        clearShadow(ctx);
      });
      ctx.restore();

      // Lightning flash on Shift 3
      if (this.shift === 3) {
        this.nextLightning -= dt;
        if (this.nextLightning <= 0) {
          this.lightningAlpha = 0.26;
          this.nextLightning = 5 + Math.random() * 8;
        }
        if (this.lightningAlpha > 0.005) {
          ctx.fillStyle = `rgba(205, 185, 255, ${this.lightningAlpha})`;
          ctx.fillRect(0, 0, w, h);
          this.lightningAlpha *= Math.pow(0.08, dt);
        }
      }

      // Rain streaks
      const rainSpeedMult = this.shift === 3 ? 1.55 : (this.shift === 2 ? 1.2 : 0.9);
      const rainColor = this.shift === 1 ? '170, 215, 255' : (this.shift === 2 ? '160, 235, 255' : '206, 178, 255');
      ctx.lineWidth = 1.1;
      for (let i = 0; i < this.rain.length; i++) {
        const r = this.rain[i];
        r.y += r.speed * rainSpeedMult * dt;
        r.x -= 0.055 * rainSpeedMult * dt;
        if (r.y > 1.05) { r.y = -0.05; r.x = Math.random() * 1.1; }
        if (r.x < -0.05) { r.x = 1.05; }
        const rx = r.x * w;
        const ry = r.y * h;
        ctx.strokeStyle = `rgba(${rainColor}, ${r.alpha})`;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - r.len * 0.16, ry + r.len);
        ctx.stroke();
      }
    }
  }

  // =========================================================================
  // 2. LIVE OSCILLOSCOPE CRT WAVEFORM
  // =========================================================================
  class OscilloscopeCanvas {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.mode = 'idle'; // idle | pcb | snap_ready | boot | short
      this.shift = 1;
      this.w = 0;
      this.h = 0;
    }

    setShift(s) { this.shift = s || 1; }
    setMode(m) { this.mode = m || 'idle'; }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      this.w = Math.max(1, rect.width);
      this.h = Math.max(1, rect.height);
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    update(time) {
      if (!this.ctx || !this.w) return;
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;

      ctx.clearRect(0, 0, w, h);

      // Subtle CRT graticule center line
      ctx.strokeStyle = 'rgba(57, 255, 158, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      let stroke = '#39ff9e';
      if (this.mode === 'short') stroke = '#ff3b7f';
      else if (this.mode === 'boot') stroke = '#ffe066';
      else if (this.mode === 'snap_ready') stroke = '#00ff88';
      else if (this.shift === 2) stroke = '#00e5ff';
      else if (this.shift === 3) stroke = '#ffd700';

      ctx.save();
      ctx.strokeStyle = stroke;
      ctx.shadowColor = stroke;
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2;
      ctx.beginPath();

      const steps = 64;
      const mid = h / 2;
      const amp = h * (this.mode === 'short' ? 0.40 : (this.mode === 'boot' ? 0.34 : 0.28));

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * w;
        let y = mid;
        if (this.mode === 'short') {
          const jitter = Math.sin(u * 46 + time * 35) * Math.cos(u * 19 - time * 24);
          y = mid + jitter * amp;
        } else if (this.mode === 'boot') {
          const env = Math.sin(u * Math.PI);
          y = mid + (Math.sin(u * 26 - time * 14) * 0.65 + Math.sin(u * 52 + time * 9) * 0.35) * amp * env;
        } else if (this.mode === 'snap_ready') {
          y = mid + Math.sin(u * 20 - time * 11) * amp * 0.85;
        } else {
          const freq = this.shift === 3 ? 18 : (this.shift === 2 ? 14 : 10);
          y = mid + (Math.sin(u * freq - time * (4 + this.shift * 1.5)) * 0.72 +
                     Math.sin(u * freq * 2.1 + time * 3.2) * 0.28) * amp;
        }
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // =========================================================================
  // 3. BESPOKE PROCEDURAL ART FOR ALL 20 RETRO DEVICES
  // =========================================================================
  const DeviceArtRenderer = {
    /**
     * Returns logical bounding box { w, h, radius } for each device silhouette
     */
    getMetrics(device) {
      const shape = device.shape;
      if (shape === 'famicom-pad' || shape === 'sfc-pad') return { w: 230, h: 112, r: 22 };
      if (shape === 'tiger-lcd' || shape === 'game-gear' || shape === 'neogeo-pocket' || shape === 'pocket-synth') {
        return { w: 236, h: 132, r: 20 };
      }
      if (shape === 'mini-4wd' || shape === 'gold-4wd') return { w: 236, h: 144, r: 24 };
      if (shape === 'discman') return { w: 184, h: 184, r: 92 };
      if (shape === 'tamagotchi-egg' || shape === 'tama-angel') return { w: 158, h: 192, r: 78 };
      if (shape === 'digital-watch') return { w: 150, h: 196, r: 20 };
      if (shape === 'pocket-dict') return { w: 214, h: 152, r: 16 };
      if (shape === 'pager') return { w: 188, h: 122, r: 18 };
      if (shape === 'walkman' || shape === 'minidisc') return { w: 166, h: 192, r: 16 };
      // Vertical handhelds (DMG, GB Pocket, Brick Game, GBC Clear)
      return { w: 154, h: 206, r: 18 };
    },

    /**
     * Draw device FRONT face (used for Boot Payoff, Shelf Thumbnails, and Inspector)
     * Centered at (0, 0).
     */
    drawDeviceFront(ctx, device, time, bootProgress = 0, isGoldEdition = false) {
      const m = this.getMetrics(device);
      const c = device.shellColors;
      const hw = m.w / 2;
      const hh = m.h / 2;
      const shape = device.shape;
      const booted = bootProgress > 0.05;

      ctx.save();

      // Drop shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 10;

      // ---- SPECIAL SILHOUETTES ----
      if (shape === 'tamagotchi-egg' || shape === 'tama-angel') {
        this._drawTamagotchiFront(ctx, device, m, time, bootProgress, isGoldEdition);
      } else if (shape === 'discman') {
        this._drawDiscmanFront(ctx, device, m, time, bootProgress, isGoldEdition);
      } else if (shape === 'mini-4wd' || shape === 'gold-4wd') {
        this._drawMini4WDFront(ctx, device, m, time, bootProgress, isGoldEdition);
      } else if (shape === 'digital-watch') {
        this._drawWatchFront(ctx, device, m, time, bootProgress, isGoldEdition);
      } else if (shape === 'walkman' || shape === 'minidisc') {
        this._drawAudioPlayerFront(ctx, device, m, time, bootProgress, isGoldEdition);
      } else if (shape === 'famicom-pad' || shape === 'sfc-pad') {
        this._drawControllerFront(ctx, device, m, time, bootProgress, isGoldEdition);
      } else if (shape === 'pocket-dict' || shape === 'pager') {
        this._drawGadgetFront(ctx, device, m, time, bootProgress, isGoldEdition);
      } else if (shape === 'pocket-synth') {
        this._drawPocketSynthFront(ctx, device, m, time, bootProgress, isGoldEdition);
      } else if (shape === 'game-gear' || shape === 'neogeo-pocket' || shape === 'tiger-lcd') {
        this._drawWideHandheldFront(ctx, device, m, time, bootProgress, isGoldEdition);
      } else {
        // Vertical Handhelds: DMG-01, GB Pocket, Brick Game, Clear Skeleton GBC
        this._drawVerticalHandheldFront(ctx, device, m, time, bootProgress, isGoldEdition);
      }

      // Gold Foil Collector Variant Shimmer Overlay!
      if (isGoldEdition) {
        clearShadow(ctx);
        ctx.save();
        roundRectPath(ctx, -hw, -hh, m.w, m.h, m.r);
        ctx.clip();
        const sweep = ((time * 130) % (m.w * 2.8)) - m.w * 1.4;
        const grad = ctx.createLinearGradient(sweep - 34, -hh, sweep + 34, hh);
        grad.addColorStop(0, 'rgba(255, 224, 102, 0)');
        grad.addColorStop(0.5, 'rgba(255, 232, 130, 0.36)');
        grad.addColorStop(1, 'rgba(255, 224, 102, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-hw, -hh, m.w, m.h);
        ctx.restore();

        // Gold foil rim badge
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.85)';
        ctx.lineWidth = 2.4;
        roundRectPath(ctx, -hw - 1, -hh - 1, m.w + 2, m.h + 2, m.r + 1);
        ctx.stroke();
      }

      // Booted floating notes / sparkles outside device
      if (booted) {
        this._drawBootAmbientFX(ctx, device, m, time, bootProgress);
      }

      ctx.restore();
    },

    _drawShellBox(ctx, m, bodyColor, shadeColor, isGoldEdition) {
      const hw = m.w / 2;
      const hh = m.h / 2;
      const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
      if (isGoldEdition && !bodyColor.startsWith('rgba')) {
        grad.addColorStop(0, '#ffe88a');
        grad.addColorStop(0.45, '#e6b422');
        grad.addColorStop(1, '#9e720a');
      } else {
        grad.addColorStop(0, bodyColor);
        grad.addColorStop(1, shadeColor);
      }
      ctx.fillStyle = grad;
      roundRectPath(ctx, -hw, -hh, m.w, m.h, m.r);
      ctx.fill();
      clearShadow(ctx);

      // Crisp specular top highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, -hw + 1, -hh + 1, m.w - 2, m.h - 2, m.r - 1);
      ctx.stroke();
    },

    _drawVerticalHandheldFront(ctx, device, m, time, bootProgress, isGoldEdition) {
      const c = device.shellColors;
      const hw = m.w / 2;
      const hh = m.h / 2;
      const booted = bootProgress > 0.05;
      const isClear = device.shape === 'gbc-clear';

      // Clear Skeleton GBC shows glowing internal PCB underneath translucent shell!
      if (isClear) {
        clearShadow(ctx);
        ctx.fillStyle = '#181430';
        roundRectPath(ctx, -hw + 5, -hh + 5, m.w - 10, m.h - 10, m.r - 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.45)';
        ctx.lineWidth = 1.2;
        for (let i = -3; i <= 3; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 18, -hh + 16);
          ctx.lineTo(i * 18, hh - 16);
          ctx.stroke();
        }
        ctx.fillStyle = '#252236';
        ctx.fillRect(-26, 26, 52, 34);
      }

      this._drawShellBox(ctx, m, c.body, c.bodyShade, isGoldEdition);

      // Screen bezel
      const bx = -hw + 14;
      const by = -hh + 16;
      const bw = m.w - 28;
      const bh = 90;
      ctx.fillStyle = c.bezel;
      roundRectPath(ctx, bx, by, bw, bh, 9);
      ctx.fill();

      // Power LED
      const ledX = bx + 11;
      const ledY = by + 34;
      ctx.beginPath();
      ctx.arc(ledX, ledY, 4.2, 0, Math.PI * 2);
      if (booted) {
        ctx.fillStyle = '#ff2a5f';
        ctx.shadowColor = '#ff2a5f';
        ctx.shadowBlur = 12;
      } else {
        ctx.fillStyle = '#3a1a22';
        clearShadow(ctx);
      }
      ctx.fill();
      clearShadow(ctx);

      // LCD Screen
      const sx = bx + 22;
      const sy = by + 11;
      const sw = bw - 32;
      const sh = bh - 22;
      ctx.fillStyle = booted ? c.screenBg : '#3a4236';
      roundRectPath(ctx, sx, sy, sw, sh, 4);
      ctx.fill();

      if (booted) {
        this._drawHandheldLCDContent(ctx, sx, sy, sw, sh, device, time, bootProgress);
      } else {
        // Off-state subtle glass reflection
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(sx + 4, sy + 4, sw * 0.4, 6);
      }

      // D-Pad
      const dx = -38;
      const dy = 38;
      ctx.fillStyle = c.dpad;
      roundRectPath(ctx, dx - 18, dy - 6, 36, 12, 3);
      ctx.fill();
      roundRectPath(ctx, dx - 6, dy - 18, 12, 36, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(dx, dy, 4, 0, Math.PI * 2);
      ctx.fill();

      // A / B Buttons
      const btnA = { x: 42, y: 30 };
      const btnB = { x: 18, y: 45 };
      [btnA, btnB].forEach((b) => {
        ctx.fillStyle = c.accent;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.arc(b.x - 3, b.y - 3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Start / Select pills
      ctx.fillStyle = '#555c68';
      ctx.save();
      ctx.translate(-12, 76);
      ctx.rotate(-0.35);
      roundRectPath(ctx, -10, -3, 20, 6, 3);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(14, 76);
      ctx.rotate(-0.35);
      roundRectPath(ctx, -10, -3, 20, 6, 3);
      ctx.fill();
      ctx.restore();

      // Diagonal speaker vents
      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(34 + i * 7, 74);
        ctx.lineTo(44 + i * 7, 89);
        ctx.stroke();
      }
    },

    _drawWideHandheldFront(ctx, device, m, time, bootProgress, isGoldEdition) {
      const c = device.shellColors;
      const hw = m.w / 2;
      const hh = m.h / 2;
      const booted = bootProgress > 0.05;

      this._drawShellBox(ctx, m, c.body, c.bodyShade, isGoldEdition);

      // Center Screen Bezel
      const bw = 114;
      const bh = 86;
      ctx.fillStyle = c.bezel;
      roundRectPath(ctx, -bw / 2, -bh / 2 - 4, bw, bh, 8);
      ctx.fill();

      // Power LED
      ctx.beginPath();
      ctx.arc(-bw / 2 + 9, -bh / 2 + 8, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = booted ? '#39ff14' : '#263826';
      if (booted) { ctx.shadowColor = '#39ff14'; ctx.shadowBlur = 10; }
      ctx.fill();
      clearShadow(ctx);

      // Screen
      const sx = -bw / 2 + 12;
      const sy = -bh / 2 + 10;
      const sw = bw - 24;
      const sh = bh - 24;
      ctx.fillStyle = booted ? c.screenBg : '#222b33';
      roundRectPath(ctx, sx, sy, sw, sh, 4);
      ctx.fill();

      if (booted) {
        this._drawHandheldLCDContent(ctx, sx, sy, sw, sh, device, time, bootProgress);
      }

      // Left stick / D-pad
      const lx = -hw + 32;
      const ly = 4;
      if (device.shape === 'neogeo-pocket') {
        // Iconic clicky thumbstick ring
        ctx.fillStyle = '#0e1118';
        ctx.beginPath();
        ctx.arc(lx, ly, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2d3748';
        ctx.beginPath();
        ctx.arc(lx, ly, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = c.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = c.dpad;
        roundRectPath(ctx, lx - 16, ly - 5.5, 32, 11, 3);
        ctx.fill();
        roundRectPath(ctx, lx - 5.5, ly - 16, 11, 32, 3);
        ctx.fill();
      }

      // Right action buttons
      const rx = hw - 32;
      [[rx + 10, -4], [rx - 10, 12]].forEach(([bx, by]) => {
        ctx.fillStyle = c.accent;
        ctx.beginPath();
        ctx.arc(bx, by, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.arc(bx - 2.5, by - 2.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // Model badge
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.font = '700 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(device.modelCode, 0, hh - 10);
    },

    _drawHandheldLCDContent(ctx, sx, sy, sw, sh, device, time, bootProgress) {
      const c = device.shellColors;
      ctx.save();
      roundRectPath(ctx, sx, sy, sw, sh, 4);
      ctx.clip();

      // Subtle LCD glow
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(sx, sy, sw, sh * 0.45);

      const cx = sx + sw / 2;
      const cy = sy + sh / 2;

      if (device.shape === 'brick-game') {
        // Animated falling Tetris blocks!
        ctx.fillStyle = c.screenDark;
        const cell = 7;
        const drop = Math.floor((time * 4) % 5) * cell;
        const blocks = [
          [cx - cell, sy + 6 + drop], [cx, sy + 6 + drop], [cx + cell, sy + 6 + drop], [cx, sy + 13 + drop],
          [sx + 8, sy + sh - 12], [sx + 16, sy + sh - 12], [sx + 24, sy + sh - 12], [sx + 16, sy + sh - 20]
        ];
        blocks.forEach(([bx, by]) => ctx.fillRect(bx, by, cell - 1, cell - 1));
      } else {
        // Bouncing retro pixel mascot blinking alive!
        const bounce = Math.abs(Math.sin(time * 7.5)) * 8;
        const my = cy - 4 - bounce;
        ctx.fillStyle = c.screenDark;
        // Cute pixel robot/mascot sprite
        ctx.fillRect(cx - 10, my - 8, 20, 14);
        ctx.fillRect(cx - 6, my - 12, 12, 4);
        ctx.fillRect(cx - 8, my + 6, 5, 5);
        ctx.fillRect(cx + 3, my + 6, 5, 5);
        // Blinking eyes
        const blink = Math.sin(time * 5.2) > -0.82;
        if (blink) {
          ctx.fillStyle = c.screenBg;
          ctx.fillRect(cx - 6, my - 4, 4, 4);
          ctx.fillRect(cx + 2, my - 4, 4, 4);
        }
      }

      // Boot banner text
      ctx.fillStyle = c.screenDark;
      ctx.font = '700 9px monospace';
      ctx.textAlign = 'center';
      const slideY = sy + sh - 6 - Math.min(1, bootProgress * 1.8) * 2;
      ctx.fillText(device.bootLabel || 'OK!', cx, slideY);

      ctx.restore();
    },

    _drawTamagotchiFront(ctx, device, m, time, bootProgress, isGoldEdition) {
      const c = device.shellColors;
      const booted = bootProgress > 0.05;
      const isAngel = device.shape === 'tama-angel';

      // Keychain ring at top
      clearShadow(ctx);
      ctx.strokeStyle = isAngel ? '#ffd700' : '#c0cad6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -m.h / 2 - 6, 11, 0, Math.PI * 2);
      ctx.stroke();

      // Angel wings for Cyber-Tamagotchi Angel!
      if (isAngel) {
        const flap = Math.sin(time * 7) * (booted ? 0.16 : 0.03);
        [-1, 1].forEach((dir) => {
          ctx.save();
          ctx.translate(dir * 66, -12);
          ctx.rotate(dir * flap);
          ctx.fillStyle = '#fff8dc';
          ctx.strokeStyle = '#ffd700';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(dir * 16, 0, 26, 12, dir * -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });
      }

      // Egg shell silhouette
      ctx.shadowColor = 'rgba(0,0,0,0.48)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 9;
      const grad = ctx.createRadialGradient(-24, -36, 14, 0, 10, 105);
      if (isGoldEdition) {
        grad.addColorStop(0, '#fff3a6');
        grad.addColorStop(0.55, '#eab308');
        grad.addColorStop(1, '#926406');
      } else {
        grad.addColorStop(0, c.body);
        grad.addColorStop(1, c.bodyShade);
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 6, m.w / 2 - 4, m.h / 2 - 8, 0, 0, Math.PI * 2);
      ctx.fill();
      clearShadow(ctx);

      // Cracked-shell decorative bezel around LCD
      ctx.fillStyle = c.bezel;
      roundRectPath(ctx, -46, -44, 92, 74, 14);
      ctx.fill();

      // LCD screen
      ctx.fillStyle = booted ? c.screenBg : '#5e6b58';
      roundRectPath(ctx, -38, -36, 76, 58, 8);
      ctx.fill();

      if (booted) {
        // Hatching egg / Happy bouncing pixel pet!
        const hop = Math.abs(Math.sin(time * 8)) * 8;
        ctx.fillStyle = c.screenDark;
        if (bootProgress < 0.35) {
          // Cracking egg
          ctx.beginPath();
          ctx.ellipse(0, -6, 14, 17, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = c.screenBg;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-12, -8);
          ctx.lineTo(-4, -3);
          ctx.lineTo(4, -10);
          ctx.lineTo(12, -4);
          ctx.stroke();
        } else {
          // Hatched Tamagotchi creature bouncing happily!
          const py = -8 - hop;
          ctx.fillRect(-13, py - 8, 26, 18);
          ctx.fillRect(-9, py - 13, 18, 5);
          ctx.fillRect(-16, py - 2, 4, 8);
          ctx.fillRect(12, py - 2, 4, 8);
          // Happy eyes
          ctx.fillStyle = c.screenBg;
          ctx.fillRect(-7, py - 4, 4, 4);
          ctx.fillRect(3, py - 4, 4, 4);
          // Floating musical note
          ctx.fillStyle = c.screenDark;
          ctx.font = '700 11px sans-serif';
          ctx.fillText('♪', 22, -18 - (hop * 0.6));
          ctx.fillText('♥', -26, -16 - (hop * 0.4));
        }
      }

      // 3 classic rubber buttons
      [-26, 0, 26].forEach((bx, idx) => {
        ctx.fillStyle = c.dpad;
        ctx.beginPath();
        ctx.arc(bx, 54 + (idx === 1 ? 6 : 0), 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(bx - 2, 52 + (idx === 1 ? 6 : 0), 2.5, 0, Math.PI * 2);
        ctx.fill();
      });
    },

    _drawAudioPlayerFront(ctx, device, m, time, bootProgress, isGoldEdition) {
      const c = device.shellColors;
      const hw = m.w / 2;
      const hh = m.h / 2;
      const booted = bootProgress > 0.05;
      const isMD = device.shape === 'minidisc';

      this._drawShellBox(ctx, m, c.body, c.bodyShade, isGoldEdition);

      // Left brushed chrome/silver trim bar (classic TPS-L2 Walkman stripe!)
      ctx.fillStyle = c.bezel;
      roundRectPath(ctx, -hw + 8, -hh + 8, 42, m.h - 16, 8);
      ctx.fill();

      // Top buttons (Play / Stop / FF / Hotline Orange button!)
      ctx.fillStyle = c.accent;
      roundRectPath(ctx, -hw + 14, -hh - 7, 26, 9, 3);
      ctx.fill();
      ctx.fillStyle = '#cfd8e3';
      roundRectPath(ctx, -20, -hh - 6, 22, 8, 2);
      ctx.fill();
      roundRectPath(ctx, 8, -hh - 6, 22, 8, 2);
      ctx.fill();

      // Cassette / MiniDisc Window
      const wx = -22;
      const wy = -hh + 26;
      const ww = hw + 10;
      const wh = isMD ? 84 : 114;
      ctx.fillStyle = c.screenDark;
      roundRectPath(ctx, wx, wy, ww, wh, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (isMD) {
        // Spinning MiniDisc cartridge + glowing cyan OLED bar!
        const cx = wx + ww / 2;
        const cy = wy + wh / 2;
        ctx.save();
        ctx.translate(cx, cy);
        if (booted) ctx.rotate(time * 8);
        const discGrad = ctx.createLinearGradient(-26, -26, 26, 26);
        discGrad.addColorStop(0, '#46f0d2');
        discGrad.addColorStop(0.5, '#ff9f1c');
        discGrad.addColorStop(1, '#7c3aed');
        ctx.fillStyle = discGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0c1f24';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Digital OLED display below MD window
        ctx.fillStyle = '#07151a';
        roundRectPath(ctx, wx, wy + wh + 14, ww, 30, 5);
        ctx.fill();
        if (booted) {
          ctx.fillStyle = c.screenBg;
          ctx.font = '700 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('MD PLAY ♪ 01:95', wx + ww / 2, wy + wh + 33);
        }
      } else {
        // Twin spinning cassette reels!
        const spin = booted ? time * 7.5 : 0;
        const reels = [
          { x: wx + ww / 2, y: wy + 32 },
          { x: wx + ww / 2, y: wy + 82 }
        ];
        // Tape ribbon connecting reels
        ctx.fillStyle = '#33241c';
        ctx.fillRect(wx + 12, wy + 24, ww - 24, 66);

        reels.forEach((r) => {
          ctx.save();
          ctx.translate(r.x, r.y);
          ctx.rotate(spin);
          ctx.fillStyle = '#1f2937';
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, Math.PI * 2);
          ctx.fill();
          // Reel teeth
          ctx.strokeStyle = '#1f2937';
          ctx.lineWidth = 2.2;
          for (let t = 0; t < 6; t++) {
            const a = (t / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
            ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
            ctx.stroke();
          }
          ctx.restore();
        });

        // Live Equalizer LEDs when booted!
        if (booted) {
          for (let b = 0; b < 5; b++) {
            const bh = 6 + Math.abs(Math.sin(time * 10 + b * 1.3)) * 18;
            ctx.fillStyle = b > 3 ? '#ff3cac' : '#39ff9e';
            ctx.fillRect(wx + 8 + b * 14, wy + wh + 26 - bh, 10, bh);
          }
        }
      }

      // Power LED on silver stripe
      ctx.beginPath();
      ctx.arc(-hw + 29, -hh + 28, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = booted ? '#ff3b30' : '#4a1b1b';
      if (booted) { ctx.shadowColor = '#ff3b30'; ctx.shadowBlur = 10; }
      ctx.fill();
      clearShadow(ctx);
    },

    _drawDiscmanFront(ctx, device, m, time, bootProgress, isGoldEdition) {
      const c = device.shellColors;
      const r = m.w / 2;
      const booted = bootProgress > 0.05;

      // Circular body
      const grad = ctx.createRadialGradient(-28, -28, 12, 0, 0, r);
      if (isGoldEdition) {
        grad.addColorStop(0, '#fff0a6');
        grad.addColorStop(0.6, '#d4a017');
        grad.addColorStop(1, '#7a5605');
      } else {
        grad.addColorStop(0, '#50596c');
        grad.addColorStop(1, c.bodyShade);
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      clearShadow(ctx);

      // Lid ring
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r - 8, 0, Math.PI * 2);
      ctx.stroke();

      // Transparent CD viewing window with spinning holographic rainbow CD!
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, -6, 56, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#121620';
      ctx.fillRect(-60, -64, 120, 120);

      ctx.translate(0, -6);
      if (booted) ctx.rotate(time * 9.5);
      const cdGrad = ctx.createLinearGradient(-50, -50, 50, 50);
      cdGrad.addColorStop(0, '#dbeafe');
      cdGrad.addColorStop(0.25, '#67e8f9');
      cdGrad.addColorStop(0.5, '#f0abfc');
      cdGrad.addColorStop(0.75, '#fde047');
      cdGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = cdGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.fill();
      // Spinning highlight wedge
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 52, 0, 0.55);
      ctx.closePath();
      ctx.fill();
      // Spindle hole
      ctx.fillStyle = '#1e2430';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Bottom LCD track strip
      ctx.fillStyle = booted ? c.screenBg : '#30403a';
      roundRectPath(ctx, -40, 52, 80, 20, 5);
      ctx.fill();
      if (booted) {
        ctx.fillStyle = c.screenDark;
        ctx.font = '700 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ESP ▶ TRK 01', 0, 65);
      }
    },

    _drawMini4WDFront(ctx, device, m, time, bootProgress, isGoldEdition) {
      const c = device.shellColors;
      const booted = bootProgress > 0.05;
      const isGold = device.shape === 'gold-4wd' || isGoldEdition;

      // Speed blur streaks behind tires when booted!
      if (booted) {
        clearShadow(ctx);
        ctx.strokeStyle = isGold ? 'rgba(255, 224, 102, 0.75)' : 'rgba(0, 229, 255, 0.75)';
        ctx.lineWidth = 2.4;
        for (let i = 0; i < 6; i++) {
          const sy = -54 + i * 21;
          const off = ((time * 280 + i * 40) % 70);
          ctx.beginPath();
          ctx.moveTo(-128 - off * 0.4, sy);
          ctx.lineTo(-95 - off * 0.4, sy);
          ctx.stroke();
        }
      }

      // 4 Chunky Rubber Slick Tires (blurring rapidly when booted!)
      const wheels = [
        [-68, -62], [66, -62], [-68, 62], [66, 62]
      ];
      wheels.forEach(([wx, wy]) => {
        ctx.fillStyle = '#17191f';
        roundRectPath(ctx, wx - 26, wy - 13, 52, 26, 7);
        ctx.fill();
        // Tire tread motion lines
        ctx.strokeStyle = booted ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 2;
        const shiftX = booted ? ((time * 180) % 14) : 0;
        for (let t = -16; t <= 16; t += 10) {
          const tx = wx + ((t + shiftX + 20) % 40) - 20;
          ctx.beginPath();
          ctx.moveTo(tx, wy - 10);
          ctx.lineTo(tx, wy + 10);
          ctx.stroke();
        }
      });

      // Front & Rear Guide Rollers (classic Tamiya blue/gold rollers!)
      const rollers = [[-102, -52], [-102, 52], [104, -50], [104, 50]];
      rollers.forEach(([rx, ry]) => {
        ctx.fillStyle = isGold ? '#ffd700' : '#00d4ff';
        ctx.beginPath();
        ctx.arc(rx, ry, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Aerodynamic Racer Cowl Body
      const grad = ctx.createLinearGradient(-105, -45, 105, 45);
      if (isGold) {
        grad.addColorStop(0, '#fff4b0');
        grad.addColorStop(0.5, '#f5c542');
        grad.addColorStop(1, '#a67608');
      } else {
        grad.addColorStop(0, c.body);
        grad.addColorStop(1, c.bodyShade);
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(106, 0);
      ctx.quadraticCurveTo(80, -44, 15, -46);
      ctx.lineTo(-86, -42);
      ctx.lineTo(-104, -22);
      ctx.lineTo(-104, 22);
      ctx.lineTo(-86, 42);
      ctx.lineTo(15, 46);
      ctx.quadraticCurveTo(80, 44, 106, 0);
      ctx.closePath();
      ctx.fill();
      clearShadow(ctx);

      // Racing stripes & canopy
      ctx.fillStyle = c.bezel;
      ctx.beginPath();
      ctx.moveTo(76, 0);
      ctx.lineTo(18, -22);
      ctx.lineTo(-42, -18);
      ctx.lineTo(-42, 18);
      ctx.lineTo(18, 22);
      ctx.closePath();
      ctx.fill();

      // Rear Wing Spoiler
      ctx.fillStyle = c.screenBg;
      roundRectPath(ctx, -106, -46, 22, 92, 5);
      ctx.fill();

      // Visible Twin Copper Motor Coils sparking orange when booted!
      ctx.fillStyle = '#252a34';
      roundRectPath(ctx, -78, -20, 32, 40, 5);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-74, -15, 24, 12);
      ctx.fillRect(-74, 3, 24, 12);
      if (booted) {
        const sparkR = 4 + Math.sin(time * 40) * 3;
        ctx.fillStyle = '#ff9f1c';
        ctx.shadowColor = '#ff5722';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(-62, -9, sparkR, 0, Math.PI * 2);
        ctx.arc(-62, 9, sparkR, 0, Math.PI * 2);
        ctx.fill();
        clearShadow(ctx);
      }
    },

    _drawControllerFront(ctx, device, m, time, bootProgress, isGoldEdition) {
      const c = device.shellColors;
      const hw = m.w / 2;
      const hh = m.h / 2;
      const booted = bootProgress > 0.05;
      const isSfc = device.shape === 'sfc-pad';

      // Cord wire out top
      clearShadow(ctx);
      ctx.strokeStyle = '#1c1f26';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(0, -hh - 16);
      ctx.stroke();

      if (isSfc) {
        // Super Famicom dogbone twin-circle silhouette
        ctx.shadowColor = 'rgba(0,0,0,0.48)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 8;
        ctx.fillStyle = isGoldEdition ? '#eab308' : c.body;
        ctx.fillRect(-58, -42, 116, 84);
        ctx.beginPath();
        ctx.arc(-64, 0, 52, 0, Math.PI * 2);
        ctx.arc(64, 0, 52, 0, Math.PI * 2);
        ctx.fill();
        clearShadow(ctx);

        // Left D-pad
        ctx.fillStyle = c.dpad;
        roundRectPath(ctx, -82, -6, 36, 12, 3);
        ctx.fill();
        roundRectPath(ctx, -70, -18, 12, 36, 3);
        ctx.fill();

        // Iconic 4-color ABXY buttons (Red, Yellow, Blue, Green!)
        const abxy = [
          { x: 64, y: -22, col: '#2563eb' }, // X Blue
          { x: 86, y: 0, col: '#dc2626' },   // A Red
          { x: 64, y: 22, col: '#eab308' },  // B Yellow
          { x: 42, y: 0, col: '#16a34a' }    // Y Green
        ];
        abxy.forEach((b, idx) => {
          const glow = booted && Math.floor(time * 8) % 4 === idx;
          ctx.fillStyle = b.col;
          if (glow) { ctx.shadowColor = b.col; ctx.shadowBlur = 14; }
          ctx.beginPath();
          ctx.arc(b.x, b.y, 10.5, 0, Math.PI * 2);
          ctx.fill();
          clearShadow(ctx);
        });
      } else {
        // Classic Famicom P1 Controller (Cream + Crimson + Gold Faceplate!)
        this._drawShellBox(ctx, m, c.body, c.bodyShade, isGoldEdition);
        ctx.fillStyle = c.bezel;
        roundRectPath(ctx, -hw + 8, -hh + 10, m.w - 16, m.h - 20, 8);
        ctx.fill();
        // Gold brushed plate
        ctx.fillStyle = '#d4af37';
        roundRectPath(ctx, -hw + 14, -hh + 16, m.w - 28, m.h - 32, 6);
        ctx.fill();

        // D-pad
        ctx.fillStyle = c.dpad;
        roundRectPath(ctx, -86, -6, 38, 12, 2);
        ctx.fill();
        roundRectPath(ctx, -73, -19, 12, 38, 2);
        ctx.fill();

        // A / B round buttons
        [[46, 12], [78, 12]].forEach(([bx, by], idx) => {
          ctx.fillStyle = '#1b1d22';
          ctx.beginPath();
          ctx.arc(bx, by, 13, 0, Math.PI * 2);
          ctx.fill();
          if (booted && Math.floor(time * 6) % 2 === idx) {
            ctx.strokeStyle = '#ffe066';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        });
      }

      // Status LED on controller when booted
      ctx.beginPath();
      ctx.arc(0, -24, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = booted ? '#39ff14' : '#3a2222';
      if (booted) { ctx.shadowColor = '#39ff14'; ctx.shadowBlur = 12; }
      ctx.fill();
      clearShadow(ctx);
    },

    _drawWatchFront(ctx, device, m, time, bootProgress, isGoldEdition) {
      const c = device.shellColors;
      const booted = bootProgress > 0.05;

      // Top & bottom resin watch straps
      ctx.fillStyle = '#15181f';
      roundRectPath(ctx, -38, -96, 76, 192, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.lineWidth = 2;
      for (let y = -82; y <= 82; y += 14) {
        if (Math.abs(y) > 46) {
          ctx.beginPath();
          ctx.moveTo(-30, y);
          ctx.lineTo(30, y);
          ctx.stroke();
        }
      }

      // Octagonal watch case
      ctx.fillStyle = isGoldEdition ? '#d4a017' : c.body;
      roundRectPath(ctx, -58, -50, 116, 100, 18);
      ctx.fill();
      clearShadow(ctx);

      // Blue/gold vintage bezel frame
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 3;
      roundRectPath(ctx, -48, -38, 96, 76, 10);
      ctx.stroke();

      // LCD screen
      ctx.fillStyle = booted ? c.screenBg : '#4f5a4c';
      roundRectPath(ctx, -40, -26, 80, 48, 5);
      ctx.fill();

      if (booted) {
        // Side emerald micro-light glow!
        const glow = ctx.createRadialGradient(-36, -2, 4, -20, -2, 52);
        glow.addColorStop(0, 'rgba(57, 255, 158, 0.52)');
        glow.addColorStop(1, 'rgba(57, 255, 158, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(-40, -26, 80, 48);

        ctx.fillStyle = c.screenDark;
        ctx.font = '700 16px monospace';
        ctx.textAlign = 'center';
        const colon = Math.floor(time * 2) % 2 === 0 ? ':' : ' ';
        ctx.fillText('19' + colon + '95', 0, 3);
        ctx.font = '700 9px monospace';
        ctx.fillText('AKIHABARA OK', 0, 16);
      }
    },

    _drawGadgetFront(ctx, device, m, time, bootProgress, isGoldEdition) {
      const c = device.shellColors;
      const hw = m.w / 2;
      const hh = m.h / 2;
      const booted = bootProgress > 0.05;
      const isPager = device.shape === 'pager';

      this._drawShellBox(ctx, m, c.body, c.bodyShade, isGoldEdition);

      // Screen bezel
      ctx.fillStyle = c.bezel;
      roundRectPath(ctx, -hw + 14, -hh + 14, m.w - 28, isPager ? 58 : 66, 8);
      ctx.fill();

      // LCD Screen
      ctx.fillStyle = booted ? c.screenBg : '#3a4a42';
      roundRectPath(ctx, -hw + 22, -hh + 22, m.w - 44, isPager ? 42 : 50, 5);
      ctx.fill();

      if (booted) {
        ctx.fillStyle = c.screenDark;
        ctx.font = '700 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(device.bootLabel, 0, -hh + (isPager ? 48 : 52));
      }

      if (isPager) {
        // 3 pager control buttons + blinking RF LED
        ctx.beginPath();
        ctx.arc(hw - 26, hh - 22, 5, 0, Math.PI * 2);
        ctx.fillStyle = booted ? (Math.floor(time * 6) % 2 === 0 ? '#00ff9d' : '#0b3b2c') : '#22332c';
        ctx.fill();

        [-44, -12, 20].forEach((bx) => {
          ctx.fillStyle = c.dpad;
          roundRectPath(ctx, bx - 12, hh - 30, 24, 14, 5);
          ctx.fill();
        });
      } else {
        // Electronic Pocket Dictionary QWERTY mini keys!
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 8; col++) {
            ctx.fillStyle = (row === 2 && col === 7) ? c.accent : '#cbd5e1';
            roundRectPath(ctx, -hw + 20 + col * 22, 10 + row * 17, 17, 12, 3);
            ctx.fill();
          }
        }
      }
    },

    _drawPocketSynthFront(ctx, device, m, time, bootProgress, isGoldEdition) {
      const c = device.shellColors;
      const hw = m.w / 2;
      const hh = m.h / 2;
      const booted = bootProgress > 0.05;

      this._drawShellBox(ctx, m, c.body, c.bodyShade, isGoldEdition);

      // Gold anodized top rail
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(-hw + 10, -hh + 8, m.w - 20, 4);

      // OLED Synth Waveform Display
      ctx.fillStyle = '#061a14';
      roundRectPath(ctx, -hw + 16, -hh + 18, 122, 46, 6);
      ctx.fill();
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (booted) {
        ctx.strokeStyle = '#00f5a0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 28; i++) {
          const x = -hw + 22 + (i / 28) * 110;
          const y = -hh + 41 + Math.sin(i * 0.7 - time * 14) * 13;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // 3 Rotary Analog Knobs on top-right
      [34, 62, 90].forEach((kx, idx) => {
        ctx.fillStyle = '#2d3345';
        ctx.beginPath();
        ctx.arc(kx, -hh + 41, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        const ang = booted ? -1.4 + Math.sin(time * 3 + idx) * 1.1 : -0.8;
        ctx.beginPath();
        ctx.moveTo(kx, -hh + 41);
        ctx.lineTo(kx + Math.cos(ang) * 9, -hh + 41 + Math.sin(ang) * 9);
        ctx.stroke();
      });

      // Mini Synth Piano Keys along bottom!
      const kw = 19;
      for (let k = 0; k < 10; k++) {
        const active = booted && (Math.floor(time * 9) % 10 === k);
        ctx.fillStyle = active ? '#ff3cac' : '#f8fafc';
        roundRectPath(ctx, -hw + 20 + k * (kw + 1), 10, kw, 44, 3);
        ctx.fill();
      }
      // Black sharp keys
      [0, 1, 3, 4, 5, 7, 8].forEach((bk) => {
        ctx.fillStyle = '#11141d';
        roundRectPath(ctx, -hw + 32 + bk * (kw + 1), 10, 12, 26, 2);
        ctx.fill();
      });
    },

    _drawBootAmbientFX(ctx, device, m, time, bootProgress) {
      const notes = device.bootTheme === 'audio' || device.bootTheme === 'synth'
        ? ['♪', '♫', '✦']
        : device.bootTheme === 'vpet'
          ? ['♥', '♪', '★']
          : device.bootTheme === 'racer'
            ? ['⚡', '★', '»']
            : ['✦', '★', 'OK!'];

      ctx.save();
      ctx.font = '700 18px sans-serif';
      ctx.textAlign = 'center';
      notes.forEach((sym, i) => {
        const phase = (time * 1.4 + i * 0.35) % 1;
        const angle = -Math.PI * 0.8 + i * 0.8;
        const dist = Math.max(m.w, m.h) * 0.48 + phase * 36;
        const nx = Math.cos(angle) * dist;
        const ny = Math.sin(angle) * dist - phase * 18;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * Math.min(1, bootProgress * 2);
        ctx.fillStyle = i % 2 === 0 ? '#ffe066' : '#39ff9e';
        ctx.fillText(sym, nx, ny);
      });
      ctx.restore();
    },

    // =========================================================================
    // BACK COVER (Step 1: Tap glowing brass latch/screw to pop open!)
    // =========================================================================
    drawDeviceBack(ctx, device, time, screwHover = false, openAnim = 0) {
      const m = this.getMetrics(device);
      const c = device.shellColors;
      const hw = m.w / 2;
      const hh = m.h / 2;

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.48)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 9;

      // Rear plastic cover shell
      const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
      grad.addColorStop(0, c.bodyShade);
      grad.addColorStop(1, '#262b36');
      ctx.fillStyle = grad;
      roundRectPath(ctx, -hw, -hh, m.w, m.h, m.r);
      ctx.fill();
      clearShadow(ctx);

      // Recessed cover seam
      ctx.strokeStyle = 'rgba(0,0,0,0.42)';
      ctx.lineWidth = 2;
      roundRectPath(ctx, -hw + 12, -hh + 12, m.w - 24, m.h - 24, Math.max(8, m.r - 8));
      ctx.stroke();

      // Rear Japanese serial label sticker
      ctx.fillStyle = 'rgba(235, 240, 245, 0.84)';
      roundRectPath(ctx, -54, -hh + 22, 108, 34, 4);
      ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.font = '700 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(device.modelCode + ' · 1995', 0, -hh + 37);
      ctx.font = '600 8px monospace';
      ctx.fillText('AKIHABARA CLINIC', 0, -hh + 50);

      // Grip ribs near bottom
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 2.4;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-36, hh - 26 + i * 5);
        ctx.lineTo(36, hh - 26 + i * 5);
        ctx.stroke();
      }

      // Corner decorative screw holes
      [[-hw + 22, -hh + 22], [hw - 22, -hh + 22], [-hw + 22, hh - 22], [hw - 22, hh - 22]].forEach(([sx, sy]) => {
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.arc(sx, sy, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // CENTER GLOWING BRASS LATCH / PHILLIPS SCREW (Tap target!)
      if (openAnim < 0.9) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
        const screwY = 12;

        // Pulsing brass invitation rings
        ctx.save();
        ctx.strokeStyle = screwHover ? '#39ff9e' : `rgba(255, 215, 0, ${0.45 + pulse * 0.5})`;
        ctx.lineWidth = screwHover ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.arc(0, screwY, 24 + pulse * 8, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = screwHover ? 'rgba(57, 255, 158, 0.45)' : `rgba(255, 180, 0, ${0.22 + pulse * 0.25})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, screwY, 34 + pulse * 10, 0, Math.PI * 2);
        ctx.stroke();

        // Brass Phillips screw head
        ctx.translate(0, screwY);
        ctx.rotate(openAnim * Math.PI * 6);
        const sGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 16);
        sGrad.addColorStop(0, '#fff4b8');
        sGrad.addColorStop(0.6, '#e5b82e');
        sGrad.addColorStop(1, '#8c6508');
        ctx.fillStyle = sGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5c4104';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Cross Phillips slot
        ctx.strokeStyle = '#3d2a02';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(8, 0);
        ctx.moveTo(0, -8);
        ctx.lineTo(0, 8);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    },

    // =========================================================================
    // POPPED-OPEN GLOWING PCB + EMPTY 16-PIN GOLD DIP SOCKET (Step 2)
    // =========================================================================
    drawDevicePCB(ctx, device, time, options = {}) {
      const m = this.getMetrics(device);
      const hw = Math.max(m.w / 2, 92);
      const hh = Math.max(m.h / 2, 74);
      const w = hw * 2;
      const h = hh * 2;
      const theme = device.pcbTheme || 'emerald';
      const snapReady = !!options.snapReady;
      const installedChip = options.installedChip || null;
      const shortFlash = options.shortFlash || 0;

      const palette = {
        emerald: { bg: '#0c5234', bgDark: '#073521', trace: '#27c27c', pulse: '#6dffb8' },
        cobalt:  { bg: '#0d3b66', bgDark: '#07223d', trace: '#38bdf8', pulse: '#93e5ff' },
        crimson: { bg: '#6e1423', bgDark: '#420a14', trace: '#fb7185', pulse: '#fda4af' },
        gold:    { bg: '#1a1922', bgDark: '#0d0c12', trace: '#d4af37', pulse: '#fff099' }
      }[theme] || { bg: '#0c5234', bgDark: '#073521', trace: '#27c27c', pulse: '#6dffb8' };

      ctx.save();

      // Open plastic outer shell rim
      ctx.shadowColor = 'rgba(0,0,0,0.52)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 9;
      ctx.fillStyle = device.shellColors.bodyShade;
      roundRectPath(ctx, -hw - 8, -hh - 8, w + 16, h + 16, 16);
      ctx.fill();
      clearShadow(ctx);

      // PCB Substrate
      const pcbGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
      pcbGrad.addColorStop(0, palette.bg);
      pcbGrad.addColorStop(1, palette.bgDark);
      ctx.fillStyle = pcbGrad;
      roundRectPath(ctx, -hw, -hh, w, h, 10);
      ctx.fill();

      // PCB Copper Traces radiating from central DIP socket
      ctx.strokeStyle = palette.trace;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55;
      const traceLines = [
        [[-34, -18], [-64, -18], [-76, -42]],
        [[-34, 0],   [-78, 0]],
        [[-34, 18],  [-62, 18], [-74, 44]],
        [[34, -18],  [64, -18], [76, -42]],
        [[34, 0],    [78, 0]],
        [[34, 18],   [62, 18], [74, 44]],
        [[-14, -28], [-14, -56], [-48, -56]],
        [[14, -28],  [14, -56],  [48, -56]],
        [[-14, 28],  [-14, 56],  [-48, 56]],
        [[14, 28],   [14, 56],   [48, 56]]
      ];
      traceLines.forEach((pts) => {
        ctx.beginPath();
        pts.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        // Gold via pad at end
        const last = pts[pts.length - 1];
        ctx.fillStyle = '#e5b82e';
        ctx.beginPath();
        ctx.arc(last[0], last[1], 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Animated electricity pulses gliding along traces!
      const pulseT = (time * 1.4) % 1;
      ctx.fillStyle = shortFlash > 0 ? '#ff3cac' : palette.pulse;
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 8;
      traceLines.forEach((pts, idx) => {
        const p = (pulseT + idx * 0.17) % 1;
        const a = pts[0];
        const b = pts[1];
        const px = a[0] + (b[0] - a[0]) * p;
        const py = a[1] + (b[1] - a[1]) * p;
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.fill();
      });
      clearShadow(ctx);

      // Electrolytic Capacitors (top-left & bottom-right)
      [[-hw + 22, -hh + 22, '#2563eb'], [hw - 22, hh - 22, '#f59e0b']].forEach(([cx, cy, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx, cy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy); ctx.lineTo(cx + 5, cy);
        ctx.moveTo(cx, cy - 5); ctx.lineTo(cx, cy + 5);
        ctx.stroke();
      });

      // Silver Quartz Crystal Oscillator
      ctx.fillStyle = '#cbd5e1';
      roundRectPath(ctx, -hw + 14, hh - 28, 28, 13, 6);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Spinning Diagnostic Cooling Fan on Shift 2 & Shift 3!
      if (device.tier >= 2) {
        const fx = hw - 24;
        const fy = -hh + 24;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.fillStyle = '#111622';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(time * (device.tier === 3 ? 16 : 10));
        ctx.fillStyle = device.tier === 3 ? '#ffd700' : '#38bdf8';
        for (let b = 0; b < 5; b++) {
          ctx.rotate((Math.PI * 2) / 5);
          ctx.beginPath();
          ctx.ellipse(7, 0, 7, 3, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Silkscreen PCB version label
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.font = '700 9px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('REV-95 ' + device.modelCode, -hw + 10, -hh + 13);

      // =====================================================================
      // CENTRAL 16-PIN GOLD DIP CHIP SOCKET
      // =====================================================================
      const sockW = 92;
      const sockH = 54;
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.6);

      // Socket halo glow (bright green when dragging chip over it!)
      ctx.save();
      if (shortFlash > 0) {
        ctx.strokeStyle = '#ff2a85';
        ctx.shadowColor = '#ff2a85';
        ctx.shadowBlur = 24;
        ctx.lineWidth = 4;
      } else if (snapReady) {
        ctx.strokeStyle = '#00ff88';
        ctx.shadowColor = '#00ff88';
        ctx.shadowBlur = 26;
        ctx.lineWidth = 4;
      } else {
        ctx.strokeStyle = `rgba(255, 215, 0, ${0.45 + pulse * 0.5})`;
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 14 + pulse * 10;
        ctx.lineWidth = 2.5;
      }
      roundRectPath(ctx, -sockW / 2 - 5, -sockH / 2 - 5, sockW + 10, sockH + 10, 9);
      ctx.stroke();
      ctx.restore();

      // Socket dark plastic housing
      ctx.fillStyle = '#12151e';
      roundRectPath(ctx, -sockW / 2, -sockH / 2, sockW, sockH, 5);
      ctx.fill();

      // Alignment notch on left side of socket
      ctx.fillStyle = palette.bgDark;
      ctx.beginPath();
      ctx.arc(-sockW / 2, 0, 7, -Math.PI / 2, Math.PI / 2);
      ctx.fill();

      // 16 Gold Socket Pin Receptors (8 top + 8 bottom)
      for (let p = 0; p < 8; p++) {
        const px = -sockW / 2 + 11 + p * 10;
        [-sockH / 2 + 5, sockH / 2 - 5].forEach((py) => {
          ctx.fillStyle = snapReady ? '#00ff88' : '#ffd700';
          ctx.beginPath();
          ctx.arc(px, py, 2.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0a0c12';
          ctx.beginPath();
          ctx.arc(px, py, 1.1, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      if (installedChip) {
        // Seated DIP Microchip!
        this.drawMicrochip(ctx, 0, 0, sockW - 8, sockH - 12, installedChip.key, installedChip.icCode, shortFlash > 0);
      } else {
        // Prompt inside empty socket
        ctx.fillStyle = snapReady ? '#00ff88' : 'rgba(255, 224, 102, 0.92)';
        ctx.font = '700 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(snapReady ? 'SNAP READY!' : 'DIP-16 SOCKET', 0, 4);
      }

      ctx.restore();
    },

    /**
     * Reusable chunky DIP Microchip graphic (used in flight & seated in socket)
     */
    drawMicrochip(ctx, cx, cy, w, h, keyLabel, icCode, isShorting = false) {
      ctx.save();
      ctx.translate(cx, cy);

      // Metallic silver DIP legs top & bottom
      ctx.fillStyle = '#cbd5e1';
      for (let p = 0; p < 8; p++) {
        const px = -w / 2 + 7 + p * ((w - 14) / 7);
        ctx.fillRect(px - 2, -h / 2 - 5, 4, 6);
        ctx.fillRect(px - 2, h / 2 - 1, 4, 6);
      }

      // Black epoxy IC body
      ctx.fillStyle = isShorting ? '#ff2a85' : '#1b1f2a';
      ctx.strokeStyle = isShorting ? '#ffffff' : '#4b5563';
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 4);
      ctx.fill();
      ctx.stroke();

      // Notch
      ctx.fillStyle = '#374151';
      ctx.beginPath();
      ctx.arc(-w / 2, 0, 5.5, -Math.PI / 2, Math.PI / 2);
      ctx.fill();

      // Gold/Silver Silkscreen
      ctx.fillStyle = '#ffe066';
      ctx.font = '800 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CHIP ' + keyLabel, 0, 1);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.font = '600 8px monospace';
      ctx.fillText(icCode || 'AKI-95', 0, 12);

      ctx.restore();
    }
  };

  // =========================================================================
  // 4. INTERACTIVE ESD WORKBENCH STAGE CANVAS
  // =========================================================================
  class WorkbenchStage {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.callbacks = callbacks;

      this.w = 0;
      this.h = 0;
      this.device = null;
      this.shift = 1;
      this.state = 'IDLE'; // IDLE | INTRO_SLIDE | CLOSED | OPENING | PCB_READY | CHIP_FLYING | BOOT_SUCCESS | SHORT_CIRCUIT

      this.stateTime = 0;
      this.screwHover = false;
      this.snapReady = false;
      this.installedChip = null;
      this.isGoldBoot = false;

      // Chip flight animation
      this.flyingChip = null; // { startX, startY, key, icCode, t, duration, onLand }

      // Particles: sparks, purple magic smoke, glitch text, cartoon coiled spring!
      this.sparks = [];
      this.smokePuffs = [];
      this.springs = [];
      this.glitchTags = [];
      this.shakeTime = 0;
      this.shortFlash = 0;

      // Cached geometry for hit testing
      this.centerX = 0;
      this.centerY = 0;
      this.deviceScale = 1;

      this._bindEvents();
    }

    _bindEvents() {
      if (!this.canvas) return;
      this.canvas.addEventListener('pointermove', (e) => {
        if (this.state !== 'CLOSED') {
          this.screwHover = false;
          this.canvas.style.cursor = 'default';
          return;
        }
        const hit = this.hitTestDevice(e.clientX, e.clientY);
        this.screwHover = hit;
        this.canvas.style.cursor = hit ? 'pointer' : 'default';
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.state === 'CLOSED' && this.hitTestDevice(e.clientX, e.clientY)) {
          if (this.callbacks.onOpenCover) this.callbacks.onOpenCover();
        }
      });
    }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      this.w = Math.max(1, rect.width);
      this.h = Math.max(1, rect.height);
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.centerX = this.w * 0.5;
      this.centerY = this.h * 0.51;
      const minDim = Math.min(this.w * 0.84, this.h * 0.88);
      this.deviceScale = Math.max(0.62, Math.min(1.18, minDim / 230));
    }

    setShift(shift) {
      this.shift = shift || 1;
    }

    loadDevice(device) {
      this.device = device;
      this.state = 'INTRO_SLIDE';
      this.stateTime = 0;
      this.installedChip = null;
      this.snapReady = false;
      this.isGoldBoot = false;
      this.flyingChip = null;
      this.sparks = [];
      this.smokePuffs = [];
      this.springs = [];
      this.glitchTags = [];
      this.shakeTime = 0;
      this.shortFlash = 0;
    }

    triggerOpenCover() {
      if (this.state !== 'CLOSED') return;
      this.state = 'OPENING';
      this.stateTime = 0;
      this.screwHover = false;
      this.canvas.style.cursor = 'default';
      // Small metallic burst around brass screw
      this._spawnSparks(this.centerX, this.centerY + 12 * this.deviceScale, 12, '#ffe066');
    }

    setSnapReady(isReady) {
      this.snapReady = !!isReady;
    }

    /**
     * Launch chip along parabolic arc from screen coordinates (startClientX, startClientY) into DIP socket
     */
    launchChipToSocket(startClientX, startClientY, chipChoice, onLand) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = startClientX !== null ? (startClientX - rect.left) : this.centerX;
      const sy = startClientY !== null ? (startClientY - rect.top) : this.h + 20;

      this.state = 'CHIP_FLYING';
      this.stateTime = 0;
      this.snapReady = false;
      this.flyingChip = {
        startX: sx,
        startY: sy,
        key: chipChoice.key,
        icCode: chipChoice.icCode,
        t: 0,
        duration: 0.34,
        onLand: onLand
      };
    }

    triggerBootSuccess(chipChoice, isGoldEdition = false) {
      this.installedChip = chipChoice;
      this.isGoldBoot = isGoldEdition;
      this.state = 'BOOT_SUCCESS';
      this.stateTime = 0;
      this._spawnSparks(this.centerX, this.centerY, isGoldEdition ? 44 : 28, isGoldEdition ? '#ffd700' : '#39ff9e');
    }

    triggerShortCircuit(chipChoice) {
      this.installedChip = chipChoice;
      this.state = 'SHORT_CIRCUIT';
      this.stateTime = 0;
      this.shakeTime = 0.52;
      this.shortFlash = 0.65;

      // Electric magenta/cyan sparks
      this._spawnSparks(this.centerX, this.centerY, 34, '#ff3cac');
      this._spawnSparks(this.centerX, this.centerY, 18, '#00e5ff');

      // Cartoon oversized coiled spring popping SKY-HIGH!
      this.springs.push({
        x: this.centerX,
        y: this.centerY - 8,
        vx: (Math.random() > 0.5 ? 1 : -1) * (55 + Math.random() * 65),
        vy: -420,
        rot: 0,
        vrot: (Math.random() > 0.5 ? 1 : -1) * 11,
        life: 0,
        maxLife: 1.65
      });

      // Billowing multi-puff PURPLE MAGIC SMOKE clouds!
      for (let i = 0; i < 22; i++) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
        const spd = 35 + Math.random() * 95;
        this.smokePuffs.push({
          x: this.centerX + (Math.random() - 0.5) * 44,
          y: this.centerY + (Math.random() - 0.5) * 20,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 24,
          r: 14 + Math.random() * 20,
          grow: 22 + Math.random() * 18,
          life: 0,
          maxLife: 1.3 + Math.random() * 0.9,
          hue: 274 + Math.random() * 34
        });
      }

      // Floating (X_X) & BOING! comic callouts
      this.glitchTags.push(
        { text: 'BOING!', x: this.centerX + 34, y: this.centerY - 38, vy: -75, color: '#ffe066', life: 0, maxLife: 1.15 },
        { text: '(X_X)', x: this.centerX - 42, y: this.centerY - 22, vy: -52, color: '#ff4ecd', life: 0, maxLife: 1.30 },
        { text: 'BZZT!', x: this.centerX + 5, y: this.centerY - 62, vy: -60, color: '#00e5ff', life: 0, maxLife: 1.0 }
      );
    }

    resetToPcbReady() {
      this.installedChip = null;
      this.state = 'PCB_READY';
      this.stateTime = 0;
      this.snapReady = false;
    }

    hitTestDevice(clientX, clientY) {
      if (!this.canvas || !this.device) return false;
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const m = DeviceArtRenderer.getMetrics(this.device);
      const halfW = (m.w * 0.5 + 24) * this.deviceScale;
      const halfH = (m.h * 0.5 + 24) * this.deviceScale;
      return Math.abs(x - this.centerX) <= halfW && Math.abs(y - this.centerY) <= halfH;
    }

    isPointOverSocket(clientX, clientY) {
      if (!this.canvas || this.state !== 'PCB_READY') return false;
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const dist = Math.hypot(x - this.centerX, y - this.centerY);
      return dist <= 92 * this.deviceScale;
    }

    _spawnSparks(x, y, count, color) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 230;
        this.sparks.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          color: i % 3 === 0 ? '#ffffff' : color,
          size: 2 + Math.random() * 3.2,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.42
        });
      }
    }

    update(dt, time) {
      if (!this.ctx) return;
      if (this.w < 40 || this.h < 40) {
        this.resize();
        if (this.w < 40 || this.h < 40) return;
      }
      this.stateTime += dt;
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shortFlash > 0) this.shortFlash = Math.max(0, this.shortFlash - dt);

      // State transitions
      if (this.state === 'INTRO_SLIDE' && this.stateTime >= 0.30) {
        this.state = 'CLOSED';
        this.stateTime = 0;
      } else if (this.state === 'OPENING' && this.stateTime >= 0.36) {
        this.state = 'PCB_READY';
        this.stateTime = 0;
        if (this.callbacks.onPcbRevealed) this.callbacks.onPcbRevealed();
      } else if (this.state === 'CHIP_FLYING' && this.flyingChip) {
        this.flyingChip.t += dt / this.flyingChip.duration;
        if (this.flyingChip.t >= 1) {
          const cb = this.flyingChip.onLand;
          this.flyingChip = null;
          if (cb) cb();
        }
      }

      // Update particles
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 420 * dt;
        if (s.life >= s.maxLife) this.sparks.splice(i, 1);
      }

      for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
        const p = this.smokePuffs[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.25, dt);
        p.vy -= 14 * dt;
        p.r += p.grow * dt;
        if (p.life >= p.maxLife) this.smokePuffs.splice(i, 1);
      }

      for (let i = this.springs.length - 1; i >= 0; i--) {
        const sp = this.springs[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 680 * dt;
        sp.rot += sp.vrot * dt;
        if (sp.life >= sp.maxLife) this.springs.splice(i, 1);
      }

      for (let i = this.glitchTags.length - 1; i >= 0; i--) {
        const g = this.glitchTags[i];
        g.life += dt;
        g.y += g.vy * dt;
        g.vy *= Math.pow(0.2, dt);
        if (g.life >= g.maxLife) this.glitchTags.splice(i, 1);
      }

      this._render(time);
    }

    _render(time) {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;

      ctx.save();
      // Micro screen-shake on short circuit
      if (this.shakeTime > 0) {
        const mag = (this.shakeTime / 0.52) * 9;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // 1. ESD Anti-Static Rubber Repair Mat
      this._drawESDMat(ctx, w, h, time);

      // 2. Ambient Bench Tools (Magnetic Screw Dish + Soldering Iron Stand)
      this._drawBenchTools(ctx, w, h, time);

      // 3. Active Device Rendering
      if (this.device) {
        this._drawActiveDevice(ctx, time);
      }

      // 4. Flying DIP Chip Arc
      if (this.flyingChip) {
        const t = easeOutCubic(this.flyingChip.t);
        const x = this.flyingChip.startX + (this.centerX - this.flyingChip.startX) * t;
        const y = this.flyingChip.startY + (this.centerY - this.flyingChip.startY) * t - Math.sin(t * Math.PI) * 75;
        const sc = (1.15 - 0.15 * t) * this.deviceScale;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sc, sc);
        ctx.rotate((1 - t) * -0.22);
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 16;
        DeviceArtRenderer.drawMicrochip(ctx, 0, 0, 84, 42, this.flyingChip.key, this.flyingChip.icCode, false);
        ctx.restore();
      }

      // 5. Electric Short-Circuit Arcs
      if (this.shortFlash > 0.1) {
        this._drawElectricArcs(ctx, this.centerX, this.centerY, time);
      }

      // 6. Billowing Purple Magic Smoke Clouds
      this.smokePuffs.forEach((p) => {
        const alpha = Math.sin((p.life / p.maxLife) * Math.PI) * 0.72;
        const grad = ctx.createRadialGradient(p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.1, p.x, p.y, p.r);
        grad.addColorStop(0, `hsla(${p.hue}, 92%, 74%, ${alpha})`);
        grad.addColorStop(0.55, `hsla(${p.hue - 10}, 78%, 48%, ${alpha * 0.85})`);
        grad.addColorStop(1, `hsla(${p.hue - 20}, 70%, 24%, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // 7. Cartoon Oversized Metallic Coiled Spring!
      this.springs.forEach((sp) => {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.rot);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        for (let i = -3; i <= 3; i++) {
          const y0 = i * 9;
          ctx.moveTo(-16, y0);
          ctx.bezierCurveTo(-16, y0 - 7, 16, y0 - 7, 16, y0 + 2);
          ctx.bezierCurveTo(16, y0 + 8, -14, y0 + 8, -14, y0 + 9);
        }
        ctx.stroke();
        ctx.restore();
      });

      // 8. Soldering Sparks
      this.sparks.forEach((s) => {
        const a = 1 - s.life / s.maxLife;
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      clearShadow(ctx);

      // 9. Comic Glitch Callouts: BOING! / (X_X) / BZZT!
      this.glitchTags.forEach((g) => {
        const a = Math.min(1, (1 - g.life / g.maxLife) * 1.6);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = '900 20px "Noto Sans TC", monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#090b12';
        ctx.lineWidth = 4.5;
        ctx.strokeText(g.text, g.x, g.y);
        ctx.fillStyle = g.color;
        ctx.fillText(g.text, g.x, g.y);
        ctx.restore();
      });

      ctx.restore();
    }

    _drawESDMat(ctx, w, h, time) {
      // Deep textured teal-slate ESD anti-static rubber mat
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      if (this.shift === 1) {
        bg.addColorStop(0, '#133a3d');
        bg.addColorStop(1, '#0a1e24');
      } else if (this.shift === 2) {
        bg.addColorStop(0, '#102e44');
        bg.addColorStop(1, '#091626');
      } else {
        bg.addColorStop(0, '#1c1836');
        bg.addColorStop(1, '#0b0a18');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle overhead warm bench lamp spotlight pool
      const lamp = ctx.createRadialGradient(w * 0.5, h * 0.48, 12, w * 0.5, h * 0.48, Math.min(w, h) * 0.55);
      lamp.addColorStop(0, 'rgba(255, 245, 210, 0.085)');
      lamp.addColorStop(1, 'rgba(255, 245, 210, 0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, w, h);

      // ESD Mat subtle technical border & bottom millimeter ruler ticks
      ctx.strokeStyle = 'rgba(130, 220, 210, 0.13)';
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, 10, 8, w - 20, h - 16, 10);
      ctx.stroke();

      // Corner crosshair alignment markers
      ctx.strokeStyle = 'rgba(130, 220, 210, 0.20)';
      const step = 20;
      for (let x = 28; x < w - 28; x += step) {
        const tall = ((x - 28) / step) % 5 === 0 ? 8 : 4;
        ctx.beginPath();
        ctx.moveTo(x, h - 9);
        ctx.lineTo(x, h - 9 - tall);
        ctx.stroke();
      }

      // ESD Ground Snap Stud (top-right corner)
      const gx = w - 28;
      const gy = 24;
      ctx.fillStyle = '#d4af37';
      ctx.beginPath();
      ctx.arc(gx, gy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.arc(gx, gy, 3, 0, Math.PI * 2);
      ctx.fill();
      // Coiled yellow ground cord leaving right edge
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(gx + 6, gy);
      ctx.quadraticCurveTo(w - 10, gy + 10, w, gy + 4);
      ctx.stroke();

      // Subtle ESD mat print label
      ctx.fillStyle = 'rgba(160, 235, 225, 0.22)';
      ctx.font = '700 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('ESD SAFE MAT · AKIHABARA CLINIC 1995', 20, h - 22);
    }

    _drawBenchTools(ctx, w, h, time) {
      if (w < 360) return;

      // Top-left Magnetic Screw Dish (holds unscrewed brass screw once cover pops open!)
      const dx = 46;
      const dy = 44;
      ctx.save();
      ctx.fillStyle = '#2b3340';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx, dy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1b212b';
      ctx.beginPath();
      ctx.arc(dx, dy, 16, 0, Math.PI * 2);
      ctx.fill();

      if (this.state === 'PCB_READY' || this.state === 'CHIP_FLYING' || this.state === 'BOOT_SUCCESS' || this.state === 'SHORT_CIRCUIT') {
        // Resting brass screw inside magnetic dish!
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.arc(dx + 3, dy - 2, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Right-edge Soldering Iron resting on stand with softly glowing warm tip
      const sx = w - 42;
      const sy = h * 0.56;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.42);
      // Handle
      ctx.fillStyle = '#1e3a5f';
      roundRectPath(ctx, -6, 0, 12, 46, 5);
      ctx.fill();
      // Metal barrel
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-3, -28, 6, 30);
      // Glowing heated tip
      const glow = 0.65 + 0.35 * Math.sin(time * 4.5);
      ctx.fillStyle = `rgba(255, 110, 48, ${glow})`;
      ctx.shadowColor = '#ff5722';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(-3, -28);
      ctx.lineTo(0, -40);
      ctx.lineTo(3, -28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawActiveDevice(ctx, time) {
      const cx = this.centerX;
      const cy = this.centerY;
      const sc = this.deviceScale;

      if (this.state === 'INTRO_SLIDE') {
        const t = easeOutBack(this.stateTime / 0.30);
        const startX = -140;
        const x = startX + (cx - startX) * t;
        ctx.save();
        ctx.translate(x, cy);
        ctx.scale(sc, sc);
        DeviceArtRenderer.drawDeviceBack(ctx, this.device, time, false, 0);
        ctx.restore();
      } else if (this.state === 'CLOSED') {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        DeviceArtRenderer.drawDeviceBack(ctx, this.device, time, this.screwHover, 0);
        ctx.restore();

        // Floating crisp tactile action prompt below device
        const m = DeviceArtRenderer.getMetrics(this.device);
        const bob = Math.sin(time * 5) * 3;
        const promptY = Math.min(this.h - 24, cy + m.h * 0.5 * sc + 26 + bob);
        ctx.save();
        ctx.translate(cx, promptY);
        ctx.fillStyle = 'rgba(10, 18, 28, 0.88)';
        ctx.strokeStyle = this.screwHover ? '#39ff9e' : '#ffd700';
        ctx.lineWidth = 2;
        roundRectPath(ctx, -112, -17, 224, 34, 17);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = this.screwHover ? '#39ff9e' : '#ffe88a';
        ctx.font = '700 13px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔧 點擊螺絲 · 拆開背蓋檢修', 0, 5);
        ctx.restore();
      } else if (this.state === 'OPENING') {
        const t = easeOutCubic(this.stateTime / 0.36);
        // Reveal PCB underneath
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        DeviceArtRenderer.drawDevicePCB(ctx, this.device, time, { snapReady: false });
        ctx.restore();

        // Sliding back cover peeling cleanly to upper-left!
        ctx.save();
        ctx.translate(cx - t * 175 * sc, cy - t * 44 * sc);
        ctx.rotate(-t * 0.36);
        ctx.scale(sc * (1 - t * 0.25), sc * (1 - t * 0.25));
        ctx.globalAlpha = 1 - t * 0.38;
        DeviceArtRenderer.drawDeviceBack(ctx, this.device, time, false, t);
        ctx.restore();
      } else if (this.state === 'PCB_READY' || this.state === 'CHIP_FLYING' || this.state === 'SHORT_CIRCUIT') {
        // Resting popped-off back cover parked neatly on the left side of the mat
        if (this.w >= 460) {
          ctx.save();
          ctx.translate(cx - 178 * sc, cy - 16 * sc);
          ctx.rotate(-0.22);
          ctx.scale(sc * 0.56, sc * 0.56);
          ctx.globalAlpha = 0.62;
          DeviceArtRenderer.drawDeviceBack(ctx, this.device, time, false, 1);
          ctx.restore();
        }

        // Open PCB center stage!
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        DeviceArtRenderer.drawDevicePCB(ctx, this.device, time, {
          snapReady: this.snapReady,
          installedChip: this.installedChip,
          shortFlash: this.shortFlash
        });
        ctx.restore();
      } else if (this.state === 'BOOT_SUCCESS') {
        // Flip cleanly from soldered PCB -> Front face alive & booting!
        const flipT = Math.min(1, this.stateTime / 0.42);
        const bootProgress = Math.max(0, (this.stateTime - 0.30) / 1.0);
        const scaleX = flipT < 0.5 ? (1 - flipT * 2) : ((flipT - 0.5) * 2);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc * Math.max(0.05, scaleX), sc);
        if (flipT < 0.5) {
          DeviceArtRenderer.drawDevicePCB(ctx, this.device, time, {
            installedChip: this.installedChip
          });
        } else {
          DeviceArtRenderer.drawDeviceFront(ctx, this.device, time, bootProgress, this.isGoldBoot);
        }
        ctx.restore();

        // Celebratory "POWER ON!" badge positioned cleanly above device top edge
        if (bootProgress > 0.1) {
          const m = DeviceArtRenderer.getMetrics(this.device);
          const pop = easeOutBack(Math.min(1, bootProgress * 2.2));
          const badgeY = Math.max(24, cy - (m.h * 0.5 * sc + 24));
          ctx.save();
          ctx.translate(cx, badgeY);
          ctx.scale(pop, pop);
          ctx.fillStyle = this.isGoldBoot ? 'rgba(42, 30, 6, 0.92)' : 'rgba(8, 32, 22, 0.92)';
          ctx.strokeStyle = this.isGoldBoot ? '#ffd700' : '#39ff9e';
          ctx.lineWidth = 2;
          roundRectPath(ctx, -118, -15, 236, 30, 15);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = this.isGoldBoot ? '#ffe88a' : '#39ff9e';
          ctx.font = '800 13px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(this.isGoldBoot ? '★ 2×連擊 · 金箔限定修復！' : '⚡ 開機測試成功 · 上架展示櫃！', 0, 5);
          ctx.restore();
        }
      }
    }

    _drawElectricArcs(ctx, cx, cy, time) {
      ctx.save();
      for (let b = 0; b < 5; b++) {
        ctx.strokeStyle = b % 2 === 0 ? '#00f0ff' : '#ff3cac';
        ctx.lineWidth = 2.4;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        let x = cx + (Math.random() - 0.5) * 24;
        let y = cy + (Math.random() - 0.5) * 16;
        ctx.moveTo(x, y);
        const angle = (b / 5) * Math.PI * 2 + time * 8;
        for (let seg = 1; seg <= 4; seg++) {
          x += Math.cos(angle) * 20 + (Math.random() - 0.5) * 22;
          y += Math.sin(angle) * 20 + (Math.random() - 0.5) * 22;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // =========================================================================
  // 5. GLASS SHELF MINIATURE & INSPECTOR PREVIEW RENDERERS
  // =========================================================================
  function renderDeviceThumbnail(canvas, device, options = {}) {
    if (!canvas || !device) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = options.size || 64;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const m = DeviceArtRenderer.getMetrics(device);
    const maxDim = Math.max(m.w, m.h);
    const sc = (size * 0.78) / maxDim;

    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.scale(sc, sc);
    if (options.locked) {
      ctx.globalAlpha = 0.24;
      ctx.filter = 'grayscale(100%) brightness(0.45)';
    }
    DeviceArtRenderer.drawDeviceFront(
      ctx,
      device,
      options.time || 1.2,
      options.locked ? 0 : 1.0,
      !!options.isGold
    );
    ctx.restore();
  }

  window.AkihabaraBackdrop = AkihabaraBackdrop;
  window.OscilloscopeCanvas = OscilloscopeCanvas;
  window.DeviceArtRenderer = DeviceArtRenderer;
  window.WorkbenchStage = WorkbenchStage;
  window.renderDeviceThumbnail = renderDeviceThumbnail;
})();
