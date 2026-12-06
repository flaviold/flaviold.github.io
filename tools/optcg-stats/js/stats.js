// Reads raw Bandai TCG+ responses into the domain (see GLOSSARY.md) and computes the stats.
// Pure functions, no DOM. Confirmed fields: events[].id, rounds[].is_win, rounds[].opponent_users[].
// membership_number. Every other field name is a guess, tried in order, to check against real data.
(function (root) {
  const FIELDS = {
    eventName: ["name", "event_name", "title"],
    eventDate: ["start_datetime", "event_date", "start_date", "held_date", "date"],
    eventStore: ["organizer_name", "store_name", "shop_name", "place_name", "venue_name"],
    opponentName: ["player_name", "nickname", "name", "user_name"],
    placement: ["rank", "ranking", "final_rank", "standing"],
    leader: ["leader_name", "leader_card_name", "deck_leader_name"],
  };

  function pick(obj, keys) {
    if (!obj || typeof obj !== "object") return null;
    for (const key of keys) {
      const value = obj[key];
      if (value !== undefined && value !== null && value !== "") return value;
    }
    return null;
  }

  // Bandai dates look like "2024-05-12 13:00:00"; Safari needs the "T".
  function parseDate(value) {
    if (value === null) return null;
    const ms = typeof value === "number" ? value : Date.parse(String(value).replace(" ", "T"));
    return Number.isFinite(ms) ? ms : null;
  }

  function readOpponent(round) {
    const users = Array.isArray(round.opponent_users) ? round.opponent_users : [];
    const user = users[0];
    if (!user) return null;
    const memberNumber = user.membership_number ? String(user.membership_number) : null;
    const name = pick(user, FIELDS.opponentName);
    if (!memberNumber && !name) return null;
    return { memberNumber, name: name ? String(name) : null };
  }

  // A round with no opponent is a Bye: shown, but not a Match.
  function readRound(round) {
    const opponent = readOpponent(round);
    return { won: Boolean(round.is_win), bye: opponent === null, opponent };
  }

  // One event from the list plus its history. history may be null when it has not been fetched yet.
  function readEvent(event, history) {
    const rounds = history && Array.isArray(history.rounds) ? history.rounds.map(readRound) : [];
    const matches = rounds.filter((r) => !r.bye);
    const placement = pick(history, FIELDS.placement);
    const leader = pick(history, FIELDS.leader);
    return {
      id: String(event.id),
      name: pick(event, FIELDS.eventName) || pick(history, FIELDS.eventName),
      date: parseDate(pick(event, FIELDS.eventDate) || pick(history, FIELDS.eventDate)),
      store: pick(event, FIELDS.eventStore) || pick(history, FIELDS.eventStore),
      rounds,
      wins: matches.filter((r) => r.won).length,
      losses: matches.filter((r) => !r.won).length,
      byes: rounds.length - matches.length,
      placement: typeof placement === "number" || typeof placement === "string" ? placement : null,
      leader: typeof leader === "string" ? leader : null,
    };
  }

  // An event the player entered without playing a Match has no Event Result.
  function hasResult(ev) {
    return ev.wins + ev.losses > 0;
  }

  function summarize(events) {
    const results = events.filter(hasResult);
    const wins = results.reduce((n, ev) => n + ev.wins, 0);
    const losses = results.reduce((n, ev) => n + ev.losses, 0);
    const matches = wins + losses;
    return {
      events: results.length,
      ignored: events.length - results.length,
      wins,
      losses,
      matches,
      winRate: matches ? wins / matches : null,
    };
  }

  // Head-to-Head Records, most played opponent first. Opponents are matched by member number, by name
  // when there is none.
  function headToHead(events) {
    const records = new Map();
    for (const ev of events) {
      for (const round of ev.rounds) {
        if (round.bye) continue;
        const { memberNumber, name } = round.opponent;
        const key = memberNumber ? "m:" + memberNumber : "n:" + name;
        const record = records.get(key) || { key, memberNumber, name, wins: 0, losses: 0 };
        if (!record.name && name) record.name = name;
        if (round.won) record.wins += 1;
        else record.losses += 1;
        records.set(key, record);
      }
    }
    return [...records.values()].sort(
      (a, b) => b.wins + b.losses - (a.wins + a.losses) || b.wins - a.wins || String(a.name).localeCompare(String(b.name))
    );
  }

  // Sorts Head-to-Head Records by "name", "matches" or "winRate". dir ("asc" | "desc") applies to that
  // column only; ties always fall back the same way: more matches first (higher win rate first when
  // sorting by matches), then name A→Z. Opponents without a name always go last when sorting by name.
  function sortHeadToHead(records, key, dir) {
    const sign = dir === "asc" ? 1 : -1;
    const matches = (r) => r.wins + r.losses;
    const winRate = (r) => (matches(r) ? r.wins / matches(r) : 0);
    const byName = (a, b) => String(a.name ?? "").localeCompare(String(b.name ?? ""), undefined, { sensitivity: "base" });
    const primary = {
      name: (a, b) => (!a.name !== !b.name ? (a.name ? -1 : 1) : sign * byName(a, b)),
      matches: (a, b) => sign * (matches(a) - matches(b)),
      winRate: (a, b) => sign * (winRate(a) - winRate(b)),
    }[key];
    const ties = key === "matches" ? [(a, b) => winRate(b) - winRate(a), byName] : [(a, b) => matches(b) - matches(a), byName];
    return [...records].sort((a, b) => primary(a, b) || ties[0](a, b) || ties[1](a, b));
  }

  // Newest first; undated events last.
  function sortEvents(events) {
    return [...events].sort((a, b) => (b.date ?? -Infinity) - (a.date ?? -Infinity));
  }

  const stats = { readEvent, hasResult, summarize, headToHead, sortHeadToHead, sortEvents, parseDate };
  if (typeof module !== "undefined" && module.exports) module.exports = stats;
  else root.OPTCGStats.stats = stats;
})(typeof window !== "undefined" ? window : globalThis);
