import { DEV_PLAIN_CARDS, devPlainDeck } from "@card-duel/catalog";
import {
  type Action,
  applyAction,
  createMatch,
  filterEvents,
  type MatchState,
  type Seat,
  viewFor,
} from "@card-duel/engine";
import { describe, expect, it } from "vitest";
import { cardName } from "../cards/strings";
import { ACTION_HISTORY_SIZE, lastAction, pushAction } from "./last-action";

const created = createMatch({
  seed: 5,
  decks: [devPlainDeck("swarm"), devPlainDeck("court")],
  cards: DEV_PLAIN_CARDS,
}).state;
const started = [0, 1].reduce<MatchState>((s, seat) => {
  const result = applyAction(s, seat as Seat, { type: "confirmRedraw" });
  if (!result.ok) throw new Error(result.rejection.message);
  return result.state;
}, created);
const actor = started.turn as Seat;
const other: Seat = actor === 0 ? 1 : 0;

/** Applies the actor's action and describes it from each Seat. */
function describeFromBothSeats(action: Action, timedOut = false) {
  const result = applyAction(started, actor, action, { timedOut });
  if (!result.ok) throw new Error(result.rejection.message);
  return [actor, other].map(
    (seat) =>
      lastAction(filterEvents(result.events, seat), seat, viewFor(result.state, seat))?.text,
  );
}

describe("lastAction", () => {
  it("names the card Played, from each Seat's point of view", () => {
    const view = viewFor(started, actor);
    const play = view.legalActions.find((a) => a.type === "play");
    if (play?.type !== "play") throw new Error("no play");
    const card = view.you.hand.find((c) => c.uid === play.card);
    const name = cardName(card?.cardId ?? "");
    const { preview: _preview, ...action } = play;
    expect(describeFromBothSeats(action as Action)).toEqual([
      `You played ${name}.`,
      `Opponent played ${name}.`,
    ]);
  });

  it("carries the card Played and where it landed, but no card for a Pass", () => {
    const view = viewFor(started, actor);
    const play = view.legalActions.find((a) => a.type === "play");
    if (play?.type !== "play") throw new Error("no play");
    const card = view.you.hand.find((c) => c.uid === play.card);
    const { preview: _preview, ...action } = play;
    const result = applyAction(started, actor, action as Action);
    if (!result.ok) throw new Error(result.rejection.message);
    const logged = lastAction(result.events, actor, viewFor(result.state, actor));
    expect(logged?.card?.cardId).toBe(card?.cardId);
    expect(logged?.card?.zone).not.toBe("none");
    const passed = applyAction(started, actor, { type: "pass" });
    if (!passed.ok) throw new Error(passed.rejection.message);
    expect(lastAction(passed.events, actor, viewFor(passed.state, actor))?.card).toBeUndefined();
  });

  it("describes a Pass", () => {
    expect(describeFromBothSeats({ type: "pass" })).toEqual(["You Passed.", "Opponent Passed."]);
  });

  it("says when the Turn Timer ran out", () => {
    expect(describeFromBothSeats({ type: "pass" }, true)).toEqual([
      "Time ran out. You Passed.",
      "Time ran out. Opponent Passed.",
    ]);
  });

  it("marks a Leader ability with a crown", () => {
    const view = viewFor(started, other);
    const logged = lastAction(
      [{ type: "leaderUsed", seat: actor, ability: "clearWeather" }],
      other,
      view,
    );
    expect(logged).toEqual({
      text: `Opponent used their Leader, ${cardName(view.opponent.leader.cardId)}.`,
      leader: true,
    });
  });

  it("is null for a batch without a Turn, such as a Redraw", () => {
    const result = applyAction(created, 0, { type: "confirmRedraw" });
    if (!result.ok) throw new Error(result.rejection.message);
    expect(lastAction(result.events, 0, viewFor(result.state, 0))).toBeNull();
  });
});

describe("pushAction", () => {
  it("keeps the newest first and drops the oldest past the limit", () => {
    let history: string[] = [];
    for (let i = 1; i <= ACTION_HISTORY_SIZE + 2; i++) history = pushAction(history, `a${i}`);
    expect(history).toHaveLength(ACTION_HISTORY_SIZE);
    expect(history[0]).toBe(`a${ACTION_HISTORY_SIZE + 2}`);
    expect(history.at(-1)).toBe("a3");
  });
});
