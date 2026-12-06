import type { FactionId } from "@card-duel/engine";
import copy from "../strings/en.json";

/** Every playable Faction, in the order the Decks page shows them. */
export { FACTIONS } from "@card-duel/engine";

export const FACTION_NAME: Record<FactionId, string> = {
  swarm: copy.swarm,
  court: copy.court,
  kingdom: copy.kingdom,
  vikings: copy.vikings,
  elves: copy.elves,
  dwarves: copy.dwarves,
  corsairs: copy.corsairs,
};

export const FACTION_ABILITY: Record<FactionId, string> = {
  swarm: copy.swarmAbility,
  court: copy.courtAbility,
  kingdom: copy.kingdomAbility,
  vikings: copy.vikingsAbility,
  elves: copy.elvesAbility,
  dwarves: copy.dwarvesAbility,
  corsairs: copy.corsairsAbility,
};
