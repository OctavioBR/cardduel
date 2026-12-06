import type { CardDefinition, DeckSpec, FactionId } from "@card-duel/engine";
import cards from "../../data/v3/cards.json";
import limits from "../../data/v3/limits.json";
import starterDecks from "../../data/v3/starter-decks.json";
import en from "../../data/v3/strings/en.json";
import type { CatalogData, DeckLimits, StringTable } from "../types";

/** Card Catalog v3 adds Dwarves and Corsairs. */
export const V3: CatalogData = {
  version: "v3",
  cards: cards as CardDefinition[],
  starterDecks: starterDecks as Partial<Record<FactionId, DeckSpec>>,
  limits: limits as DeckLimits,
  strings: { en: en as StringTable },
};
