(function (ns) {
  const { createApp } = Vue;
  const cfg = ns.config;
  const { api, cache, stats, sync, bookmarklet, track, i18n } = ns;

  const H2H_PREVIEW = 15;

  // The bookmarklet brings the token in the fragment (#token=...). Read it and wipe it from the address
  // bar and history straight away, before anything else can see it.
  function takeTokenFromUrl() {
    const match = /(?:^#|&)token=([^&]+)/.exec(location.hash);
    if (!match) return null;
    history.replaceState(null, "", location.pathname + location.search);
    try {
      return api.cleanToken(decodeURIComponent(match[1]));
    } catch (e) {
      return null;
    }
  }

  function readStored(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (e) {
      return null;
    }
  }

  function writeStored(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // Not remembered; it still applies to this page.
    }
  }

  // Which cards start open: the player's own choice when they made one, otherwise a default.
  function initialPanels(hasData) {
    const saved = readStored(cfg.PANELS_KEY) || {};
    const defaults = {
      warning: !readStored(cfg.WARNING_SEEN_KEY), // open only on the first visit
      update: !hasData,
      events: true,
      h2h: true,
    };
    writeStored(cfg.WARNING_SEEN_KEY, true);
    const panels = {};
    for (const key of Object.keys(defaults)) panels[key] = typeof saved[key] === "boolean" ? saved[key] : defaults[key];
    return panels;
  }

  const initialData = cache.load();

  createApp({
    data() {
      return {
        data: initialData,
        panels: initialPanels(Object.keys(initialData.events).length > 0),
        tokenInput: "", // the Session Token lives only here, in memory, and is cleared after each update
        busy: false,
        stopRequested: false,
        progress: null, // { done, total } once the event list is in
        status: null, // { key, params, kind: "info" | "error" | "warn" }
        storageWarning: false,
        showAllH2h: false,
        h2hSort: { key: "matches", dir: "desc" }, // not remembered: back to the default on every visit
        tcgPlusUrl: cfg.TCG_PLUS_URL,
      };
    },
    computed: {
      events() {
        const read = Object.values(this.data.events)
          .filter((entry) => entry.event && entry.history)
          .filter((entry) => entry.event.game_title_id === undefined || Number(entry.event.game_title_id) === cfg.OPTCG_GAME_TITLE_ID)
          .map((entry) => stats.readEvent(entry.event, entry.history));
        return stats.sortEvents(read);
      },
      results() {
        return this.events.filter(stats.hasResult);
      },
      summary() {
        return stats.summarize(this.events);
      },
      h2h() {
        return stats.headToHead(this.results);
      },
      h2hSorted() {
        return stats.sortHeadToHead(this.h2h, this.h2hSort.key, this.h2hSort.dir);
      },
      // Sorted first, then cut: sorting by win rate ascending shows the opponents you lose to most.
      h2hShown() {
        return this.showAllH2h ? this.h2hSorted : this.h2hSorted.slice(0, H2H_PREVIEW);
      },
      hasData() {
        return this.events.length > 0;
      },
      showPlacement() {
        return this.results.some((ev) => ev.placement !== null);
      },
      showLeader() {
        return this.results.some((ev) => ev.leader !== null);
      },
      bookmarkletHref() {
        return bookmarklet.href(location.origin + location.pathname, this.$i18n.lang);
      },
      updatedAtText() {
        return this.data.updatedAt ? this.formatDate(this.data.updatedAt, true) : null;
      },
    },
    watch: {
      // The update card opens by itself when something happens there, without changing the saved choice.
      busy(now) {
        if (now) this.panels.update = true;
      },
      status(now) {
        if (now) this.panels.update = true;
      },
      storageWarning(now) {
        if (now) this.panels.update = true;
      },
    },
    mounted() {
      const token = takeTokenFromUrl();
      if (token) {
        track("token-from-bookmarklet");
        this.update(token);
      }
    },
    methods: {
      submit() {
        const token = api.cleanToken(this.tokenInput);
        this.tokenInput = "";
        if (!token) {
          this.status = { key: "error.emptyToken", kind: "error" };
          return;
        }
        track("token-pasted");
        this.update(token);
      },

      async update(token) {
        if (this.busy) return;
        this.busy = true;
        this.stopRequested = false;
        this.progress = null;
        this.status = null;
        this.storageWarning = false;
        try {
          const result = await sync.refresh(token, {
            onProgress: (p) => (this.progress = p),
            isStopped: () => this.stopRequested,
          });
          this.data = result.data;
          this.storageWarning = result.storageFull;
          if (result.stopped) this.status = { key: "status.stopped", params: { done: result.fetched, total: result.total }, kind: "warn" };
          else if (result.fetched === 0) this.status = { key: "status.upToDate", kind: "info" };
          else this.status = { key: "status.done", params: { n: result.fetched }, kind: "info" };
          track("stats-updated", { fetched: result.fetched, stopped: result.stopped });
        } catch (e) {
          // Whatever was fetched before the error is already saved.
          this.data = cache.load();
          if (e instanceof api.AuthError) this.status = { key: "error.auth", kind: "error" };
          else if (e instanceof api.ApiError && e.message === "network") this.status = { key: "error.network", kind: "error" };
          else this.status = { key: "error.api", params: { code: e.message || "?" }, kind: "error" };
          track("stats-update-failed", { reason: e instanceof api.AuthError ? "auth" : e.message || "unknown" });
        } finally {
          token = null;
          this.busy = false;
          this.progress = null;
        }
      },

      // <details> fires "toggle" for clicks and for changes made through :open. Only a click leaves the
      // element out of step with panels, so only that is saved as the player's choice.
      onToggle(key, event) {
        const open = event.target.open;
        if (open === this.panels[key]) return;
        this.panels[key] = open;
        const saved = readStored(cfg.PANELS_KEY) || {};
        saved[key] = open;
        writeStored(cfg.PANELS_KEY, saved);
      },

      // First click: numbers high to low, names A→Z. Clicking the active column again flips it.
      sortH2h(key) {
        if (this.h2hSort.key === key) this.h2hSort.dir = this.h2hSort.dir === "asc" ? "desc" : "asc";
        else this.h2hSort = { key, dir: key === "name" ? "asc" : "desc" };
      },

      ariaSort(key) {
        if (this.h2hSort.key !== key) return "none";
        return this.h2hSort.dir === "asc" ? "ascending" : "descending";
      },

      stop() {
        this.stopRequested = true;
      },

      clearData() {
        if (!confirm(this.$t("status.clearConfirm"))) return;
        cache.clear();
        this.data = cache.load();
        this.status = { key: "status.cleared", kind: "info" };
        track("data-cleared");
      },

      formatDate(ms, withTime = false) {
        if (ms === null) return "—";
        const options = withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" };
        return new Intl.DateTimeFormat(i18n.locale(), options).format(new Date(ms));
      },

      formatPercent(ratio) {
        if (ratio === null) return "—";
        return new Intl.NumberFormat(i18n.locale(), { style: "percent", maximumFractionDigits: 1 }).format(ratio);
      },

      eventName(ev) {
        return ev.name || this.$t("events.unnamed", { id: ev.id });
      },

      track,
    },
  })
    .use(i18n.plugin("app.title"))
    .mount("#app");
})(window.OPTCGStats);
