import type { FactionId } from "@card-duel/engine";
import { formatCopy } from "@card-duel/strings";
import { FactionIcon } from "../cards/FactionIcon";
import { FACTION_ABILITY, FACTION_NAME } from "../cards/factions";
import copy from "../strings/en.json";
import { Overlay } from "./Overlay";

export function FactionDialog({
  who,
  faction,
  onClose,
}: {
  who: "you" | "opponent";
  faction: FactionId;
  onClose: () => void;
}) {
  return (
    <Overlay
      title={formatCopy(who === "you" ? copy.yourFaction : copy.opponentsFaction, {
        p0: FACTION_NAME[faction],
      })}
      onClose={onClose}
    >
      <div className={`faction-dialog faction-ink f-${faction}`} data-testid="faction-dialog">
        <FactionIcon faction={faction} />
        <p>
          <strong>{copy.factionAbility}</strong>
          {FACTION_ABILITY[faction]}
        </p>
      </div>
    </Overlay>
  );
}
