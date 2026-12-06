import { describe, expect, it } from "vitest";
import { cardDef, catalog } from "../cards/strings";
import { countCopies, deckCounters, deckGroups, NO_FILTERS, poolCards } from "./pool";

const cards = catalog?.cards ?? [];
const all = NO_FILTERS;
const ids = (list: { id: string }[]) => list.map((c) => c.id);

describe("pool", () => {
  it("shows the Faction's cards and Neutral Cards, never Leaders or the other Faction", () => {
    const pool = poolCards(cards, "swarm", all);
    expect(
      pool.every((c) => c.kind !== "leader" && (c.faction === "swarm" || c.faction === "neutral")),
    ).toBe(true);
    expect(pool.some((c) => c.faction === "neutral")).toBe(true);
  });

  it("sorts Units by Strength, highest first, then by name; Special Cards after all Units", () => {
    const pool = poolCards(cards, "court", all);
    const firstSpecial = pool.findIndex((c) => c.kind === "special");
    expect(pool.slice(firstSpecial).every((c) => c.kind === "special")).toBe(true);
    const strengths = pool.slice(0, firstSpecial).map((c) => (c.kind === "unit" ? c.strength : 0));
    expect(strengths).toEqual([...strengths].sort((a, b) => b - a));
  });

  it("filters by Row (Agile counts for Close and Ranged) or Special Cards", () => {
    expect(ids(poolCards(cards, "swarm", { ...all, row: "ranged" }))).toContain(
      "swarm-gale-shrike",
    );
    const specials = poolCards(cards, "swarm", { ...all, row: "special" });
    expect(specials.length).toBeGreaterThan(0);
    expect(specials.every((c) => c.kind === "special")).toBe(true);
  });

  it("filters the Faction's cards apart from Neutral Cards", () => {
    const faction = poolCards(cards, "court", { ...all, origin: "faction" });
    const neutral = poolCards(cards, "court", { ...all, origin: "neutral" });
    expect(faction.every((c) => c.faction === "court")).toBe(true);
    expect(neutral.every((c) => c.faction === "neutral")).toBe(true);
    expect(faction.length + neutral.length).toBe(poolCards(cards, "court", all).length);
  });

  it("filters Heroes and abilities; one Scorch filter covers every kind of Unit Scorch", () => {
    expect(
      poolCards(cards, "swarm", { ...all, ability: "hero" }).every(
        (c) => c.kind === "unit" && c.hero,
      ),
    ).toBe(true);
    expect(ids(poolCards(cards, "swarm", { ...all, ability: "muster" }))).toContain(
      "swarm-burrow-gnawer",
    );
    const scorch = { ...all, ability: "scorch" } as const;
    expect(ids(poolCards(cards, "vikings", scorch))).toContain("vikings-fire-raider");
    expect(ids(poolCards(cards, "elves", scorch))).toContain("elves-flame-sapper");
  });

  it("searches card names in any case", () => {
    expect(ids(poolCards(cards, "swarm", { ...all, search: "  GNAW " }))).toEqual([
      "swarm-burrow-gnawer",
    ]);
  });

  it("hides cards whose every copy is in the Deck", () => {
    const pool = poolCards(cards, "swarm", all);
    const full = pool.find((c) => c.maxCopies === 1);
    if (!full) throw new Error("no single-copy card");
    const copies = countCopies([full.id]);
    expect(ids(poolCards(cards, "swarm", all, copies))).toContain(full.id);
    expect(ids(poolCards(cards, "swarm", { ...all, hideUsedUp: true }, copies))).not.toContain(
      full.id,
    );
  });

  it("counts copies and the Deck's live counters, and groups the Deck by Row", () => {
    const deck = [
      "swarm-needle-wing",
      "swarm-needle-wing",
      "swarm-bone-warlord",
      "neutral-war-drum",
    ];
    expect(countCopies(deck).get("swarm-needle-wing")).toBe(2);
    expect(deckCounters(deck, cardDef)).toEqual({ total: 4, units: 3, specials: 1, strength: 14 });
    expect(
      deckGroups(deck, cardDef).map((g) => [
        g.label,
        g.size,
        g.entries.map((e) => [e.def.id, e.count]),
      ]),
    ).toEqual([
      ["Close", 1, [["swarm-bone-warlord", 1]]],
      ["Ranged", 2, [["swarm-needle-wing", 2]]],
      ["Special Cards", 1, [["neutral-war-drum", 1]]],
    ]);
  });
});
