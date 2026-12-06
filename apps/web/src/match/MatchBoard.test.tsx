import { DEV_PLAIN_CARDS, devPlainDeck } from "@card-duel/catalog";
import { applyAction, createMatch, type MatchState, type Seat, viewFor } from "@card-duel/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FactionDialog } from "./FactionDialog";
import { LeaderDialog } from "./LeaderDialog";
import { MatchBoard } from "./MatchBoard";
import { targetsFor } from "./targets";

const created = createMatch({
  seed: 5,
  decks: [devPlainDeck("swarm"), devPlainDeck("court")],
  cards: DEV_PLAIN_CARDS,
}).state;
/** Both Seats keep their hands, so the first Turn has started. */
const state = [0, 1].reduce<MatchState>((s, seat) => {
  const result = applyAction(s, seat as Seat, { type: "confirmRedraw" });
  if (!result.ok) throw new Error(result.rejection.message);
  return result.state;
}, created);

describe("MatchBoard", () => {
  it("shows Redraw controls before the first Turn", () => {
    const html = renderToStaticMarkup(<MatchBoard view={viewFor(created, 0)} send={() => {}} />);
    expect(html).toContain("Keep hand");
    expect(html).toContain("0/2 returned");
  });

  it("renders six Rows, the hand and Pass from the view", () => {
    const view = viewFor(state, state.turn as Seat);
    const html = renderToStaticMarkup(<MatchBoard view={view} send={() => {}} />);
    expect(html.match(/data-testid="row-/g)).toHaveLength(6);
    expect(html.match(/data-testid="hand-card"/g)).toHaveLength(10);
    expect(html).toContain("Your Turn");
    expect(html).toContain("Pass");
  });

  it("shows the Match result and each Round's Scores beside the battlefield, not in a dialog", () => {
    const view = {
      ...viewFor(state, 0),
      phase: "ended" as const,
      turn: null,
      legalActions: [],
      result: { outcome: "win" as const, winner: 0 as Seat, reason: "gems" as const },
      rounds: [
        { scores: { you: 21, opponent: 17 }, winner: "you" as const },
        { scores: { you: 9, opponent: 30 }, winner: "opponent" as const },
        { scores: { you: 25, opponent: 24 }, winner: "you" as const },
      ],
    };
    const html = renderToStaticMarkup(<MatchBoard view={view} send={() => {}} />);
    expect(html).not.toContain('role="dialog"');
    expect(html.match(/data-testid="row-/g)).toHaveLength(6);
    expect(html).toContain("You won the Match");
    expect(html).toContain("Round 3");
    expect(html.match(/class="round-won who-you"/g)).toHaveLength(2);
    expect(html.match(/class="round-won who-opponent">30/g)).toHaveLength(1);
    expect(html).not.toContain("pass-button");
  });

  it("takes playable Rows only from the view's legal actions", () => {
    const view = viewFor(state, state.turn as Seat);
    const card = view.you.hand[0];
    if (!card) throw new Error("empty hand");
    const targets = targetsFor(view, card.uid);
    expect(targets).toHaveLength(1);
    expect(targets[0]).toMatchObject({ kind: "row", side: "you" });
    expect(targets[0]?.action.preview).toBeDefined();
    const waiting = viewFor(state, state.turn === 0 ? 1 : 0);
    expect(targetsFor(waiting, waiting.you.hand[0]?.uid ?? -1)).toEqual([]);
  });

  it("lets the only Elves player pick who starts beside the Redraw", () => {
    const elves = createMatch({
      seed: 5,
      decks: [devPlainDeck("elves"), devPlainDeck("court")],
      cards: DEV_PLAIN_CARDS,
    }).state;
    const html = renderToStaticMarkup(<MatchBoard view={viewFor(elves, 0)} send={() => {}} />);
    expect(html).toContain("Keep hand");
    expect(html).toMatch(
      /first-turn-option f-elves" aria-pressed="false"[^>]*>I take the first Turn/,
    );
    expect(html).toMatch(/first-turn-option f-court" aria-pressed="false"[^>]*>My opponent takes/);
    const opponent = renderToStaticMarkup(<MatchBoard view={viewFor(elves, 1)} send={() => {}} />);
    expect(opponent).not.toContain("first-turn-option");

    const asking = [0, 1].reduce<MatchState>((s, seat) => {
      const result = applyAction(s, seat as Seat, { type: "confirmRedraw" });
      if (!result.ok) throw new Error(result.rejection.message);
      return result.state;
    }, elves);
    const choosing = renderToStaticMarkup(<MatchBoard view={viewFor(asking, 0)} send={() => {}} />);
    expect(choosing).toContain("Choose who takes the first Turn to start the Match.");
    expect(choosing.match(/first-turn-option f-/g)).toHaveLength(2);
  });
});

describe("board info dialogs", () => {
  it("explains either player's Faction ability", () => {
    const html = renderToStaticMarkup(
      <FactionDialog who="opponent" faction="court" onClose={() => {}} />,
    );
    expect(html).toContain("Opponent&#x27;s Faction: Court");
    expect(html).toContain("You win tied Rounds.");
  });

  it("shows the opponent's Leader read only", () => {
    const view = viewFor(state, state.turn as Seat);
    const html = renderToStaticMarkup(
      <LeaderDialog who="opponent" view={view} send={() => {}} onClose={() => {}} locked={false} />,
    );
    expect(html).toContain("Opponent&#x27;s Leader:");
    expect(html).not.toContain("Use Leader ability");
    expect(html).not.toContain("Wait for your Turn");
  });
});
