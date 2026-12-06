import type { FactionId } from "@card-duel/engine";

/**
 * Each Faction's emblem, drawn in `currentColor` on a 24×24 grid:
 * Swarm a honeycomb, Court a masquerade mask, Kingdom a tower, Vikings a double axe, Elves a leaf, Dwarves an anvil and Corsairs an anchor.
 */
const PATHS: Record<FactionId, string> = {
  dwarves: "M2 6h8V4h12v5l-5 2-3 3v2l4 2v2H5v-2l4-2v-3L5 11 2 8Z",
  corsairs:
    "M12 1a3.5 3.5 0 0 1 1.5 6.66V9H17v2.5h-3.5v7c2-.45 3.55-1.55 4.8-3.3L16 14.5l5.5-3 .5 6-1.7-1C18.6 19.8 16 21.4 12 23c-4-1.6-6.6-3.2-8.3-6.5l-1.7 1 .5-6 5.5 3-2.3.7c1.25 1.75 2.8 2.85 4.8 3.3v-7H7V9h3.5V7.66A3.5 3.5 0 0 1 12 1Zm0 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3Z",
  swarm:
    "M7 2.2 12 5.1 17 2.2 22 5.1v5.8l-5 2.9v5.8l-5 2.9-5-2.9v-5.8l-5-2.9V5.1Z" +
    "M7 4.8 9.8 6.4v3.2L7 11.2 4.2 9.6V6.4Z" +
    "M17 4.8 19.8 6.4v3.2L17 11.2l-2.8-1.6V6.4Z" +
    "M12 13.5 14.8 15.1v3.2L12 19.9l-2.8-1.6v-3.2Z",
  court:
    "M1.5 4.5C4.8 7.1 8.7 4.9 12 7.1c3.3-2.2 7.2 0 10.5-2.6-.4 3.2-.1 7.2-2.2 10.5-1.8 2.8-5.5 4.8-8.3 1.2-2.8 3.6-6.5 1.6-8.3-1.2C1.6 11.7 1.9 7.7 1.5 4.5Z" +
    "M4.4 9.8c2.7-.8 4.9.3 5.8 2.4-2.5 1.5-4.8.2-5.8-2.4Z" +
    "M19.6 9.8c-2.7-.8-4.9.3-5.8 2.4 2.5 1.5 4.8.2 5.8-2.4Z" +
    "M12 8.4 13.3 10 12 11.6 10.7 10Z",
  kingdom: "M5 21V10L4 9V4H7V6H9.5V4H14.5V6H17V4H20V9L19 10V21Z" + "M10 21V16a2 2 0 0 1 4 0V21Z",
  vikings:
    "M10.5 2.5h3v3C16 5.3 18.5 4.2 20 2.8c2.6 3.6 2.9 8.4 1 12.2-2-2.1-4.5-3.6-7.5-4v9.5l-1.5 1-1.5-1V11C7.5 11.4 5 12.9 3 15 1.1 11.2 1.4 6.4 4 2.8 5.5 4.2 8 5.3 10.5 5.5Z" +
    "M4.4 5.3c-1.1 2.1-1.4 4.6-.8 6.9l1.1-.8c-.3-1.8 0-3.6.8-5.3Z" +
    "M19.6 5.3c1.1 2.1 1.4 4.6.8 6.9l-1.1-.8c.3-1.8 0-3.6-.8-5.3Z",
  elves:
    "M2.5 20.5 5.6 17.5C4 12.3 6.8 7.8 11.5 5.6 14.5 4.2 18.1 4.4 21.5 2.5 20.4 6.6 21.4 10.5 19.4 14.1 16.9 18.6 11.7 20.6 7 18.8l-3 3.1Z" +
    "M8 16.4c.7-2.4.7-4.3.3-6.1l1-.8c.5 1.4.7 2.9.5 4.5 2.2-2.5 4.7-4.8 8.1-7.1l.6.9c-1.9 1.6-3.6 3.2-5.1 4.9 1.4-.3 2.8-.3 4.1-.1l-.6 1.2c-1.6-.1-3.2.2-4.9.7l-2.4 2.7Z",
};

export function FactionIcon({ faction, className }: { faction: FactionId; className?: string }) {
  return (
    <svg
      className={className ? `faction-icon ${className}` : "faction-icon"}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[faction]} fillRule="evenodd" />
    </svg>
  );
}
