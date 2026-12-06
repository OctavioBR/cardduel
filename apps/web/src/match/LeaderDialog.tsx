import type { Action, SeatView } from "@card-duel/engine";
import { formatCopy } from "@card-duel/strings";
import { Card } from "../cards/Card";
import { ROW_LABEL } from "../cards/icons";
import { cardName, cardText } from "../cards/strings";
import copy from "../strings/en.json";
import { Overlay } from "./Overlay";
import { leaderState } from "./PlayerPanel";
import { PreviewSummary } from "./PreviewSummary";

/**
 * Shows a Leader's ability. For your own Leader it also shows the Play Preview, and a confirm
 * button uses it; the opponent's Leader is read only.
 */
export function LeaderDialog({
  who,
  view,
  send,
  onClose,
  locked,
}: {
  who: "you" | "opponent";
  view: SeatView;
  send: (action: Action) => void;
  onClose: () => void;
  locked: boolean;
}) {
  const leader = view[who].leader;
  const uses = who === "you" ? view.legalActions.filter((a) => a.type === "leader") : [];
  const state = leaderState(leader);
  const title = who === "you" ? copy.leader : copy.opponentsLeader;
  const reason =
    who === "opponent"
      ? leader.cancelled
        ? copy.yourLeaderCancelsThisLeader
        : leader.passive
          ? copy.aPassiveLeaderItsRuleIs
          : leader.used
            ? copy.alreadyUsedThisMatch
            : null
      : leader.cancelled
        ? copy.yourOpponentsLeaderCancelsThis
        : leader.passive
          ? copy.aPassiveLeaderItsRuleIs
          : leader.used
            ? copy.alreadyUsedThisMatch
            : view.you.passed
              ? copy.youHavePassedThisRound
              : view.turn !== "you"
                ? copy.waitForYourTurn
                : copy.nothingToUseItOnRight;
  return (
    <Overlay title={formatCopy(title, { p0: cardName(leader.cardId) })} onClose={onClose}>
      <div className="leader-dialog">
        <Card cardId={leader.cardId} size="tile" />
        <div className="leader-body">
          <p>{cardText(leader.cardId)}</p>
          {uses.length === 0 && reason ? <p className="muted">{reason}</p> : null}
          {uses.map((use) =>
            use.type === "leader" ? (
              <div key={use.row ?? "use"} className="leader-use">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    send(use);
                    onClose();
                  }}
                >
                  {use.row
                    ? formatCopy(copy.useOnYourRow, { p0: ROW_LABEL[use.row] })
                    : copy.useLeaderAbility}
                </button>
                <PreviewSummary view={view} preview={use.preview} />
              </div>
            ) : null,
          )}
          <p className="muted">
            {copy.state}
            {state.text}
          </p>
        </div>
      </div>
    </Overlay>
  );
}
