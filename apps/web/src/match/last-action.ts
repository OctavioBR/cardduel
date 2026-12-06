import type { CardId, MatchEvent, RowId, Seat, SeatView } from "@card-duel/engine";
import { formatCopy } from "@card-duel/strings";
import { cardName } from "../cards/strings";
import copy from "../strings/en.json";

export interface LoggedAction {
  text: string;
  card?: { cardId: CardId; zone: RowId | "weather" | "none" };
  /** A Leader ability, marked with a crown. */
  leader?: true;
}

/**
 * The Turn a batch of events records, as one line from the Seat's point of view: a card
 * Played, a Leader ability used or a Pass (saying so when the Turn Timer ran out). Null when the batch holds none (a Redraw, say),
 * so the board keeps showing the previous one.
 */
export function lastAction(
  events: readonly MatchEvent[],
  seat: Seat,
  view: Pick<SeatView, "you" | "opponent">,
): LoggedAction | null {
  for (const e of events) {
    // Cards a Leader ability Plays follow its leaderUsed event, which names the action.
    if (e.type === "cardPlayed" && e.via !== "leader") {
      const mine = e.seat === seat;
      const text = formatCopy(mine ? copy.lastActionYouPlayed : copy.lastActionOpponentPlayed, {
        card: cardName(e.card.cardId),
      });
      return { text, card: { cardId: e.card.cardId, zone: e.zone } };
    }
    if (e.type === "leaderUsed") {
      const mine = e.seat === seat;
      const leader = (mine ? view.you : view.opponent).leader.cardId;
      const text = formatCopy(
        mine ? copy.lastActionYouUsedLeader : copy.lastActionOpponentUsedLeader,
        { leader: cardName(leader) },
      );
      return { text, leader: true };
    }
    if (e.type === "passed") {
      const mine = e.seat === seat;
      if (e.reason === "turnTimer")
        return { text: mine ? copy.lastActionYouTimedOut : copy.lastActionOpponentTimedOut };
      return { text: mine ? copy.lastActionYouPassed : copy.lastActionOpponentPassed };
    }
  }
  return null;
}

/** How many past actions the Action History keeps. */
export const ACTION_HISTORY_SIZE = 10;

/** Adds `action` as the newest, dropping the oldest past ACTION_HISTORY_SIZE. */
export function pushAction<T>(history: readonly T[], action: T): T[] {
  return [action, ...history].slice(0, ACTION_HISTORY_SIZE);
}
