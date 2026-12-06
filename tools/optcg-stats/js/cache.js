// Fetched results, kept in localStorage so the player can see them again without a token.
// Raw API responses are stored, so a change in how they are read needs no refetch.
// Shape: { updatedAt: ms, events: { [eventId]: { event, history, fetchedAt } } }
(function (ns) {
  const cfg = ns.config;

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(cfg.CACHE_KEY));
      if (data && typeof data.events === "object") return data;
    } catch (e) {
      // Missing or unreadable: start empty.
    }
    return { updatedAt: null, events: {} };
  }

  // Returns false when the browser refused to store it (storage full or disabled).
  function save(data) {
    try {
      localStorage.setItem(cfg.CACHE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function clear() {
    try {
      localStorage.removeItem(cfg.CACHE_KEY);
    } catch (e) {
      // Nothing to clear.
    }
  }

  ns.cache = { load, save, clear };
})(window.OPTCGStats);
