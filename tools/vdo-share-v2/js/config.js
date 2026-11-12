window.VDOShare2 = window.VDOShare2 || {};

VDOShare2.config = {
  // Simultaneous screen shares per session (it is a P2P mesh: every screen is uploaded once per viewer).
  LIMIT_DEFAULT: 4,
  LIMIT_MIN: 1,
  LIMIT_MAX: 8,
  LIMIT_WARN_ABOVE: 6,
  NICKNAME_MAX: 30,

  NICKNAME_KEY: "vdoShare2:nickname", // localStorage
  SESSION_KEY_PREFIX: "vdoShare2:session:", // sessionStorage, + session ID
  TOUR_CREATE_KEY: "vdoShare2:tourCreate:v1",

  HEARTBEAT_MS: 4000, // ping interval on the data channel
  PEER_TIMEOUT_MS: 15000, // a participant silent for this long is dropped
  JOIN_TIMEOUT_MS: 45000, // no session state by then: wrong password or nobody there (covers a host
  // that is reconnecting to the signaling server, whose retry delay goes up to 30 s)
  JOIN_SLOW_MS: 15000, // after this, the connecting screen says it is taking longer than usual
  CREATOR_WAIT_MS: 4000, // a returning creator waits this long for an existing host
  REQUEST_TIMEOUT_MS: 5000, // share request without answer is retried once

  TIMER_DEFAULT_MS: 30 * 60 * 1000, // countdown preset when the timer is first enabled
  TIMER_DEFAULT_OVERTIME_MS: 5 * 60 * 1000, // overtime limit preset (0 = no limit)
  TIMER_MAX_MS: 10 * 60 * 60 * 1000,
  // Overtime limit presets in seconds (0 = no limit); any other value can be typed as "Custom".
  // The timer stops when overtime reaches the limit.
  TIMER_OVERTIME_OPTIONS: [0, 10, 30, 60, 120, 300, 600, 900, 1800],
};

(function (ns) {
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const ID_PATTERN = /^[A-Za-z0-9]{6,32}$/;

  // Uniform random alphanumeric ID (rejection sampling, as in v1's generateStreamId).
  ns.randomId = function (length) {
    const limit = 256 - (256 % ALPHABET.length);
    let id = "";
    while (id.length < length) {
      for (const byte of crypto.getRandomValues(new Uint8Array(length))) {
        if (byte < limit && id.length < length) id += ALPHABET[byte % ALPHABET.length];
      }
    }
    return id;
  };

  ns.isValidId = (id) => typeof id === "string" && ID_PATTERN.test(id);

  ns.cleanNickname = (value) =>
    typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, ns.config.NICKNAME_MAX) : "";

  ns.storage = {
    get(store, key) {
      try {
        return JSON.parse(store.getItem(key));
      } catch (e) {
        return null;
      }
    },
    set(store, key, value) {
      try {
        store.setItem(key, JSON.stringify(value));
      } catch (e) {
        // Storage unavailable: the app still works for this page view.
      }
    },
  };

  // Custom analytics event (no-op when /js/analytics.js is missing). Never pass session IDs or passwords.
  ns.track = function (name, data) {
    if (window.siteTrack) window.siteTrack(name, data);
  };
})(window.VDOShare2);
