import { expect, it } from "vitest";
import { shownRecord } from "./record";

it("counts Disconnect Wins as wins and Disconnect Losses as losses", () => {
  expect(
    shownRecord({ wins: 4, losses: 3, draws: 2, disconnectWins: 1, disconnectLosses: 2 }),
  ).toEqual({ wins: 5, losses: 5, draws: 2, winRate: 42 });
});

it("has no win rate before the first Match ends", () => {
  expect(
    shownRecord({ wins: 0, losses: 0, draws: 0, disconnectWins: 0, disconnectLosses: 0 }).winRate,
  ).toBeNull();
});

it("counts a Disconnect Win alone as every Match won", () => {
  expect(
    shownRecord({ wins: 0, losses: 0, draws: 0, disconnectWins: 1, disconnectLosses: 0 }).winRate,
  ).toBe(100);
});
