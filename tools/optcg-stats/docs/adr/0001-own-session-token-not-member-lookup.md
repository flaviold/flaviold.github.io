# Read the player's own data with their Session Token, not a member-number lookup

Bandai TCG+ (unofficial API `api.bandai-tcg-plus.com`) only shows event history, match wins/losses and ranking points to the logged-in player. No endpoint looks up another player by member number. Public data is limited to per-event standings: rank and name only. So the tool asks the player for their own Session Token and calls the API straight from the browser (CORS allows any origin), with no server of ours in between. Only the player can see their own stats. Viewing other players is out of scope.

## Considered Options

- **Aggregate public per-event standings by player name**: no risk, but ranks only (no W/L or Win Rate). It would mean scanning thousands of events through a slow listing endpoint, and players with the same name would get mixed up.
- **Manual match log**: no Bandai dependency, but loses the point of the tool.

## Consequences

The API is undocumented and unsanctioned. It can change or break without notice, and a community tool using the same approach warns of possible account bans. The page has to say this plainly.
