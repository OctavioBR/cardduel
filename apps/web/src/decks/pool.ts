import type { CardDefinition, FactionId, RowId, UnitAbility } from "@card-duel/engine";
import { cardName } from "../cards/strings";
import copy from "../strings/en.json";

export type RowFilter = "all" | RowId | "special";
export type OriginFilter = "all" | "faction" | "neutral";
export type AbilityFilter = "all" | "hero" | UnitAbility;

const FILTER_MATCHES: Partial<Record<UnitAbility, UnitAbility[]>> = {
  scorch: ["scorch", "battlefieldScorch"],
};

export interface PoolFilters {
  row: RowFilter;
  origin: OriginFilter;
  ability: AbilityFilter;
  search: string;
  hideUsedUp: boolean;
}

export const NO_FILTERS: PoolFilters = {
  row: "all",
  origin: "all",
  ability: "all",
  search: "",
  hideUsedUp: false,
};

/**
 * Deck builder order: Units by Strength, highest first, then by name; Special Cards after
 * every Unit, by name.
 */
export function compareCards(a: CardDefinition, b: CardDefinition): number {
  const rank = (c: CardDefinition) => (c.kind === "unit" ? 0 : 1);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  const sa = a.kind === "unit" ? a.strength : 0;
  const sb = b.kind === "unit" ? b.strength : 0;
  if (sa !== sb) return sb - sa;
  return cardName(a.id).localeCompare(cardName(b.id));
}

function matchesRow(c: CardDefinition, row: RowFilter): boolean {
  if (row === "all") return true;
  if (row === "special") return c.kind === "special";
  if (c.kind !== "unit") return false;
  return c.abilities.includes("agile") ? row === "close" || row === "ranged" : c.row === row;
}

function matchesAbility(c: CardDefinition, ability: AbilityFilter): boolean {
  if (ability === "all") return true;
  if (c.kind !== "unit") return false;
  if (ability === "hero") return c.hero;
  const matches = FILTER_MATCHES[ability] ?? [ability];
  return matches.some((a) => c.abilities.includes(a));
}

/**
 * The pool for a Faction: its cards plus Neutral Cards (no Leaders, no Side Deck cards),
 * filtered and sorted. `copies` counts what the Deck already holds, for Hide used up.
 */
export function poolCards(
  cards: CardDefinition[],
  faction: FactionId,
  filters: PoolFilters,
  copies: Map<string, number> = new Map(),
): CardDefinition[] {
  const search = filters.search.trim().toLocaleLowerCase();
  return cards
    .filter((c) => c.kind !== "leader" && (c.faction === faction || c.faction === "neutral"))
    .filter((c) => !(c.kind === "unit" && c.sideDeck))
    .filter(
      (c) =>
        filters.origin === "all" || (filters.origin === "neutral") === (c.faction === "neutral"),
    )
    .filter((c) => matchesRow(c, filters.row))
    .filter((c) => matchesAbility(c, filters.ability))
    .filter((c) => !search || cardName(c.id).toLocaleLowerCase().includes(search))
    .filter((c) => !filters.hideUsedUp || (copies.get(c.id) ?? 0) < c.maxCopies)
    .sort(compareCards);
}

/** Copies of each card id in a card list. */
export function countCopies(cards: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of cards) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

export interface DeckCounters {
  total: number;
  units: number;
  specials: number;
  strength: number;
}

export function deckCounters(
  cards: string[],
  lookup: (id: string) => CardDefinition | undefined,
): DeckCounters {
  const out = { total: cards.length, units: 0, specials: 0, strength: 0 };
  for (const id of cards) {
    const def = lookup(id);
    if (def?.kind === "unit") {
      out.units++;
      out.strength += def.strength;
    } else if (def?.kind === "special") out.specials++;
  }
  return out;
}

export type DeckGroupKey = RowId | "special";

/** The Deck grouped by Row (Special Cards last), each group in builder order. */
export function deckGroups(
  cards: string[],
  lookup: (id: string) => CardDefinition | undefined,
): {
  key: DeckGroupKey;
  label: string;
  /** Cards in the group, every copy counted. */
  size: number;
  entries: { def: CardDefinition; count: number }[];
}[] {
  const counts = countCopies(cards);
  const defs = [...counts.keys()]
    .map(lookup)
    .filter((d): d is CardDefinition => !!d)
    .sort(compareCards);
  const groups = [
    { key: "close", label: copy.close },
    { key: "ranged", label: copy.ranged },
    { key: "siege", label: copy.siege },
    { key: "special", label: copy.specialCards },
  ] as const;
  return groups
    .map((g) => {
      const entries = defs
        .filter((d) => (d.kind === "unit" ? d.row === g.key : g.key === "special"))
        .map((def) => ({ def, count: counts.get(def.id) ?? 0 }));
      return { ...g, size: entries.reduce((n, e) => n + e.count, 0), entries };
    })
    .filter((g) => g.entries.length > 0);
}
