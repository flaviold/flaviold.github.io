// Calls the Bandai TCG+ API straight from the browser with the player's Session Token.
// The token only ever goes to api.bandai-tcg-plus.com.
(function (ns) {
  const cfg = ns.config;

  class AuthError extends Error {}
  class ApiError extends Error {}

  async function get(path, token) {
    let response;
    try {
      response = await fetch(cfg.API_BASE + path, { headers: { "X-Authentication": token } });
    } catch (e) {
      throw new ApiError("network");
    }
    if (response.status === 401 || response.status === 403) throw new AuthError(String(response.status));
    if (!response.ok) throw new ApiError(String(response.status));
    const body = await response.json().catch(() => null);
    if (!body || !body.success) throw new ApiError("format");
    return body.success;
  }

  // The player's past events, newest first as Bandai returns them.
  async function fetchMyEvents(token) {
    const query = new URLSearchParams({
      favorite: 0,
      game_title_id: cfg.OPTCG_GAME_TITLE_ID,
      limit: cfg.EVENT_LIST_LIMIT,
      offset: 0,
      past_event_display_flg: 1,
      selected_tab: 3,
    });
    const data = await get("/my/event?" + query, token);
    return Array.isArray(data.events) ? data.events : [];
  }

  // The player's rounds in one event.
  function fetchEventHistory(token, eventId) {
    return get(`/event/${encodeURIComponent(eventId)}/history`, token);
  }

  // Accepts the bare token or a pasted "X-Authentication: <token>" header line.
  function cleanToken(raw) {
    return String(raw || "")
      .trim()
      .replace(/^x-authentication\s*:\s*/i, "")
      .replace(/^["']|["']$/g, "")
      .trim();
  }

  ns.api = { fetchMyEvents, fetchEventHistory, cleanToken, AuthError, ApiError };
})(window.OPTCGStats);
