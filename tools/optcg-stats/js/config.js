window.OPTCGStats = window.OPTCGStats || {};

(function (ns) {
  ns.config = {
    // Unofficial, undocumented Bandai TCG+ API (see docs/adr/0001-own-session-token-not-member-lookup.md).
    API_BASE: "https://api.bandai-tcg-plus.com/api/user",
    TCG_PLUS_URL: "https://www.bandai-tcg-plus.com/",
    OPTCG_GAME_TITLE_ID: 4,
    EVENT_LIST_LIMIT: 1000,
    REQUEST_GAP_MS: 1000, // pause between requests: gentle on Bandai's servers, lower ban risk

    // An event saved with no matches, or saved within this long after it took place, is fetched again
    // on the next refresh (it may have been still running).
    REFETCH_WINDOW_MS: 3 * 24 * 60 * 60 * 1000,

    CACHE_KEY: "optcgStats:v1", // localStorage: fetched results, never the Session Token
    PANELS_KEY: "optcgStats:panels", // localStorage: which cards the player opened or closed
    WARNING_SEEN_KEY: "optcgStats:warningSeen", // localStorage: the warning starts collapsed after the first visit
  };

  // Analytics only: never pass the token or player data here.
  ns.track = function (name, data) {
    if (window.siteTrack) window.siteTrack(name, data);
  };
})(window.OPTCGStats);
