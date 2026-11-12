(function (ns) {
  const { createApp, markRaw } = Vue;
  const cfg = ns.config;
  const { t } = ns.i18n;
  const { track } = ns;

  const NOTICE_MS = 6000;
  const STRIP_HEIGHT = "130px"; // row of unpinned tiles under the pinned ones

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const lcm = (a, b) => (a * b) / gcd(a, b);
  const EMPTY_STATE = {
    me: {}, hostId: null, isHost: false, limit: 0, roster: [], shares: [], sharing: false, shareKind: null, live: false, pending: false,
    timer: { enabled: false, duration: 0, running: false, endsAt: 0, remaining: 0, overtimeLimit: 0 }, timerControl: "everyone", canControlTimer: false,
  };

  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get("s");
  const linkHasPassword = params.get("pw") === "1";
  const hashPassword = new URLSearchParams(window.location.hash.slice(1)).get("k");
  const storageKey = cfg.SESSION_KEY_PREFIX + sessionId;

  let client = null; // SessionClient, kept out of Vue's reactivity

  // Beep when the timer reaches zero. Browsers only allow audio after a user gesture, so the
  // context is created/resumed on the first click anywhere on the page.
  let audio = null;
  function unlockAudio() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
    } catch (e) {
      audio = null;
    }
  }
  document.addEventListener("pointerdown", unlockAudio, { once: true });

  function beep() {
    if (!audio) return;
    const start = audio.currentTime;
    [0, 0.35, 0.7].forEach((offset) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(0.3, start + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.25);
      osc.connect(gain).connect(audio.destination);
      osc.start(start + offset);
      osc.stop(start + offset + 0.3);
    });
  }

  // <video> bound to a MediaStream.
  const VideoView = {
    props: { stream: { type: Object, required: true }, muted: Boolean },
    template: `<video autoplay playsinline></video>`,
    mounted() {
      this.apply();
    },
    watch: {
      stream() {
        this.apply();
      },
      muted(value) {
        this.$el.muted = value;
      },
    },
    methods: {
      apply() {
        const el = this.$el;
        el.muted = this.muted;
        if (el.srcObject !== this.stream) el.srcObject = this.stream;
        el.play().catch(() => {});
      },
    },
  };

  function initialPhase(stored) {
    if (!ns.isValidId(sessionId)) return "error";
    return stored ? "connecting" : "join";
  }

  createApp({
    data() {
      const stored = ns.isValidId(sessionId) ? ns.storage.get(sessionStorage, storageKey) : null;
      return {
        phase: initialPhase(stored), // join | connecting | session | error
        errorKey: ns.isValidId(sessionId) ? null : "error.invalid",
        stored,
        form: { nickname: ns.storage.get(localStorage, cfg.NICKNAME_KEY) || "", password: "" },
        formError: null,
        needsPassword: linkHasPassword && !hashPassword,
        nicknameMax: cfg.NICKNAME_MAX,
        snap: null, // SessionClient snapshot
        streamsVersion: 0, // bumped when remote streams change (MediaStreams are not reactive)
        focused: null,
        pinned: [], // peer IDs pinned by this viewer, in pin order
        views: {}, // peer ID -> { rotate, mirror } set by this viewer
        unmuted: {},
        copied: null,
        notice: null, // i18n key
        wasGuest: false,
        isFullscreen: false,
        joinSlow: false, // connecting for longer than JOIN_SLOW_MS
        signalingUp: true, // false while reconnecting to the signaling server
        now: Date.now(), // ticks while the timer runs
        timerForm: { min: 5, sec: 0 }, // countdown editor (mirrors the shared duration)
        editingTimer: false, // focus is in the editor: don't overwrite what's being typed
        timerMaxMinutes: Math.floor(cfg.TIMER_MAX_MS / 60000),
        overtimeOptions: cfg.TIMER_OVERTIME_OPTIONS.map((s) => s * 1000),
        customOvertime: false, // "Custom…" picked in the overtime selector
        overtimeForm: { min: 5, sec: 0 }, // custom overtime limit editor
        editingOvertime: false,
        timerCollapsed: true, // local: controls hidden while the timer runs
        confirmBox: null, // { text, action, run } for the in-page confirmation dialog
      };
    },

    computed: {
      ui() {
        return this.snap || EMPTY_STATE;
      },

      password() {
        return this.stored ? this.stored.password : "";
      },

      tiles() {
        this.streamsVersion; // dependency: remote streams changed
        if (!this.snap || !client) return [];
        return this.snap.shares.map((peerId) => {
          const isMe = peerId === this.snap.me.peerId;
          const stream = isMe ? client.localStream : client.streams.get(peerId) || null;
          return {
            peerId,
            nickname: this.nicknameOf(peerId),
            isMe,
            mirror: isMe && this.snap.shareKind === "camera", // default: a self view reads naturally mirrored
            stream: stream && markRaw(stream),
            hasAudio: Boolean(stream && stream.getAudioTracks().length),
          };
        });
      },

      focusedTile() {
        return this.tiles.some((tile) => tile.peerId === this.focused) ? this.focused : null;
      },

      // Grid layout. The tiles keep their DOM order (moving a <video> can interrupt playback), so
      // pinned-first ordering and the pinned/strip split are done purely with CSS grid placement.
      layout() {
        const tiles = this.tiles;
        const pinned = this.pinned.filter((id) => tiles.some((t) => t.peerId === id));
        const others = tiles.filter((t) => !pinned.includes(t.peerId)).map((t) => t.peerId);
        const order = (id) => (pinned.includes(id) ? pinned.indexOf(id) : pinned.length + others.indexOf(id));
        const result = { mode: "", container: {}, tiles: {} };

        if (this.focusedTile) {
          result.mode = "has-focus";
          result.container = { "--others": Math.max(tiles.length - 1, 1) };
          tiles.forEach((t) => { result.tiles[t.peerId] = { order: order(t.peerId) }; });
        } else if (pinned.length && others.length) {
          // Pinned tiles in a large grid on top, the others in a strip below. Columns use the LCM so
          // both rows can be split evenly.
          const pinCols = Math.ceil(Math.sqrt(pinned.length));
          const pinRows = Math.ceil(pinned.length / pinCols);
          const columns = lcm(pinCols, others.length);
          result.mode = "pin-layout";
          result.container = {
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${pinRows}, minmax(0, 1fr)) ${STRIP_HEIGHT}`,
          };
          pinned.forEach((id, i) => { result.tiles[id] = { order: i, gridColumn: `span ${columns / pinCols}` }; });
          others.forEach((id, i) => {
            result.tiles[id] = { order: pinned.length + i, gridColumn: `span ${columns / others.length}`, gridRow: pinRows + 1 };
          });
        } else {
          const cols = Math.ceil(Math.sqrt(tiles.length));
          result.container = { "--cols": cols, "--rows": Math.ceil(tiles.length / cols) };
          tiles.forEach((t) => { result.tiles[t.peerId] = { order: order(t.peerId) }; });
        }
        return result;
      },

      // Milliseconds left on the shared timer (negative in overtime, never past the overtime limit).
      timerLeft() {
        const timer = this.ui.timer;
        const left = timer.running ? timer.endsAt - this.now : timer.remaining;
        return timer.overtimeLimit ? Math.max(left, -timer.overtimeLimit) : left;
      },

      timerExpired() {
        const timer = this.ui.timer;
        return Boolean(timer.overtimeLimit) && this.timerLeft <= -timer.overtimeLimit;
      },

      // Selector value: a preset, or "custom" for typed values (or when "Custom…" was picked).
      overtimeChoice() {
        const ms = this.ui.timer.overtimeLimit;
        return this.customOvertime || !this.overtimeOptions.includes(ms) ? "custom" : String(ms);
      },

      timerAtStart() {
        const timer = this.ui.timer;
        return !timer.running && timer.remaining === timer.duration;
      },

      isFull() {
        return this.ui.shares.length >= this.ui.limit;
      },

      shareDisabled() {
        return !this.snap || this.snap.pending || (!this.snap.sharing && this.isFull);
      },
    },

    watch: {
      "ui.timer.running": {
        immediate: true,
        handler(running, wasRunning) {
          if (running && !wasRunning) this.timerCollapsed = true; // collapse on start; expand when it stops
          if (!running) this.timerCollapsed = false;
          clearInterval(this.tickTimer);
          if (running) this.tickTimer = setInterval(() => { this.now = Date.now(); }, 250);
          this.now = Date.now();
        },
      },
      "ui.timer.overtimeLimit": {
        immediate: true,
        handler(ms) {
          if (this.editingOvertime) return;
          this.syncOvertimeForm();
          if (this.overtimeOptions.includes(ms)) this.customOvertime = false; // someone picked a preset
        },
      },
      // Keep the editor in sync with the shared duration.
      "ui.timer.duration": {
        immediate: true,
        handler() {
          if (!this.editingTimer) this.syncTimerForm();
        },
      },
      timerLeft(left, previous) {
        if (!this.ui.timer.running) return;
        if (previous > 0 && left <= 0) {
          beep();
          track("timer-finished");
        }
      },
      // Beep again when the overtime limit stops the timer.
      timerExpired(expired, was) {
        if (expired && !was && this.ui.timer.enabled) {
          beep();
          track("timer-overtime-limit");
        }
      },
      // Close a pending confirmation that no longer applies (e.g. someone else turned it off).
      "ui.timer.enabled"(enabled) {
        if (!enabled) this.confirmBox = null;
      },
    },

    mounted() {
      if (this.phase === "connecting") this.connect();
      const onFullscreenChange = () => {
        this.isFullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      };
      document.addEventListener("fullscreenchange", onFullscreenChange);
      document.addEventListener("webkitfullscreenchange", onFullscreenChange);
      document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        if (this.confirmBox) this.confirmBox = null;
        else this.focused = null;
      });
    },

    methods: {
      nicknameOf(peerId) {
        const entry = this.ui.roster.find((p) => p.peerId === peerId);
        return entry ? entry.nickname : "";
      },

      join() {
        const nickname = ns.cleanNickname(this.form.nickname);
        if (!nickname) {
          this.formError = "create.nicknameRequired";
          return;
        }
        ns.storage.set(localStorage, cfg.NICKNAME_KEY, nickname);
        this.stored = {
          creator: false,
          nickname,
          password: hashPassword || this.form.password,
        };
        ns.storage.set(sessionStorage, storageKey, this.stored);
        this.connect();
      },

      connect() {
        this.phase = "connecting";
        const stored = this.stored;
        // A fresh peer ID per connection: after a reload the signaling server may still hold the old one.
        client = new ns.SessionClient({ sessionId, ...stored, peerId: ns.randomId(10) });

        client.on("change", () => {
          this.snap = client.snapshot();
          if (this.snap.hostId && !this.snap.isHost) this.wasGuest = true;
        });
        client.on("streams", () => this.streamsVersion++);
        client.on("signaling", (up) => {
          this.signalingUp = up;
          track(up ? "signaling-restored" : "signaling-lost");
        });
        this.joinSlow = false;
        clearTimeout(this.joinSlowTimer);
        this.joinSlowTimer = setTimeout(() => { if (this.phase === "connecting") this.joinSlow = true; }, cfg.JOIN_SLOW_MS);
        client.on("joined", () => {
          this.phase = "session";
          this.snap = client.snapshot();
          track("session-joined", { role: stored.creator ? "creator" : "guest" });
          if (stored.fresh) {
            // A reload must not create a second host: from now on the creator waits for the session first.
            this.stored = { ...stored, fresh: false };
            ns.storage.set(sessionStorage, storageKey, this.stored);
          }
        });
        client.on("error", (reason) => {
          if (reason === "publish") {
            this.showNotice("error.publish");
            return;
          }
          this.phase = "error";
          this.errorKey = "error.notFound";
          track("join-failed", { reason });
        });
        client.on("denied", (reason) => {
          this.showNotice(reason === "timeout" ? "notice.timeout" : "notice.denied");
          track("share-denied", { reason });
        });
        client.on("share-ended", (reason) => {
          if (reason === "host") this.showNotice("notice.stoppedByHost");
          track("share-stopped", { reason });
        });
        client.on("host-changed", () => {
          if (!client.isHost) return;
          if (this.wasGuest) this.showNotice("notice.nowHost");
          if (this.wasGuest) track("host-changed");
        });

        client.start().catch(() => {
          this.phase = "error";
          this.errorKey = "error.notFound";
          track("join-failed", { reason: "connect" });
        });
      },

      retry() {
        // Back to the form, so a mistyped password can be fixed.
        try {
          sessionStorage.removeItem(storageKey);
        } catch (e) {
          // Nothing stored.
        }
        this.form.nickname = this.stored ? this.stored.nickname : this.form.nickname;
        this.stored = null;
        this.errorKey = null;
        this.phase = "join";
      },

      async leave() {
        if (client) await client.leave();
        try {
          sessionStorage.removeItem(storageKey);
        } catch (e) {
          // Nothing stored.
        }
        track("session-left");
        window.location.href = "./";
      },

      // kind: "screen" | "camera"
      async share(kind) {
        if (!client) return;
        try {
          await client.startShare(kind);
        } catch (e) {
          // The person cancelled the picker or denied the permission.
          if (kind === "camera" && e && e.name !== "AbortError") this.showNotice("notice.cameraDenied");
          return;
        }
        if (client.localStream) {
          const audio = client.localStream.getAudioTracks().length > 0;
          if (!audio) this.showNotice(kind === "camera" ? "notice.noMic" : "notice.noAudio");
          track("share-started", { kind, audio });
        }
      },

      async stopShare() {
        if (!client) return;
        await client.stopShare("self");
      },

      hostStop(peerId) {
        if (!client) return;
        client.hostStopShare(peerId);
        track("host-stopped-share");
      },

      toggleFocus(peerId) {
        this.focused = this.focusedTile === peerId ? null : peerId;
        if (this.focused) track("tile-focused");
      },

      // Only the screens area goes fullscreen (the session bar stays out); Safari needs the webkit API.
      // ---------- Shared timer ----------

      controlTimer(action, value) {
        if (!client) return;
        unlockAudio();
        client.controlTimer(action, value);
        track("timer", { action });
      },

      // Turning the timer off while it runs needs confirmation (it stops for everyone).
      toggleTimer() {
        if (!this.ui.timer.enabled) {
          this.controlTimer("enable");
        } else if (this.ui.timer.running) {
          this.ask("timer.confirmDisable", "timer.disable", () => this.controlTimer("disable"));
        } else {
          this.controlTimer("disable");
        }
      },

      // Pausing or resetting asks first.
      askTimer(action) {
        const text = action === "pause" ? "timer.confirmPause" : "timer.confirmReset";
        this.ask(text, action === "pause" ? "timer.pause" : "timer.reset", () => this.controlTimer(action));
      },

      chooseOvertime(value) {
        if (value === "custom") {
          this.customOvertime = true;
          this.syncOvertimeForm();
          this.$nextTick(() => this.$refs.overtimeMin && this.$refs.overtimeMin.focus());
          return;
        }
        this.customOvertime = false;
        this.controlTimer("overtime", Number(value));
      },

      syncOvertimeForm() {
        const total = Math.round((this.ui.timer.overtimeLimit || 0) / 1000);
        this.overtimeForm = { min: Math.floor(total / 60), sec: total % 60 };
      },

      // Custom overtime limit: sent once focus leaves its fields (or Enter), like the duration.
      finishOvertimeEdit(event) {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        this.editingOvertime = false;
        const min = Math.min(Math.max(Math.floor(Number(this.overtimeForm.min) || 0), 0), this.timerMaxMinutes);
        const sec = Math.min(Math.max(Math.floor(Number(this.overtimeForm.sec) || 0), 0), 59);
        const ms = Math.min((min * 60 + sec) * 1000, cfg.TIMER_MAX_MS);
        if (ms === this.ui.timer.overtimeLimit) this.syncOvertimeForm();
        else this.controlTimer("overtime", ms);
      },

      syncTimerForm() {
        const total = Math.round((this.ui.timer.duration || cfg.TIMER_DEFAULT_MS) / 1000);
        this.timerForm = { min: Math.floor(total / 60), sec: total % 60 };
      },

      // Minutes and seconds are sent together once focus leaves the editor (or Enter is pressed).
      finishTimerEdit(event) {
        if (event.currentTarget.contains(event.relatedTarget)) return; // moving between the two fields
        this.editingTimer = false;
        const before = this.ui.timer.duration;
        this.setTimer();
        if (this.ui.timer.duration === before) this.syncTimerForm(); // normalizes invalid input
      },

      setTimer() {
        const min = Math.min(Math.max(Math.floor(Number(this.timerForm.min) || 0), 0), this.timerMaxMinutes);
        const sec = Math.min(Math.max(Math.floor(Number(this.timerForm.sec) || 0), 0), 59);
        const ms = Math.max((min * 60 + sec) * 1000, 1000);
        this.controlTimer("set", ms);
      },

      formatTime(ms) {
        const negative = ms < 0;
        // Round up while counting down, so "00:01" shows until the very end.
        const total = negative ? Math.floor(-ms / 1000) : Math.ceil(ms / 1000);
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        const pad = (n) => String(n).padStart(2, "0");
        return `${negative && total ? "-" : ""}${h ? `${h}:${pad(m)}` : pad(m)}:${pad(s)}`;
      },

      ask(text, action, run) {
        this.confirmBox = { text, action, run };
        this.$nextTick(() => this.$refs.confirmCancel && this.$refs.confirmCancel.focus());
      },

      runConfirm() {
        const box = this.confirmBox;
        this.confirmBox = null;
        if (box) box.run();
      },

      toggleFullscreen() {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          (document.exitFullscreen || document.webkitExitFullscreen).call(document);
          return;
        }
        const el = this.$refs.gridArea;
        if (!el) return;
        const request = el.requestFullscreen || el.webkitRequestFullscreen;
        if (!request) return;
        Promise.resolve(request.call(el)).catch(() => {});
        track("fullscreen");
      },

      // Local display options per tile: rotation in 90° steps and a horizontal mirror.
      viewOf(tile) {
        const view = this.views[tile.peerId] || {};
        return { rotate: view.rotate || 0, mirror: view.mirror ?? Boolean(tile.mirror) };
      },

      setView(tile, change) {
        this.views = { ...this.views, [tile.peerId]: { ...this.viewOf(tile), ...change } };
      },

      rotate(tile) {
        this.setView(tile, { rotate: (this.viewOf(tile).rotate + 90) % 360 });
        track("tile-rotated");
      },

      toggleMirror(tile) {
        this.setView(tile, { mirror: !this.viewOf(tile).mirror });
        track("tile-mirrored");
      },

      videoStyle(tile) {
        const { rotate, mirror } = this.viewOf(tile);
        return { "--rot": `${rotate}deg`, "--flip": mirror ? -1 : 1 };
      },

      isPinned(peerId) {
        return this.pinned.includes(peerId);
      },

      togglePin(peerId) {
        if (this.isPinned(peerId)) {
          this.pinned = this.pinned.filter((id) => id !== peerId);
        } else {
          this.pinned = [...this.pinned.filter((id) => this.tiles.some((t) => t.peerId === id)), peerId];
          track("tile-pinned");
        }
      },

      toggleMute(peerId) {
        this.unmuted = { ...this.unmuted, [peerId]: !this.unmuted[peerId] };
      },

      rename() {
        if (!client) return;
        const value = window.prompt(t("session.renamePrompt"), client.me.nickname);
        const nickname = ns.cleanNickname(value);
        if (!nickname) return;
        client.rename(nickname);
        ns.storage.set(localStorage, cfg.NICKNAME_KEY, nickname);
        this.stored = { ...this.stored, nickname };
        ns.storage.set(sessionStorage, storageKey, this.stored);
        track("nickname-changed");
      },

      inviteUrl(withPassword) {
        const url = new URL(`session.html?s=${sessionId}${this.password ? "&pw=1" : ""}`, window.location.href).href;
        return withPassword && this.password ? `${url}#k=${encodeURIComponent(this.password)}` : url;
      },

      async copyLink(withPassword) {
        const text = this.inviteUrl(withPassword);
        try {
          await navigator.clipboard.writeText(text);
        } catch (e) {
          window.prompt(t("session.copyPrompt"), text);
          return;
        }
        track("invite-copied", { withPassword });
        this.copied = withPassword ? "linkPassword" : "link";
        clearTimeout(this.copiedTimer);
        this.copiedTimer = setTimeout(() => { this.copied = null; }, 1500);
      },

      showNotice(key) {
        this.notice = key;
        clearTimeout(this.noticeTimer);
        this.noticeTimer = setTimeout(() => { this.notice = null; }, NOTICE_MS);
      },
    },
  })
    .use(ns.i18n.plugin("app.title"))
    .component("video-view", VideoView)
    .mount("#app");
})(window.VDOShare2);
