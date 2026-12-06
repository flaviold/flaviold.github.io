# OPTCG Stats

Shows a player their own One Piece Card Game (OPTCG) record from Bandai TCG+, using their own logged-in session.

## Language

**Player**:
A person registered on Bandai TCG+ who takes part in OPTCG events.
_Avoid_: user, account

**Member Number**:
The number Bandai TCG+ shows on a player's profile, used for event entry. Not used to look players up: Bandai TCG+ offers no way to do that.
_Avoid_: Bandai ID, Bandai Namco ID (that is the login account, a different thing), player ID

**Session Token**:
The secret that proves a player is logged in to Bandai TCG+. Whoever holds it can act as that player.
_Avoid_: password, key, Bandai ID

**Event**:
An OPTCG tournament or store event registered on Bandai TCG+ that a player entered.
_Avoid_: tournament, match

**Match**:
One round between two players in an event, won or lost as a whole however many games it took (Bo1 or Bo3).
_Avoid_: game, round

**Opponent**:
The other player in a match.
_Avoid_: enemy, adversary

**Bye**:
A round with no opponent, awarded as an automatic win. It is not a match.
_Avoid_: free win, walkover

**Event Result**:
A player's outcome in one event: the matches won and lost (placement too, when Bandai TCG+ provides it). An event the player entered without playing a match has no event result.
_Avoid_: score, standing

**Win Rate**:
Matches won divided by matches played, across all of a player's event results. Byes don't count.
_Avoid_: winrate %, performance

**Head-to-Head Record**:
A player's matches won and lost against one specific opponent, across all events.
_Avoid_: rivalry, matchup (that usually means deck vs. deck)
