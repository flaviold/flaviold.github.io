// Brings the cache up to date: lists the player's events, then fetches the history of each event not
// saved yet, one request at a time. The cache is saved after every event, so a stop keeps the progress.
(function (ns) {
  const cfg = ns.config;
  const { api, cache, stats } = ns;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Past events don't change, so a saved one is fetched again only if it may have been still running.
  function needsFetch(entry, now) {
    if (!entry || !entry.history) return true;
    const ev = stats.readEvent(entry.event, entry.history);
    if (ev.rounds.length === 0) return true;
    if (ev.date !== null && entry.fetchedAt - ev.date < cfg.REFETCH_WINDOW_MS && now - entry.fetchedAt > 60 * 60 * 1000) return true;
    return false;
  }

  // onProgress({ done, total }); isStopped() is checked between requests.
  // Resolves to { data, fetched, total, stopped, storageFull }; rejects with api.AuthError / api.ApiError.
  async function refresh(token, { onProgress = () => {}, isStopped = () => false } = {}) {
    const data = cache.load();
    const events = await api.fetchMyEvents(token);
    const now = Date.now();

    // Keep the list's latest event data even for events whose history is not refetched.
    for (const event of events) {
      const id = String(event.id);
      data.events[id] = { ...data.events[id], event };
    }

    const queue = events.map((e) => String(e.id)).filter((id) => needsFetch(data.events[id], now));
    let fetched = 0;
    let storageFull = false;
    onProgress({ done: 0, total: queue.length });

    for (const id of queue) {
      if (isStopped()) break;
      if (fetched > 0) await sleep(cfg.REQUEST_GAP_MS);
      if (isStopped()) break;
      const history = await api.fetchEventHistory(token, id);
      data.events[id] = { ...data.events[id], history, fetchedAt: Date.now() };
      fetched += 1;
      data.updatedAt = Date.now();
      if (!cache.save(data)) storageFull = true;
      onProgress({ done: fetched, total: queue.length });
    }

    data.updatedAt = Date.now();
    if (!cache.save(data)) storageFull = true;
    return { data, fetched, total: queue.length, stopped: fetched < queue.length, storageFull };
  }

  ns.sync = { refresh, needsFetch };
})(window.OPTCGStats);
