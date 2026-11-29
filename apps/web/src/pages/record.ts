/** A Record as the API sends it: Disconnect Wins and Losses stay apart from the others. */
export interface Record {
  wins: number;
  losses: number;
  draws: number;
  disconnectWins: number;
  disconnectLosses: number;
}

/** A Record as Home shows it. */
export interface ShownRecord {
  wins: number;
  losses: number;
  draws: number;
  /** Percent of Matches won, rounded; null before the first Match ends. */
  winRate: number | null;
}

/**
 * Home counts Disconnect Wins as wins and Disconnect Losses as losses (#127). Only the display
 * adds them up; the Record keeps them apart.
 */
export function shownRecord(record: Record): ShownRecord {
  const wins = record.wins + record.disconnectWins;
  const losses = record.losses + record.disconnectLosses;
  const matches = wins + losses + record.draws;
  return {
    wins,
    losses,
    draws: record.draws,
    winRate: matches === 0 ? null : Math.round((wins * 100) / matches),
  };
}
