/**
 * RETRO TECH CLINIC: AKIHABARA '95
 * Main Game Controller:
 *  - Shift progression (Shift 1 -> 2 -> 3)
 *  - 3-Step tactile bench loop (Pop Cover -> Snap/Drag DIP Chip -> Boot / Cartoon Chaos)
 *  - 2x Soldering Combo & Gold Foil collector unlocks
 *  - Persistent Glass Display Shelf (localStorage) + Interactive Close-Up Inspector
 *  - End-of-Shift Debrief & Diagnostic Study Log
 */

(function () {
  'use strict';

  const STORAGE_KEY = 'retro_tech_clinic_akihabara95_v1';

  class RetroTechClinicGame {
    constructor() {
      this.audio = new window.AudioEngine();
      this.questionEngine = new window.QuestionEngine(window.QUESTION_BANK, window.RETRO_DEVICES);

      // Persistent collection state
      this.storage = this._loadStorage();

      // Configurable wrong-chip behavior: 'retry' (default) | 'advance'
      this.wrongMode = 'retry';

      // Active shift session state
      this.tickets = [];
      this.currentIndex = 0;
      this.currentShift = 1;
      this.combo = 0;
      this.maxCombo = 0;
      this.goldEarnedThisRun = 0;
      this.sessionLog = []; // [{ ticket, attempts, firstPass, wrongChoices, gold, patched }]
      this.ticketState = null; // per-ticket runtime tracker
      this.autoAdvanceTimer = null;
      this.isBusy = false;

      // Drag-and-drop state
      this.dragState = null;

      // Inspector modal animation state
      this.inspectorDevice = null;
      this.inspectorIsGold = false;
      this.inspectorBootTime = 0;

      // Canvas renderers
      this.backdrop = null;
      this.oscilloscope = null;
      this.workbench = null;

      // Loop timing
      this.lastFrameTime = performance.now();
      this.elapsedTime = 0;

      this._cacheDom();
      this._initRenderers();
      this._bindUI();
      this._updateTitleStats();
      this._startAnimLoop();
    }

    // =========================================================================
    // STORAGE (GLASS DISPLAY SHELF PERSISTENCE)
    // =========================================================================
    _loadStorage() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            unlocked: parsed.unlocked || {},
            bestRank: parsed.bestRank || null,
            totalRepaired: parsed.totalRepaired || 0
          };
        }
      } catch (e) {}
      return { unlocked: {}, bestRank: null, totalRepaired: 0 };
    }

    _saveStorage() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.storage));
      } catch (e) {}
    }

    _recordShelfUnlock(deviceId, isGold, isPatched) {
      const prev = this.storage.unlocked[deviceId] || { count: 0, gold: false, patched: false };
      this.storage.unlocked[deviceId] = {
        count: prev.count + 1,
        gold: prev.gold || !!isGold,
        patched: prev.gold || !isPatched ? false : (prev.count === 0 ? true : prev.patched)
      };
      this.storage.totalRepaired += 1;
      this._saveStorage();
    }

    _updateBestRank(rankLetter) {
      const order = { S: 4, A: 3, B: 2, C: 1 };
      const cur = order[this.storage.bestRank] || 0;
      if ((order[rankLetter] || 0) > cur) {
        this.storage.bestRank = rankLetter;
        this._saveStorage();
      }
    }

    // =========================================================================
    // DOM CACHE & RENDERERS
    // =========================================================================
    _cacheDom() {
      this.dom = {
        body: document.body,
        titleScreen: document.getElementById('title-screen'),
        workbenchScreen: document.getElementById('workbench-screen'),
        modeRetryBtn: document.getElementById('mode-retry-btn'),
        modeAdvanceBtn: document.getElementById('mode-advance-btn'),
        btnStartShift: document.getElementById('btn-start-shift'),
        btnOpenTitleShelf: document.getElementById('btn-open-title-shelf'),
        titleShelfCount: document.getElementById('title-shelf-count'),
        titleGoldCount: document.getElementById('title-gold-count'),
        titleBestRank: document.getElementById('title-best-rank'),

        hudShiftName: document.getElementById('hud-shift-name'),
        hudTicketProgress: document.getElementById('hud-ticket-progress'),
        hudComboBadge: document.getElementById('hud-combo-badge'),
        btnMobileShelf: document.getElementById('btn-mobile-shelf'),
        mobileShelfCount: document.getElementById('mobile-shelf-count'),
        btnToggleBgm: document.getElementById('btn-toggle-bgm'),
        btnToggleSfx: document.getElementById('btn-toggle-sfx'),
        btnBackTitle: document.getElementById('btn-back-title'),

        crtMonitor: document.getElementById('crt-monitor'),
        crtStatusTag: document.getElementById('crt-status-tag'),
        crtTopicTag: document.getElementById('crt-topic-tag'),
        crtPromptText: document.getElementById('crt-prompt-text'),
        crtDiagnosticBox: document.getElementById('crt-diagnostic-box'),
        crtDiagnosticText: document.getElementById('crt-diagnostic-text'),
        btnCrtNext: document.getElementById('btn-crt-next'),

        liveShelfCounter: document.getElementById('live-shelf-counter'),
        liveShelfGrid: document.getElementById('live-shelf-grid'),

        deviceModelCode: document.getElementById('device-model-code'),
        deviceNameZh: document.getElementById('device-name-zh'),
        deviceSymptomZh: document.getElementById('device-symptom-zh'),
        btnPopCover: document.getElementById('btn-pop-cover'),
        btnSkipBoot: document.getElementById('btn-skip-boot'),

        trayHintText: document.getElementById('tray-hint-text'),
        chipGrid: document.getElementById('chip-grid'),

        dragGhost: document.getElementById('drag-ghost-chip'),
        dragGhostLabel: document.getElementById('drag-ghost-label'),
        dragGhostSub: document.getElementById('drag-ghost-sub'),
        benchToast: document.getElementById('bench-toast'),

        shiftBanner: document.getElementById('shift-banner-overlay'),
        shiftBannerEn: document.getElementById('shift-banner-en'),
        shiftBannerZh: document.getElementById('shift-banner-zh'),
        shiftBannerDesc: document.getElementById('shift-banner-desc'),

        shelfModal: document.getElementById('shelf-modal'),
        shelfModalGrid: document.getElementById('shelf-modal-grid'),

        inspectorModal: document.getElementById('inspector-modal'),
        inspectorTitle: document.getElementById('inspector-title'),
        inspectorCanvas: document.getElementById('inspector-canvas'),
        inspectorBadges: document.getElementById('inspector-badges'),
        inspectorNote: document.getElementById('inspector-note'),
        btnReplayBoot: document.getElementById('btn-replay-boot'),

        debriefModal: document.getElementById('debrief-modal'),
        debriefRankLetter: document.getElementById('debrief-rank-letter'),
        debriefRankTitle: document.getElementById('debrief-rank-title'),
        statFirstPass: document.getElementById('stat-first-pass'),
        statAccuracy: document.getElementById('stat-accuracy'),
        statMaxCombo: document.getElementById('stat-max-combo'),
        statGoldEarned: document.getElementById('stat-gold-earned'),
        tabDebriefLog: document.getElementById('tab-debrief-log'),
        tabDebriefShelf: document.getElementById('tab-debrief-shelf'),
        debriefLogPane: document.getElementById('debrief-log-pane'),
        debriefShelfPane: document.getElementById('debrief-shelf-pane'),
        btnPlayAgain: document.getElementById('btn-play-again'),
        btnDebriefHome: document.getElementById('btn-debrief-home')
      };
    }

    _initRenderers() {
      this.backdrop = new window.AkihabaraBackdrop(document.getElementById('akihabara-backdrop'));
      this.oscilloscope = new window.OscilloscopeCanvas(document.getElementById('oscilloscope-canvas'));
      this.workbench = new window.WorkbenchStage(document.getElementById('workbench-canvas'), {
        onOpenCover: () => this.handlePopCover(),
        onPcbRevealed: () => this.handlePcbRevealed()
      });

      const handleResize = () => {
        this.backdrop.resize();
        this.oscilloscope.resize();
        this.workbench.resize();
      };
      window.addEventListener('resize', handleResize);
      handleResize();
    }

    _bindUI() {
      // Unlock audio & start workshop.mid (20% loop) on first user interaction anywhere
      const unlockOnce = () => {
        this.audio.init();
        this.audio.ensureBgmPlaying();
      };
      window.addEventListener('pointerdown', unlockOnce, { once: true });
      window.addEventListener('keydown', unlockOnce, { once: true });

      // Wrong-chip mode toggle
      this.dom.modeRetryBtn.addEventListener('click', () => {
        this.wrongMode = 'retry';
        this.dom.modeRetryBtn.classList.add('active');
        this.dom.modeAdvanceBtn.classList.remove('active');
        this.audio.playChipHover();
      });
      this.dom.modeAdvanceBtn.addEventListener('click', () => {
        this.wrongMode = 'advance';
        this.dom.modeAdvanceBtn.classList.add('active');
        this.dom.modeRetryBtn.classList.remove('active');
        this.audio.playChipHover();
      });

      // Start shift & Title shelf
      this.dom.btnStartShift.addEventListener('click', () => this.startNewShift());
      this.dom.btnOpenTitleShelf.addEventListener('click', () => this.openShelfModal());
      this.dom.btnMobileShelf.addEventListener('click', () => this.openShelfModal());

      // Topbar controls
      this.dom.btnToggleBgm.addEventListener('click', () => {
        const muted = this.audio.toggleBgmMute();
        this.dom.btnToggleBgm.classList.toggle('muted', muted);
        this.dom.btnToggleBgm.textContent = muted ? '🔇 BGM' : '🎵 BGM';
      });
      this.dom.btnToggleSfx.addEventListener('click', () => {
        const muted = this.audio.toggleSfxMute();
        this.dom.btnToggleSfx.classList.toggle('muted', muted);
        this.dom.btnToggleSfx.textContent = muted ? '🔇 SFX' : '🔊 SFX';
      });
      this.dom.btnBackTitle.addEventListener('click', () => this.returnToTitle());

      // Bench quick actions
      this.dom.btnPopCover.addEventListener('click', () => this.handlePopCover());
      this.dom.btnSkipBoot.addEventListener('click', () => this.advanceToNextTicket());
      this.dom.btnCrtNext.addEventListener('click', () => this.advanceToNextTicket());

      // Close buttons on all modals
      document.querySelectorAll('[data-close-modal]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-close-modal');
          this.closeModal(id);
        });
      });

      // Click backdrop to close modals
      [this.dom.shelfModal, this.dom.inspectorModal].forEach((modal) => {
        modal.addEventListener('click', (e) => {
          if (e.target === modal) this.closeModal(modal.id);
        });
      });

      // Inspector replay boot button
      this.dom.btnReplayBoot.addEventListener('click', () => {
        if (!this.inspectorDevice) return;
        this.inspectorBootTime = 0.01;
        this.audio.playDeviceBoot(this.inspectorDevice.bootTheme);
      });

      // Debrief tabs & buttons
      this.dom.tabDebriefLog.addEventListener('click', () => {
        this.dom.tabDebriefLog.classList.add('active');
        this.dom.tabDebriefShelf.classList.remove('active');
        this.dom.debriefLogPane.classList.remove('hidden');
        this.dom.debriefShelfPane.classList.add('hidden');
      });
      this.dom.tabDebriefShelf.addEventListener('click', () => {
        this.dom.tabDebriefShelf.classList.add('active');
        this.dom.tabDebriefLog.classList.remove('active');
        this.dom.debriefShelfPane.classList.remove('hidden');
        this.dom.debriefLogPane.classList.add('hidden');
      });
      this.dom.btnPlayAgain.addEventListener('click', () => {
        this.closeModal('debrief-modal');
        this.startNewShift();
      });
      this.dom.btnDebriefHome.addEventListener('click', () => {
        this.closeModal('debrief-modal');
        this.returnToTitle();
      });

      // Global Drag-and-Drop pointer tracking
      window.addEventListener('pointermove', (e) => this._onPointerMove(e));
      window.addEventListener('pointerup', (e) => this._onPointerUp(e));
      window.addEventListener('pointercancel', () => this._cancelDrag());

      // Keyboard controls for PC players
      window.addEventListener('keydown', (e) => this._onKeyDown(e));
    }

    _updateTitleStats() {
      const unlockedKeys = Object.keys(this.storage.unlocked);
      const goldCount = unlockedKeys.filter((k) => this.storage.unlocked[k].gold).length;
      this.dom.titleShelfCount.textContent = unlockedKeys.length;
      this.dom.titleGoldCount.textContent = goldCount;
      this.dom.titleBestRank.textContent = this.storage.bestRank ? `${this.storage.bestRank}-Rank` : '尚未評級';
    }

    // =========================================================================
    // SHIFT START & TICKET LIFECYCLE
    // =========================================================================
    startNewShift() {
      this.audio.init();
      this.audio.ensureBgmPlaying();
      this.audio.playShiftTransition(1);

      this.tickets = this.questionEngine.buildShiftTickets();
      this.currentIndex = 0;
      this.currentShift = 1;
      this.combo = 0;
      this.maxCombo = 0;
      this.goldEarnedThisRun = 0;
      this.sessionLog = [];
      this._clearAutoAdvance();

      this.dom.titleScreen.classList.add('hidden');
      this.dom.workbenchScreen.classList.remove('hidden');

      // Re-measure canvases now that workbench is visible!
      requestAnimationFrame(() => {
        this.backdrop.resize();
        this.oscilloscope.resize();
        this.workbench.resize();
        this._applyShiftTheme(1, false);
        this._renderLiveShelf();
        this._loadCurrentTicket();
      });
    }

    returnToTitle() {
      this._clearAutoAdvance();
      this._cancelDrag();
      this.dom.workbenchScreen.classList.add('hidden');
      this.dom.titleScreen.classList.remove('hidden');
      this._applyShiftTheme(1, false);
      this._updateTitleStats();
    }

    _applyShiftTheme(shiftNum, announce = true) {
      this.currentShift = shiftNum;
      this.dom.body.className = 'shift-' + shiftNum;
      this.backdrop.setShift(shiftNum);
      this.oscilloscope.setShift(shiftNum);
      this.workbench.setShift(shiftNum);

      const cfg = window.SHIFT_CONFIG[shiftNum] || window.SHIFT_CONFIG[1];
      this.dom.hudShiftName.textContent = cfg.nameZh;

      if (announce) {
        this.audio.playShiftTransition(shiftNum);
        this.dom.shiftBannerEn.textContent = cfg.nameEn;
        this.dom.shiftBannerZh.textContent = cfg.nameZh;
        this.dom.shiftBannerDesc.textContent = cfg.subtitleZh;
        this.dom.shiftBanner.classList.remove('hidden');
        setTimeout(() => {
          this.dom.shiftBanner.classList.add('hidden');
        }, 2100);
      }
    }

    _loadCurrentTicket() {
      this._clearAutoAdvance();
      this._cancelDrag();
      this.isBusy = false;

      if (this.currentIndex >= this.tickets.length) {
        this._finishShift();
        return;
      }

      const ticket = this.tickets[this.currentIndex];
      const device = ticket.device;

      // Detect Shift Escalation (Shift 1 -> 2 at #7, Shift 2 -> 3 at #15)
      if (ticket.shift !== this.currentShift) {
        this._applyShiftTheme(ticket.shift, true);
      }

      this.ticketState = {
        ticket,
        coverOpened: false,
        solved: false,
        attempts: 0,
        wrongChoices: [],
        shortedKeys: new Set(),
        gold: false,
        patched: false
      };

      // Update HUD
      const numStr = String(ticket.ticketNumber).padStart(2, '0');
      const totStr = String(ticket.totalTickets).padStart(2, '0');
      this.dom.hudTicketProgress.textContent = `工單 ${numStr} / ${totStr}`;
      this._updateComboHUD();

      // Update Device Nameplate
      this.dom.deviceModelCode.textContent = `${device.modelCode} · ${device.year}`;
      this.dom.deviceNameZh.textContent = `${device.nameZh} (${device.nameEn})`;
      this.dom.deviceSymptomZh.textContent = `故障症狀：${device.symptomZh}`;

      // Reset Oscilloscope CRT to standby until cover is popped open
      this.dom.crtMonitor.classList.remove('diagnostic-mode');
      this.dom.crtStatusTag.textContent = `TICKET #${numStr} · 待拆蓋`;
      this.dom.crtTopicTag.textContent = ticket.topic;
      this.dom.crtPromptText.textContent = '請點擊工作台機體上的發光黃銅螺絲（或按「拆開背蓋」），開啟 PCB 並顯示診斷題目！';
      this.dom.crtPromptText.classList.add('standby');
      this.dom.crtDiagnosticBox.classList.add('hidden');
      this.dom.btnCrtNext.classList.add('hidden');
      this.oscilloscope.setMode('idle');

      // Bench quick buttons
      this.dom.btnPopCover.classList.remove('hidden');
      this.dom.btnSkipBoot.classList.add('hidden');
      this.dom.trayHintText.textContent = 'STEP 1：請先拆開背蓋';

      // Render 4 DIP Microchip Cards (initially locked until cover opens)
      this._renderChipTray(ticket, true);

      // Slide device onto ESD repair mat!
      this.workbench.loadDevice(device);
      this.audio.playDeviceSlide();
      this._highlightCurrentShelfSlot(device.slot);
    }

    _updateComboHUD() {
      const badge = this.dom.hudComboBadge;
      if (this.combo >= 2) {
        badge.textContent = `⚡ 2×焊接連擊 ×${this.combo}`;
        badge.classList.add('combo-active');
      } else {
        badge.textContent = `連擊 ×${this.combo}`;
        badge.classList.remove('combo-active');
      }
    }

    // =========================================================================
    // STEP 1: POP OPEN BACK COVER -> REVEAL PCB & LIGHT UP CRT PROMPT
    // =========================================================================
    handlePopCover() {
      if (!this.ticketState || this.ticketState.coverOpened) return;
      if (this.workbench.state !== 'CLOSED' && this.workbench.state !== 'INTRO_SLIDE') return;

      this.ticketState.coverOpened = true;
      this.dom.btnPopCover.classList.add('hidden');
      this.audio.playScrewClack();

      // Force state to CLOSED if clicked during end of slide-in
      if (this.workbench.state === 'INTRO_SLIDE') {
        this.workbench.state = 'CLOSED';
      }
      this.workbench.triggerOpenCover();

      // Light up CRT immediately with crisp MC question!
      const ticket = this.ticketState.ticket;
      const numStr = String(ticket.ticketNumber).padStart(2, '0');
      const diffText = ticket.shift === 1 ? '初級' : (ticket.shift === 2 ? '中級' : '高級');
      this.dom.crtStatusTag.textContent = `TICKET #${numStr} · ${diffText}`;
      this.dom.crtPromptText.textContent = ticket.prompt;
      this.dom.crtPromptText.classList.remove('standby');
      this.oscilloscope.setMode('pcb');
      this.dom.trayHintText.textContent = 'STEP 2：點擊（或拖曳）正確晶片至金腳插座';
    }

    handlePcbRevealed() {
      if (!this.ticketState) return;
      this._unlockChipTray();
    }

    // =========================================================================
    // STEP 2: RENDER CHIP TRAY + 1-TAP SNAP & DRAG-AND-DROP
    // =========================================================================
    _renderChipTray(ticket, locked) {
      this.dom.chipGrid.innerHTML = '';

      ticket.choices.forEach((choice) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dip-chip-card' + (locked ? ' chip-locked' : '');
        btn.dataset.key = choice.key;
        btn.innerHTML = `
          <span class="chip-notch" aria-hidden="true"></span>
          <span class="chip-key-col">
            <span class="chip-key-badge">${choice.key}</span>
            <span class="chip-ic-code">${choice.icCode}</span>
          </span>
          <span class="chip-text"></span>
        `;
        btn.querySelector('.chip-text').textContent = choice.text;

        btn.addEventListener('pointerdown', (e) => this._onChipPointerDown(e, choice, btn));
        btn.addEventListener('mouseenter', () => {
          if (!btn.classList.contains('chip-locked') && !btn.classList.contains('chip-shorted') && !this.isBusy) {
            this.audio.playChipHover();
          }
        });

        this.dom.chipGrid.appendChild(btn);
      });
    }

    _unlockChipTray() {
      this.dom.chipGrid.querySelectorAll('.dip-chip-card').forEach((card) => {
        const key = card.dataset.key;
        if (!this.ticketState.shortedKeys.has(key)) {
          card.classList.remove('chip-locked');
        }
      });
    }

    _onChipPointerDown(e, choice, cardEl) {
      if (!this.ticketState) return;
      if (!this.ticketState.coverOpened) {
        this._showToast('🔧 請先點擊發光黃銅螺絲拆開背蓋！');
        this.audio.playChipHover();
        return;
      }
      if (this.isBusy || this.ticketState.solved) return;
      if (this.ticketState.shortedKeys.has(choice.key)) return;
      if (this.workbench.state !== 'PCB_READY') return;

      e.preventDefault();
      this.dragState = {
        choice,
        cardEl,
        startX: e.clientX,
        startY: e.clientY,
        isDragging: false,
        pointerId: e.pointerId
      };
    }

    _onPointerMove(e) {
      if (!this.dragState) return;
      const dx = e.clientX - this.dragState.startX;
      const dy = e.clientY - this.dragState.startY;
      const dist = Math.hypot(dx, dy);

      if (!this.dragState.isDragging && dist > 12) {
        this.dragState.isDragging = true;
        this.dragState.cardEl.classList.add('dragging-source');
        this.dom.dragGhostLabel.textContent = 'CHIP ' + this.dragState.choice.key;
        this.dom.dragGhostSub.textContent = this.dragState.choice.icCode;
        this.dom.dragGhost.classList.remove('hidden');
      }

      if (this.dragState.isDragging) {
        this.dom.dragGhost.style.left = e.clientX + 'px';
        this.dom.dragGhost.style.top = e.clientY + 'px';

        const overSocket = this.workbench.isPointOverSocket(e.clientX, e.clientY);
        this.workbench.setSnapReady(overSocket);
        this.dom.dragGhost.classList.toggle('snap-hot', overSocket);
        this.dom.dragGhostSub.textContent = overSocket ? 'SNAP READY!' : this.dragState.choice.icCode;
        this.oscilloscope.setMode(overSocket ? 'snap_ready' : 'pcb');
      }
    }

    _onPointerUp(e) {
      if (!this.dragState) return;
      const st = this.dragState;
      this.dragState = null;

      st.cardEl.classList.remove('dragging-source');
      this.dom.dragGhost.classList.add('hidden');
      this.dom.dragGhost.classList.remove('snap-hot');
      this.workbench.setSnapReady(false);

      if (!st.isDragging) {
        // 1-Tap Snap directly from card center into glowing DIP socket!
        const rect = st.cardEl.getBoundingClientRect();
        this.submitChip(st.choice, rect.left + rect.width / 2, rect.top + rect.height / 2);
      } else {
        // Drag release: snap if dropped over socket or canvas!
        const overSocket = this.workbench.isPointOverSocket(e.clientX, e.clientY);
        const overDevice = this.workbench.hitTestDevice(e.clientX, e.clientY);
        if (overSocket || overDevice) {
          this.submitChip(st.choice, e.clientX, e.clientY);
        } else {
          this.oscilloscope.setMode('pcb');
        }
      }
    }

    _cancelDrag() {
      if (!this.dragState) return;
      this.dragState.cardEl.classList.remove('dragging-source');
      this.dragState = null;
      this.dom.dragGhost.classList.add('hidden');
      this.dom.dragGhost.classList.remove('snap-hot');
      if (this.workbench) this.workbench.setSnapReady(false);
    }

    _onKeyDown(e) {
      if (this.dom.workbenchScreen.classList.contains('hidden')) return;
      // Ignore keyboard shortcuts if modal is open
      if (!this.dom.shelfModal.classList.contains('hidden') ||
          !this.dom.inspectorModal.classList.contains('hidden') ||
          !this.dom.debriefModal.classList.contains('hidden')) {
        if (e.key === 'Escape') {
          this.closeModal('inspector-modal');
          this.closeModal('shelf-modal');
        }
        return;
      }

      const key = e.key.toUpperCase();
      if (key === ' ' || key === 'ENTER') {
        if (!this.dom.btnPopCover.classList.contains('hidden')) {
          e.preventDefault();
          this.handlePopCover();
        } else if (!this.dom.btnSkipBoot.classList.contains('hidden') || !this.dom.btnCrtNext.classList.contains('hidden')) {
          e.preventDefault();
          this.advanceToNextTicket();
        }
        return;
      }

      const map = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', 'A': 'A', 'B': 'B', 'C': 'C', 'D': 'D' };
      const chipKey = map[key];
      if (chipKey && this.ticketState && this.ticketState.coverOpened && !this.isBusy && !this.ticketState.solved) {
        const choice = this.ticketState.ticket.choices.find((c) => c.key === chipKey);
        if (choice && !this.ticketState.shortedKeys.has(chipKey)) {
          const cardEl = this.dom.chipGrid.querySelector(`[data-key="${chipKey}"]`);
          const rect = cardEl ? cardEl.getBoundingClientRect() : null;
          this.submitChip(choice, rect ? rect.left + rect.width / 2 : null, rect ? rect.top + rect.height / 2 : null);
        }
      }
    }

    // =========================================================================
    // STEP 3: CHIP SNAP EVALUATION -> BOOT PAYOFF OR CARTOON SHORT-CIRCUIT
    // =========================================================================
    submitChip(choice, startX, startY) {
      if (this.isBusy || !this.ticketState || this.ticketState.solved) return;
      this.isBusy = true;
      this.ticketState.attempts += 1;

      this.workbench.launchChipToSocket(startX, startY, choice, () => {
        if (choice.isCorrect) {
          this._handleCorrectChip(choice);
        } else {
          this._handleWrongChip(choice);
        }
      });
    }

    _handleCorrectChip(choice) {
      const ts = this.ticketState;
      const ticket = ts.ticket;
      const device = ticket.device;
      ts.solved = true;

      const isFirstPass = ts.attempts === 1;
      if (isFirstPass) {
        this.combo += 1;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      } else {
        this.combo = 0;
      }

      // 2x Soldering Combo unlocks gleaming Gold Foil Collector Variant!
      const isGoldEdition = isFirstPass && this.combo >= 2;
      ts.gold = isGoldEdition;
      ts.patched = !isFirstPass;
      if (isGoldEdition) this.goldEarnedThisRun += 1;

      this._updateComboHUD();

      // Highlight winning chip card
      const cardEl = this.dom.chipGrid.querySelector(`[data-key="${choice.key}"]`);
      if (cardEl) cardEl.classList.add('chip-correct');
      this.dom.chipGrid.querySelectorAll('.dip-chip-card').forEach((c) => {
        if (c !== cardEl) c.classList.add('chip-locked');
      });

      // Audio & Canvas Boot Payoff!
      this.audio.playChipSnap();
      this.workbench.triggerBootSuccess(choice, isGoldEdition);
      this.oscilloscope.setMode('boot');

      setTimeout(() => {
        this.audio.playDeviceBoot(device.bootTheme);
      }, 240);

      // Update CRT with confirmation & brief knowledge recap
      this.dom.crtMonitor.classList.remove('diagnostic-mode');
      this.dom.crtStatusTag.textContent = isGoldEdition ? '★ 2× COMBO · GOLD BOOT!' : '⚡ POWER ON · 修復成功';
      this.dom.crtDiagnosticBox.classList.remove('hidden');
      this.dom.crtDiagnosticText.innerHTML = `<strong>【正確晶片 ${choice.key}】</strong> ${ticket.explanation}`;
      this.dom.btnCrtNext.classList.add('hidden');
      this.dom.btnSkipBoot.classList.remove('hidden');
      this.dom.trayHintText.textContent = isGoldEdition
        ? '★ 連擊達成！已解鎖金箔限定版上架展示櫃！'
        : '⚡ 開機測試通過！已收入秋葉原玻璃展示櫃';

      // Save to session log & persistent Glass Display Shelf
      this.sessionLog.push({
        ticket,
        attempts: ts.attempts,
        firstPass: isFirstPass,
        wrongChoices: ts.wrongChoices.slice(),
        gold: isGoldEdition,
        patched: !isFirstPass
      });

      this._recordShelfUnlock(device.id, isGoldEdition, !isFirstPass);
      setTimeout(() => {
        this.audio.playShelfChime(isGoldEdition);
        this._renderLiveShelf();
      }, 620);

      // Smooth auto-advance after celebrating boot payoff (player can also click Next anytime!)
      this.autoAdvanceTimer = setTimeout(() => {
        this.advanceToNextTicket();
      }, 3100);
    }

    _handleWrongChip(choice) {
      const ts = this.ticketState;
      const ticket = ts.ticket;
      const device = ticket.device;

      ts.wrongChoices.push(`${choice.key}. ${choice.text}`);
      ts.shortedKeys.add(choice.key);

      // Shift 1 forgiveness note: combo resets only if not forgiven, wait—let's keep combo accurate while clearly reassuring zero penalty on Shift 1!
      this.combo = 0;
      this._updateComboHUD();

      // Mark chip card as shorted
      const cardEl = this.dom.chipGrid.querySelector(`[data-key="${choice.key}"]`);
      if (cardEl) cardEl.classList.add('chip-shorted');

      // Cartoon Chaos! BZZT! + BOING coiled spring + billowing purple magic smoke!
      this.audio.playShortCircuit();
      this.workbench.triggerShortCircuit(choice);
      this.oscilloscope.setMode('short');

      // Oscilloscope switches to Amber Diagnostic Note with exact explanation!
      this.dom.crtMonitor.classList.add('diagnostic-mode');
      this.dom.crtStatusTag.textContent = '⚠ SHORT CIRCUIT · 診斷筆記';
      this.dom.crtDiagnosticBox.classList.remove('hidden');

      if (this.wrongMode === 'retry') {
        const forgiveNote = ticket.shift === 1 ? '（第一班免扣評級，請直接換一顆正確晶片！）' : '（請依診斷提示更換正確晶片！）';
        this.dom.crtDiagnosticText.innerHTML = `<strong>【診斷說明】</strong>${ticket.explanation} <span style="opacity:0.85">${forgiveNote}</span>`;
        this.dom.btnCrtNext.classList.add('hidden');
        this.dom.trayHintText.textContent = '⚠ 晶片短路彈飛！請查看示波器詳解並更換正確晶片';

        // Eject charred chip cleanly and re-ready socket after spring/smoke peak
        setTimeout(() => {
          if (!this.ticketState || this.ticketState.ticket !== ticket || this.ticketState.solved) return;
          this.workbench.resetToPcbReady();
          this.oscilloscope.setMode('pcb');
          this.isBusy = false;
        }, 900);
      } else {
        // Advance mode: Mark ticket as Patched, reveal correct chip, let student inspect explanation and advance
        ts.solved = true;
        ts.patched = true;

        const rightCard = this.dom.chipGrid.querySelector(`[data-key="${ticket.correctKey}"]`);
        if (rightCard) rightCard.classList.add('chip-correct');
        this.dom.chipGrid.querySelectorAll('.dip-chip-card').forEach((c) => c.classList.add('chip-locked'));

        this.dom.crtDiagnosticText.innerHTML = `<strong>【已標記修補 · 正確晶片 ${ticket.correctKey}】</strong>${ticket.explanation}`;
        this.dom.btnCrtNext.classList.remove('hidden');
        this.dom.trayHintText.textContent = '請閱讀診斷詳解後點擊「下一台」繼續檢修';

        this.sessionLog.push({
          ticket,
          attempts: ts.attempts,
          firstPass: false,
          wrongChoices: ts.wrongChoices.slice(),
          gold: false,
          patched: true
        });
        this._recordShelfUnlock(device.id, false, true);
        this._renderLiveShelf();
        this.isBusy = false;
      }
    }

    advanceToNextTicket() {
      this._clearAutoAdvance();
      this.currentIndex += 1;
      this._loadCurrentTicket();
    }

    _clearAutoAdvance() {
      if (this.autoAdvanceTimer) {
        clearTimeout(this.autoAdvanceTimer);
        this.autoAdvanceTimer = null;
      }
    }

    // =========================================================================
    // GLASS DISPLAY SHELF (LIVE 20-SLOT CABINET & COLLECTOR'S DEX MODAL)
    // =========================================================================
    _renderLiveShelf() {
      const unlockedCount = Object.keys(this.storage.unlocked).length;
      this.dom.liveShelfCounter.textContent = `${unlockedCount} / ${window.RETRO_DEVICES.length}`;
      this.dom.mobileShelfCount.textContent = unlockedCount;

      this.dom.liveShelfGrid.innerHTML = '';
      const activeSlot = this.tickets[this.currentIndex] ? this.tickets[this.currentIndex].device.slot : -1;

      window.RETRO_DEVICES.forEach((dev) => {
        const rec = this.storage.unlocked[dev.id];
        const slot = document.createElement('div');
        slot.className = 'shelf-slot';
        slot.dataset.slot = dev.slot;
        slot.title = rec
          ? `${dev.nameZh} (${dev.nameEn})${rec.gold ? ' ★金箔限定版' : ''} — 點擊賞玩`
          : `#${dev.slot} 尚未修復：${dev.nameZh}`;

        if (dev.slot === activeSlot) slot.classList.add('current-target');
        if (rec) {
          slot.classList.add('unlocked');
          if (rec.gold) slot.classList.add('gold-foil');
          else if (rec.patched) slot.classList.add('patched');
          slot.addEventListener('click', () => this.openInspectorModal(dev, !!rec.gold));
        }

        const c = document.createElement('canvas');
        window.renderDeviceThumbnail(c, dev, { size: 32, locked: !rec, isGold: !!(rec && rec.gold) });
        slot.appendChild(c);
        this.dom.liveShelfGrid.appendChild(slot);
      });
    }

    _highlightCurrentShelfSlot(slotNum) {
      this.dom.liveShelfGrid.querySelectorAll('.shelf-slot').forEach((el) => {
        el.classList.toggle('current-target', Number(el.dataset.slot) === slotNum);
      });
    }

    openShelfModal() {
      this.audio.init();
      this.audio.playChipHover();
      this._populateShelfGridContainer(this.dom.shelfModalGrid);
      this.dom.shelfModal.classList.remove('hidden');
    }

    _populateShelfGridContainer(container) {
      container.innerHTML = '';
      window.RETRO_DEVICES.forEach((dev) => {
        const rec = this.storage.unlocked[dev.id];
        const card = document.createElement('div');
        card.className = 'shelf-dex-card' + (rec ? ' unlocked' : '') + (rec && rec.gold ? ' gold-foil' : '');

        const c = document.createElement('canvas');
        window.renderDeviceThumbnail(c, dev, { size: 72, locked: !rec, isGold: !!(rec && rec.gold) });
        card.appendChild(c);

        const nameEl = document.createElement('div');
        nameEl.className = 'shelf-dex-name';
        nameEl.textContent = rec ? dev.nameZh : `??? (${dev.modelCode})`;
        card.appendChild(nameEl);

        const metaEl = document.createElement('div');
        metaEl.className = 'shelf-dex-meta';
        metaEl.textContent = rec
          ? (rec.gold ? '★ 金箔限定版' : (rec.patched ? '已修補 · 點擊賞玩' : '已修復 · 點擊賞玩'))
          : `Shift ${dev.tier} · 待修復`;
        card.appendChild(metaEl);

        if (rec) {
          card.addEventListener('click', () => this.openInspectorModal(dev, !!rec.gold));
        }

        container.appendChild(card);
      });
    }

    openInspectorModal(device, isGold) {
      this._clearAutoAdvance();
      this.inspectorDevice = device;
      this.inspectorIsGold = !!isGold;
      this.inspectorBootTime = 0.01;

      this.dom.inspectorTitle.textContent = `${device.nameZh} · ${device.nameEn}`;
      this.dom.inspectorNote.textContent = device.collectorNoteZh;

      this.dom.inspectorBadges.innerHTML = `
        <span class="crt-tag">${device.modelCode} · ${device.year}</span>
        <span class="crt-topic-tag">Shift ${device.tier}</span>
        ${isGold ? '<span class="crt-tag" style="color:#ffd700;border-color:#ffd700">★ 2×連擊 金箔限定版</span>' : ''}
      `;

      this.dom.inspectorModal.classList.remove('hidden');
      this.audio.playDeviceBoot(device.bootTheme);
    }

    closeModal(modalId) {
      const el = document.getElementById(modalId);
      if (el) el.classList.add('hidden');
      if (modalId === 'inspector-modal') {
        this.inspectorDevice = null;
      }
    }

    // =========================================================================
    // END-OF-SHIFT DEBRIEF + DIAGNOSTIC STUDY LOG
    // =========================================================================
    _finishShift() {
      const total = this.sessionLog.length || 20;
      const firstPassCount = this.sessionLog.filter((item) => item.firstPass).length;
      const accuracy = Math.round((firstPassCount / total) * 100);

      let rank = 'C';
      let rankTitle = 'Apprentice Tinkerer · 見習電器學徒';
      if (accuracy >= 95) {
        rank = 'S';
        rankTitle = 'Master Akihabara Technician · 秋葉原傳奇技師';
      } else if (accuracy >= 80) {
        rank = 'A';
        rankTitle = 'Senior Bench Engineer · 資深維修工程師';
      } else if (accuracy >= 60) {
        rank = 'B';
        rankTitle = 'Licensed Radio Tech · 認證無線電技師';
      }

      this._updateBestRank(rank);
      this.audio.playShelfChime(rank === 'S');

      this.dom.debriefRankLetter.textContent = rank + '-RANK';
      this.dom.debriefRankTitle.textContent = rankTitle;
      this.dom.statFirstPass.textContent = `${firstPassCount}/${total}`;
      this.dom.statAccuracy.textContent = `${accuracy}%`;
      this.dom.statMaxCombo.textContent = `${this.maxCombo}`;
      this.dom.statGoldEarned.textContent = `${this.goldEarnedThisRun}`;

      // Build Diagnostic Study Log (missed/short-circuited items surfaced FIRST!)
      this.dom.debriefLogPane.innerHTML = '';
      const sortedLog = this.sessionLog.slice().sort((a, b) => Number(a.firstPass) - Number(b.firstPass));

      sortedLog.forEach((entry) => {
        const t = entry.ticket;
        const item = document.createElement('div');
        item.className = 'log-item' + (entry.firstPass ? '' : ' had-short');
        item.innerHTML = `
          <div class="log-item-head">
            <span>工單 #${String(t.ticketNumber).padStart(2, '0')} · ${t.device.nameZh}（${t.topic}）</span>
            <span style="color:${entry.firstPass ? '#39ff9e' : '#ff66b3'}">
              ${entry.firstPass ? (entry.gold ? '★ 一次修好（金箔）' : '✓ 一次修好') : '⚠ 曾觸發短路'}
            </span>
          </div>
          <div class="log-item-q"></div>
          ${entry.wrongChoices.length ? `<div style="font-size:12px;color:#fda4af;">曾誤插晶片：${entry.wrongChoices.join(' ／ ')}</div>` : ''}
          <div class="log-item-ans"></div>
          <div class="log-item-exp"></div>
        `;
        item.querySelector('.log-item-q').textContent = t.prompt;
        item.querySelector('.log-item-ans').textContent = `正確答案：${t.correctKey}. ${t.correctText}`;
        item.querySelector('.log-item-exp').textContent = `詳解：${t.explanation}`;
        this.dom.debriefLogPane.appendChild(item);
      });

      // Populate shelf tab inside debrief
      this._populateShelfGridContainer(this.dom.debriefShelfPane);

      // Default to Log tab
      this.dom.tabDebriefLog.classList.add('active');
      this.dom.tabDebriefShelf.classList.remove('active');
      this.dom.debriefLogPane.classList.remove('hidden');
      this.dom.debriefShelfPane.classList.add('hidden');

      this.dom.debriefModal.classList.remove('hidden');
    }

    _showToast(msg) {
      this.dom.benchToast.textContent = msg;
      this.dom.benchToast.classList.remove('hidden');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        this.dom.benchToast.classList.add('hidden');
      }, 1900);
    }

    // =========================================================================
    // MAIN 60FPS ANIMATION LOOP
    // =========================================================================
    _startAnimLoop() {
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;
        this.elapsedTime += dt;

        this.backdrop.update(dt, this.elapsedTime);

        if (!this.dom.workbenchScreen.classList.contains('hidden')) {
          this.oscilloscope.update(this.elapsedTime);
          this.workbench.update(dt, this.elapsedTime);
        }

        // Live animated close-up Inspector Modal preview!
        if (this.inspectorDevice && !this.dom.inspectorModal.classList.contains('hidden')) {
          this.inspectorBootTime = Math.min(1, this.inspectorBootTime + dt * 0.9);
          this._renderInspectorFrame();
        }

        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    _renderInspectorFrame() {
      const canvas = this.dom.inspectorCanvas;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 280;
      const h = 240;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const m = window.DeviceArtRenderer.getMetrics(this.inspectorDevice);
      const sc = Math.min((w * 0.72) / m.w, (h * 0.76) / m.h);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(sc, sc);
      window.DeviceArtRenderer.drawDeviceFront(
        ctx,
        this.inspectorDevice,
        this.elapsedTime,
        this.inspectorBootTime,
        this.inspectorIsGold
      );
      ctx.restore();
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.retroClinicGame = new RetroTechClinicGame();
  });
})();
