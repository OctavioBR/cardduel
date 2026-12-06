import { checkCompetitiveDeck, checkValidDeck } from "@card-duel/catalog";
import type { CardDefinition, FactionId, UnitAbility } from "@card-duel/engine";
import { formatCopy } from "@card-duel/strings";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useMediaQuery } from "../app/useMediaQuery";
import { CardArt, CardImage } from "../cards/Art";
import { Card } from "../cards/Card";
import { CardDetailProvider, useCardDetailTrigger } from "../cards/CardDetail";
import { FACTION_NAME } from "../cards/factions";
import { AbilityIcon, abilityLabel, RowIcon, SpecialIcon } from "../cards/icons";
import { cardDef, cardName, cardText, catalog } from "../cards/strings";
import { type Deck, deckApi } from "../decks/api";
import {
  countCopies,
  type DeckGroupKey,
  deckCounters,
  deckGroups,
  NO_FILTERS,
  type OriginFilter,
  type PoolFilters,
  poolCards,
  type RowFilter,
} from "../decks/pool";
import { type DropZone, useTileDrag } from "../decks/useTileDrag";
import copy from "../strings/en.json";

const ABILITIES: UnitAbility[] = [
  "agile",
  "horn",
  "medic",
  "moraleBoost",
  "muster",
  "tightBond",
  "scorch",
  "spy",
  "summon",
  "berserker",
  "frenzy",
];

/** Below this width the pool and the Deck are two tabs, with a summary bar at the foot. */
const NARROW = "(max-width: 48rem)";

type Tab = "cards" | "deck";
const TABS: Tab[] = ["cards", "deck"];

/** What the Deck builder edits; nothing reaches the server until Save. */
interface Draft {
  name: string;
  leader: string | null;
  cards: string[];
}

/** An earlier Draft that Undo returns to, and the field whose edit replaced it. */
interface Step {
  draft: Draft;
  field: keyof Draft;
}

function sameDraft(a: Draft, b: Draft): boolean {
  return (
    a.name === b.name &&
    a.leader === b.leader &&
    a.cards.length === b.cards.length &&
    a.cards.every((c, i) => c === b.cards[i])
  );
}

export function DeckEditorPage() {
  const { id = "" } = useParams();
  const [deck, setDeck] = useState<Deck | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    deckApi.get(id).then(setDeck, (e: Error) => setError(e.message));
  }, [id]);
  if (error) return <main className="page">{error}</main>;
  if (!deck || !catalog) return <main className="page">{copy.loading}</main>;
  return (
    <CardDetailProvider>
      <Editor initial={deck} />
    </CardDetailProvider>
  );
}

function Editor({ initial }: { initial: Deck }) {
  const [draft, setDraft] = useState<Draft>({
    name: initial.name,
    leader: initial.leader,
    cards: initial.cards,
  });
  const [saved, setSaved] = useState<Draft>(draft);
  const [history, setHistory] = useState<Step[]>([]);
  const [saving, setSaving] = useState<"idle" | "saving" | "error">("idle");
  const [filters, setFilters] = useState<PoolFilters>(NO_FILTERS);
  const narrow = useMediaQuery(NARROW);
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "deck" ? "deck" : "cards";
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ cards: null, deck: null });
  const { name, leader, cards } = draft;
  const dirty = !sameDraft(draft, saved);

  // Leaving the page (reload, close, typed URL) with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /** Applies one edit, remembering the Draft before it for Undo. Typing a name is one step. */
  const edit = <K extends keyof Draft>(field: K, value: Draft[K]) => {
    if (saving === "error") setSaving("idle");
    setHistory((h) =>
      field === "name" && h.at(-1)?.field === "name" ? h : [...h, { draft, field }],
    );
    setDraft({ ...draft, [field]: value });
  };
  const undo = () => {
    const step = history.at(-1);
    if (!step) return;
    setHistory(history.slice(0, -1));
    setDraft(step.draft);
  };
  const save = () => {
    const sent = draft;
    setSaving("saving");
    deckApi.save(initial.id, sent).then(
      () => {
        setSaved(sent);
        setSaving("idle");
      },
      () => setSaving("error"),
    );
  };

  /** The tab is in the URL (`?tab=deck`), so a reload or a shared link keeps it. */
  const showTab = (next: Tab, focus = false) => {
    setParams(
      (p) => {
        p.set("tab", next);
        return p;
      },
      { replace: true },
    );
    if (focus) tabRefs.current[next]?.focus();
  };
  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.indexOf(tab);
    const next =
      e.key === "ArrowRight"
        ? TABS[(i + 1) % TABS.length]
        : e.key === "ArrowLeft"
          ? TABS[(i + TABS.length - 1) % TABS.length]
          : e.key === "Home"
            ? TABS[0]
            : e.key === "End"
              ? TABS[TABS.length - 1]
              : undefined;
    if (!next) return;
    e.preventDefault();
    showTab(next, true);
  };

  const all = catalog?.cards ?? [];
  const leaders = all.filter((c) => c.kind === "leader" && c.faction === initial.faction);
  const copies = countCopies(cards);
  const pool = poolCards(all, initial.faction, filters, copies);
  const deckInput = { faction: initial.faction, leader, cards };
  const problems = catalog
    ? {
        valid: checkValidDeck(deckInput, catalog),
        competitive: checkCompetitiveDeck(deckInput, catalog),
      }
    : null;
  const counters = deckCounters(cards, cardDef);
  const limits = catalog?.limits;

  const add = (def: CardDefinition) => {
    if ((copies.get(def.id) ?? 0) >= def.maxCopies) return;
    edit("cards", [...cards, def.id]);
  };
  const remove = (cardId: string) => {
    const i = cards.lastIndexOf(cardId);
    if (i < 0) return;
    edit("cards", [...cards.slice(0, i), ...cards.slice(i + 1)]);
  };
  const drag = useTileDrag((cardId, _from: DropZone, to: DropZone) => {
    const def = cardDef(cardId);
    if (!def) return;
    if (to === "deck") add(def);
    else remove(cardId);
  });

  // On narrow screens each side is a tab panel and only the chosen one shows.
  const panel = (which: Tab, label: string) =>
    narrow
      ? {
          role: "tabpanel",
          id: `editor-panel-${which}`,
          "aria-labelledby": `editor-tab-${which}`,
          hidden: tab !== which,
        }
      : { "aria-label": label };

  return (
    <main className={`page wide deck-editor${narrow ? " narrow-editor" : ""}`}>
      <div className="editor-head">
        <Link to="/decks">{copy.myDecks2}</Link>
        <label className="deck-name">
          <span className="visually-hidden">{copy.deckName}</span>
          <input
            value={name}
            maxLength={40}
            onChange={(e) => edit("name", e.target.value)}
            aria-label={copy.deckName}
          />
        </label>
        <span className={`faction-badge f-${initial.faction}`}>
          {FACTION_NAME[initial.faction]}
        </span>
      </div>

      {narrow ? (
        <div
          className="editor-tabs"
          role="tablist"
          aria-label={copy.deckBuilderSections}
          onKeyDown={onTabKey}
        >
          {TABS.map((t) => (
            <button
              key={t}
              ref={(el) => {
                tabRefs.current[t] = el;
              }}
              type="button"
              role="tab"
              id={`editor-tab-${t}`}
              aria-controls={`editor-panel-${t}`}
              aria-selected={tab === t}
              tabIndex={tab === t ? 0 : -1}
              onClick={() => showTab(t)}
            >
              {t === "cards" ? copy.cardsTab : formatCopy(copy.myDeckTab, { p0: cards.length })}
            </button>
          ))}
        </div>
      ) : null}

      <div className="editor-columns">
        <section className="pool" data-drop-zone="pool" {...panel("cards", copy.cardPool)}>
          <PoolFilterBar faction={initial.faction} filters={filters} onChange={setFilters} />
          <p className="hint">{copy.poolHint}</p>
          <div className="tile-grid">
            {pool.map((def) => {
              const used = copies.get(def.id) ?? 0;
              const left = def.maxCopies - used;
              const artIndex = Math.min(used, def.maxCopies - 1);
              return (
                <button
                  key={def.id}
                  type="button"
                  className={`tile${left <= 0 ? " spent" : ""}`}
                  disabled={left <= 0}
                  aria-label={formatCopy(copy.addLeft, { p0: cardName(def.id), p1: left })}
                  data-testid="pool-tile"
                  data-card={def.id}
                  onPointerDown={left > 0 ? drag.start(def.id, "pool", artIndex) : undefined}
                  onClick={() => !drag.ignoreClick() && add(def)}
                >
                  <Card cardId={def.id} size="tile" artIndex={artIndex} count={left} />
                </button>
              );
            })}
          </div>
          {pool.length === 0 ? <p className="muted">{copy.noCardsMatch}</p> : null}
        </section>

        <div className="deck-side" data-drop-zone="deck">
          <div className="editor-bar">
            <dl className="counters" data-testid="counters">
              <div className="total">
                <dt>{copy.total}</dt>
                <dd data-testid="count-total">{counters.total}</dd>
              </div>
              <div className={limits && counters.units < limits.valid.minUnits ? "short" : ""}>
                <dt>{copy.units}</dt>
                <dd data-testid="count-units">
                  {counters.units}
                  {copy.label4}
                  {limits?.valid.minUnits}
                </dd>
              </div>
              <div
                className={limits && counters.specials > limits.valid.maxSpecials ? "short" : ""}
              >
                <dt>{copy.specials}</dt>
                <dd data-testid="count-specials">
                  {counters.specials}
                  {copy.label4}
                  {limits?.valid.maxSpecials}
                </dd>
              </div>
              <div
                className={
                  limits && counters.strength > limits.competitive.maxUnitStrength ? "over" : ""
                }
              >
                <dt>{copy.strengthLabel}</dt>
                <dd data-testid="count-strength">{counters.strength}</dd>
              </div>
            </dl>
            <div className="editor-actions">
              <span
                className={`save-state${saving === "idle" && dirty ? " unsaved" : ""}${saving === "error" ? " failed" : ""}`}
                role="status"
                data-testid="save-state"
              >
                {saving === "saving"
                  ? copy.saving
                  : saving === "error"
                    ? copy.notSavedCheckYourConnection
                    : dirty
                      ? copy.unsavedChanges
                      : copy.saved}
              </span>
              <button
                type="button"
                onClick={undo}
                disabled={history.length === 0 || saving === "saving"}
              >
                {copy.undo}
              </button>
              <button
                type="button"
                className="primary"
                onClick={save}
                disabled={!dirty || saving === "saving"}
              >
                {copy.save}
              </button>
            </div>
          </div>

          <section
            className="deck-panel"
            data-testid="deck-panel"
            {...panel("deck", copy.yourDeck2)}
          >
            <div className="deck-status" data-testid="deck-status">
              {problems?.valid.length === 0 ? (
                <p className="ok">
                  {problems.competitive.length === 0 ? copy.competitiveDeck : copy.validDeck}
                </p>
              ) : null}
              {problems?.valid.map((p) => (
                <p key={`${p.code}-${p.cardId ?? ""}`} className="problem" data-testid="deck-error">
                  {p.message}
                </p>
              ))}
              {problems?.competitive.map((p) => (
                <p
                  key={`${p.code}-${p.cardId ?? ""}`}
                  className="warning"
                  data-testid="deck-warning"
                >
                  {copy.competitive}
                  {p.message}
                </p>
              ))}
            </div>

            <LeaderPanel
              faction={initial.faction}
              leaders={leaders}
              leader={leader}
              onChoose={(id) => edit("leader", id)}
            />

            {deckGroups(cards, cardDef).map((group) => (
              <div key={group.key} className="deck-group">
                <h3>
                  <span aria-hidden="true">
                    <GroupIcon group={group.key} />
                  </span>
                  {group.label}
                  <span className="deck-group-size">
                    {formatCopy(copy.deckGroupSize, { p0: group.size })}
                  </span>
                </h3>
                <ul className="deck-rows">
                  {group.entries.map(({ def, count }) => (
                    <DeckRow
                      key={def.id}
                      def={def}
                      count={count}
                      onAdd={() => !drag.ignoreClick() && add(def)}
                      onRemove={() => !drag.ignoreClick() && remove(def.id)}
                      onPointerDown={drag.start(def.id, "deck", count - 1)}
                    />
                  ))}
                </ul>
              </div>
            ))}
            {cards.length === 0 ? (
              <p className="muted">
                {narrow ? copy.emptyDeckUseCardsTab : copy.clickOrDragCardsFromThe}
              </p>
            ) : null}
          </section>
        </div>
      </div>
      {drag.ghost ? (
        <div
          className="tile-ghost"
          style={{ left: drag.ghost.x, top: drag.ghost.y }}
          aria-hidden="true"
          data-testid="tile-ghost"
        >
          <Card cardId={drag.ghost.cardId} artIndex={drag.ghost.artIndex} size="tile" />
        </div>
      ) : null}
    </main>
  );
}

function GroupIcon({ group, size = 14 }: { group: DeckGroupKey; size?: number }) {
  return group === "special" ? <SpecialIcon size={size} /> : <RowIcon row={group} size={size} />;
}

/** One choice in a row of quick filters: pressed when it is the current value. */
function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}

const ROW_CHOICES: { value: RowFilter; label: string }[] = [
  { value: "all", label: copy.allRows },
  { value: "close", label: copy.close },
  { value: "ranged", label: copy.ranged },
  { value: "siege", label: copy.siege },
  { value: "special", label: copy.special },
];

/**
 * Search, quick filters for Rows and Special Cards, Faction or Neutral, Hide used up, and an
 * ability dropdown. The chips wrap onto more lines instead of scrolling sideways.
 */
function PoolFilterBar({
  faction,
  filters,
  onChange,
}: {
  faction: FactionId;
  filters: PoolFilters;
  onChange: (f: PoolFilters) => void;
}) {
  const set = <K extends keyof PoolFilters>(key: K, value: PoolFilters[K]) =>
    onChange({ ...filters, [key]: value });
  const origins: { value: OriginFilter; label: string }[] = [
    { value: "all", label: copy.allCards },
    { value: "faction", label: FACTION_NAME[faction] },
    { value: "neutral", label: copy.neutral },
  ];
  return (
    <div className="filters">
      <div className="filter-line">
        <input
          type="search"
          className="pool-search"
          value={filters.search}
          placeholder={copy.searchCardsPlaceholder}
          aria-label={copy.searchCards}
          onChange={(e) => set("search", e.target.value)}
        />
        <label className="ability-filter">
          <span className="visually-hidden">{copy.ability}</span>
          <select
            value={filters.ability}
            onChange={(e) => set("ability", e.target.value as PoolFilters["ability"])}
          >
            <option value="all">{copy.anyAbility}</option>
            <option value="hero">{copy.hero}</option>
            {ABILITIES.map((a) => (
              <option key={a} value={a}>
                {abilityLabel(a)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="chip-group rows">
        <legend className="visually-hidden">{copy.row2}</legend>
        {ROW_CHOICES.map((c) => (
          <Chip key={c.value} pressed={filters.row === c.value} onClick={() => set("row", c.value)}>
            {c.value !== "all" ? (
              <span aria-hidden="true">
                <GroupIcon group={c.value} size={12} />
              </span>
            ) : null}
            {c.label}
          </Chip>
        ))}
      </fieldset>
      <div className="filter-line">
        <fieldset className="chip-group">
          <legend className="visually-hidden">{copy.factionOrNeutral}</legend>
          {origins.map((c) => (
            <Chip
              key={c.value}
              pressed={filters.origin === c.value}
              onClick={() => set("origin", c.value)}
            >
              {c.label}
            </Chip>
          ))}
        </fieldset>
        <Chip pressed={filters.hideUsedUp} onClick={() => set("hideUsedUp", !filters.hideUsedUp)}>
          {copy.hideUsedUp}
        </Chip>
      </div>
    </div>
  );
}

/**
 * The chosen Leader with its ability text and a Change button that opens the choice of
 * Leaders. With no Leader yet, the choice shows on its own.
 */
function LeaderPanel({
  faction,
  leaders,
  leader,
  onChoose,
}: {
  faction: FactionId;
  leaders: CardDefinition[];
  leader: string | null;
  onChoose: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const chosen = leader ? cardDef(leader) : undefined;
  return (
    <div className="leader-panel">
      {leader ? (
        <div className={`leader-card cd-f-${faction}`} data-card-id={leader}>
          <span className="leader-thumb">
            <CardArt cardId={leader} image={chosen?.image} />
          </span>
          <span className="leader-info">
            <span className="leader-label">{copy.leader3}</span>
            <span className="leader-name" data-testid="leader-name">
              {cardName(leader)}
            </span>
            <span className="leader-text">{cardText(leader)}</span>
          </span>
          <button
            type="button"
            className="leader-change"
            aria-label={copy.changeLeader}
            aria-expanded={open}
            aria-controls="leader-picker"
            onClick={() => setOpen(!open)}
          >
            {copy.change}
          </button>
        </div>
      ) : null}
      {open || !leader ? (
        <fieldset className="leader-picker" id="leader-picker">
          <legend>{copy.leader3}</legend>
          {leaders.map((l) => (
            <label key={l.id} className={leader === l.id ? "chosen" : ""}>
              <input
                type="radio"
                name="leader"
                checked={leader === l.id}
                onChange={() => {
                  // Stays open, so arrow keys can move on through the Leaders.
                  setOpen(true);
                  onChoose(l.id);
                }}
                aria-describedby={`leader-text-${l.id}`}
              />
              {l.image && <CardImage className="leader-portrait" image={l.image} />}
              <span className="leader-option">
                <span className="leader-option-name">{cardName(l.id)}</span>
                <span className="leader-option-text" id={`leader-text-${l.id}`}>
                  {cardText(l.id)}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}

const MINUS_PATH = "M3.5 8h9";
const PLUS_PATH = "M3.5 8h9M8 3.5v9";
function StepIcon({ path }: { path: string }) {
  return (
    <svg className="cd-icon" width={14} height={14} viewBox="0 0 16 16" aria-hidden="true">
      <path d={path} stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

/**
 * A card in the Deck: its art cropped square with Strength over the corner, name, ability
 * text, and buttons to remove a copy or add another.
 */
function DeckRow({
  def,
  count,
  onAdd,
  onRemove,
  onPointerDown,
}: {
  def: CardDefinition;
  count: number;
  onAdd: () => void;
  onRemove: () => void;
  onPointerDown: (e: PointerEvent) => void;
}) {
  const detail = useCardDetailTrigger({ cardId: def.id });
  const name = cardName(def.id);
  const text = cardText(def.id);
  const unit = def.kind === "unit" ? def : null;
  const effect = def.kind === "special" ? def.effect.type : null;
  const traits = unit ? unit.abilities.filter((a) => a !== "agile") : [];
  return (
    <li
      className={`deck-row cd-f-${def.faction}${unit?.hero ? " hero" : ""}`}
      data-testid="deck-row"
      data-card={def.id}
      data-card-id={def.id}
      onPointerDown={(e) => {
        // The buttons are for clicks; the rest of the row drags the card back to the pool.
        if (!(e.target as Element).closest("button")) onPointerDown(e);
      }}
    >
      <span className="deck-thumb" {...detail}>
        <CardArt cardId={def.id} image={def.image} />
        {unit ? (
          <span
            className="deck-thumb-strength"
            role="img"
            aria-label={formatCopy(copy.strength, { p0: unit.strength })}
          >
            {unit.strength}
          </span>
        ) : effect ? (
          <span className="deck-thumb-strength special" aria-hidden="true">
            <AbilityIcon name={effect} size={12} />
          </span>
        ) : null}
        {unit && (unit.hero || traits.length > 0) ? (
          <span className="deck-thumb-icons" aria-hidden="true">
            {unit.hero ? (
              <span className="deck-thumb-hero">
                <AbilityIcon name="hero" size={11} />
              </span>
            ) : null}
            {traits.map((a) => (
              <AbilityIcon key={a} name={a} size={11} unit />
            ))}
          </span>
        ) : null}
      </span>
      <span className="deck-row-info">
        <span className="deck-row-name">{name}</span>
        {text ? <span className="deck-row-text">{text}</span> : null}
      </span>
      <span className="deck-row-copies">
        <button
          type="button"
          className="step"
          aria-label={formatCopy(copy.removeInDeck, { p0: name, p1: count })}
          onClick={onRemove}
        >
          <StepIcon path={MINUS_PATH} />
        </button>
        <span className="deck-row-count" aria-hidden="true">
          {copy.label}
          {count}
        </span>
        <button
          type="button"
          className="step"
          aria-label={formatCopy(copy.addAnother, { p0: name })}
          disabled={count >= def.maxCopies}
          onClick={onAdd}
        >
          <StepIcon path={PLUS_PATH} />
        </button>
      </span>
    </li>
  );
}
