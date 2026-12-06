import {
  DEFAULT_TURN_TIMER_SECONDS,
  MAX_TURN_TIMER_SECONDS,
  MIN_TURN_TIMER_SECONDS,
} from "@card-duel/engine";
import { formatCopy } from "@card-duel/strings";
import { type FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { useAuth } from "../auth/AuthContext";
import { FactionIcon } from "../cards/FactionIcon";
import { FACTION_NAME } from "../cards/factions";
import { type Deck, deckApi } from "../decks/api";
import { defaultDeck, seatableDecks } from "../decks/default-deck";
import { clock } from "../room/clock";
import { type SearchState, searchSeconds, useQueueSearch } from "../room/queue-search";
import copy from "../strings/en.json";
import en from "../strings/home.en.json";
import { type Record, type ShownRecord, shownRecord } from "./record";

/** Room navigation state: the Home Deck takes the Seat (#108). */
export interface RoomEntry {
  deckId: string;
}

/** Home navigation state: Find another Match after a Matched Room closed with no Match. */
export interface HomeEntry {
  findMatch?: { deckId: string; competitive: boolean };
}

/** A Turn Timer length has at most three digits: the longest is 600 seconds. */
const TURN_TIMER_DIGITS = String(MAX_TURN_TIMER_SECONDS).length;

function stepTurnTimer(value: string, delta: 1 | -1): string {
  if (value === "") return String(MIN_TURN_TIMER_SECONDS);
  const seconds = Math.min(MAX_TURN_TIMER_SECONDS, Number(value) + delta);
  return String(Math.max(MIN_TURN_TIMER_SECONDS, seconds));
}

/**
 * Home (#127): the Deck list on one side; Matchmaking, the Room (Host or Join) and the Record
 * on the other. The two sides stack on narrow screens, Deck list first. The selected Deck is
 * the one that takes the Seat.
 */
export function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { account } = useAuth();
  const [record, setRecord] = useState<ShownRecord | null>(null);
  const [recordError, setRecordError] = useState(false);
  // Recently Active Players come with the Record (#119); on failure the count just stays hidden.
  const [recentlyActive, setRecentlyActive] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    setRecord(null);
    setRecordError(false);
    setRecentlyActive(null);
    if (account)
      fetch("/api/record")
        .then(async (res) => {
          if (!res.ok) throw new Error();
          const body = (await res.json()) as { record: Record; recentlyActive: number };
          if (!alive) return;
          setRecord(shownRecord(body.record));
          setRecentlyActive(body.recentlyActive);
        })
        .catch(() => {
          if (alive) setRecordError(true);
        });
    return () => {
      alive = false;
    };
  }, [account]);

  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [decksError, setDecksError] = useState<string | null>(null);
  const [deckId, setDeckId] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    deckApi.choices().then(
      ({ decks, lastDeckId }) => {
        if (!alive) return;
        setDecks(decks);
        setDeckId((current) => current ?? defaultDeck(decks, lastDeckId)?.id ?? null);
      },
      (e: Error) => alive && setDecksError(e.message),
    );
    return () => {
      alive = false;
    };
  }, []);
  const choices = decks ? seatableDecks(decks) : [];
  const deck = choices.find((d) => d.id === deckId) ?? null;
  const competitiveProblem = deck?.problems.competitive[0]?.message ?? null;
  const deckCompetitive = !!deck && !competitiveProblem;

  const [findCompetitive, setFindCompetitive] = useState(false);
  const [roomCompetitive, setRoomCompetitive] = useState(false);
  // Only a Competitive Deck may enter a Competitive Room or the Competitive Queue.
  useEffect(() => {
    if (deckCompetitive) return;
    setFindCompetitive(false);
    setRoomCompetitive(false);
  }, [deckCompetitive]);
  const [turnTimerOn, setTurnTimerOn] = useState(false);
  const [turnTimer, setTurnTimer] = useState(String(DEFAULT_TURN_TIMER_SECONDS));
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const search = useQueueSearch((matched) => navigate(`/r/${matched}`));
  const searching = search.state.status === "connecting" || search.state.status === "searching";

  // Find another Match: back in the Queue with the same Deck as before.
  const again = (location.state as HomeEntry | null)?.findMatch;
  const startedAgain = useRef(false);
  useEffect(() => {
    if (!again || startedAgain.current || !decks) return;
    startedAgain.current = true;
    navigate(".", { replace: true, state: null });
    const previous = seatableDecks(decks, again.competitive).find((d) => d.id === again.deckId);
    if (!previous) return;
    setDeckId(previous.id);
    setFindCompetitive(again.competitive);
    search.start(again.competitive ? "competitive" : "casual", previous.id);
  }, [again, decks, navigate, search.start]);

  const find = () => {
    if (!deck) return;
    setError(null);
    search.start(findCompetitive && deckCompetitive ? "competitive" : "casual", deck.id);
  };

  const create = async () => {
    if (!deck) return;
    const seconds = Number(turnTimer);
    if (
      turnTimerOn &&
      !(turnTimer !== "" && seconds >= MIN_TURN_TIMER_SECONDS && seconds <= MAX_TURN_TIMER_SECONDS)
    ) {
      setError(
        formatCopy(en.turnTimerRange, { min: MIN_TURN_TIMER_SECONDS, max: MAX_TURN_TIMER_SECONDS }),
      );
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competitive: roomCompetitive && deckCompetitive,
          turnTimer: turnTimerOn ? seconds : null,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? en.createError);
      }
      const body = (await res.json()) as { code: string };
      navigate(`/r/${body.code}`, { state: { deckId: deck.id } satisfies RoomEntry });
    } catch (e) {
      setError((e as Error).message || en.createError);
    } finally {
      setCreating(false);
    }
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (trimmed && deck)
      navigate(`/r/${trimmed}`, { state: { deckId: deck.id } satisfies RoomEntry });
  };

  const noDeck = !deck;
  return (
    <main className="page home">
      <h1 className="visually-hidden">{en.title}</h1>
      <div className="home-layout">
        <section className="panel" aria-labelledby="home-decks-title">
          <div className="panel-head">
            <h2 id="home-decks-title" className="panel-title">
              {en.chooseYourDeck}
            </h2>
            <Link to="/decks" className="panel-link">
              {en.myDecks}
              <span aria-hidden="true"> →</span>
            </Link>
          </div>
          {decksError ? (
            <p role="alert">{decksError}</p>
          ) : decks === null ? (
            <p role="status">{copy.loadingDecks}</p>
          ) : decks.length === 0 ? (
            <p>
              <Link to="/decks">{en.createFirstDeck}</Link>
              {en.createFirstDeckHint}
            </p>
          ) : choices.length === 0 ? (
            <p>
              <Link to="/decks">{en.finishADeck}</Link>
              {en.finishADeckHint}
            </p>
          ) : (
            <DeckList
              decks={choices}
              selected={deck?.id ?? null}
              disabled={searching}
              onSelect={setDeckId}
            />
          )}
          {deck && competitiveProblem ? (
            <p className="home-note" id="competitive-reason">
              {formatCopy(en.notCompetitive, { reason: competitiveProblem })}
            </p>
          ) : null}
        </section>

        <div className="home-side">
          <section className="panel home-find" aria-labelledby="home-find-title">
            <div className="panel-head">
              <h2 id="home-find-title" className="panel-title">
                {en.matchmaking}
              </h2>
              {recentlyActive !== null ? (
                <p className="recently-active" data-testid="recently-active">
                  {recentlyActive === 1
                    ? en.oneRecentlyActivePlayer
                    : formatCopy(en.recentlyActivePlayers, { count: recentlyActive })}
                </p>
              ) : null}
              {deck ? (
                <p className="playing-as">
                  {en.playingAs}
                  <span className="playing-as-deck">{deck.name}</span>
                  {" · "}
                  <span className={`faction-ink f-${deck.faction}`}>
                    {FACTION_NAME[deck.faction]}
                  </span>
                </p>
              ) : null}
            </div>
            {searching ? (
              <div className="home-searching">
                <Searching state={search.state} />
                <button type="button" onClick={search.cancel}>
                  {en.cancel}
                </button>
              </div>
            ) : (
              <button type="button" className="primary find-match" onClick={find} disabled={noDeck}>
                {en.findAMatch}
              </button>
            )}
            <Switch
              label={en.competitiveQueue}
              checked={findCompetitive && deckCompetitive}
              disabled={!deckCompetitive || searching}
              describedBy={competitiveProblem ? "competitive-reason" : undefined}
              onChange={setFindCompetitive}
            />
            {search.state.status === "failed" ? <p role="alert">{search.state.message}</p> : null}
          </section>

          <section className="panel home-room" aria-labelledby="home-room-title">
            <h2 id="home-room-title" className="panel-title">
              {en.room}
            </h2>
            <div className="room-columns">
              <fieldset className="room-host">
                <legend className="home-label">{en.host}</legend>
                <Switch
                  label={en.competitiveRoom}
                  visibleLabel={en.competitive}
                  checked={roomCompetitive && deckCompetitive}
                  disabled={!deckCompetitive}
                  describedBy={competitiveProblem ? "competitive-reason" : undefined}
                  onChange={setRoomCompetitive}
                />
                <div className="turn-timer-row">
                  <Switch label={en.turnTimer} checked={turnTimerOn} onChange={setTurnTimerOn} />
                  <span className="turn-timer-length">
                    <input
                      className="turn-timer-input"
                      type="text"
                      role="spinbutton"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={TURN_TIMER_DIGITS}
                      value={turnTimer}
                      disabled={!turnTimerOn}
                      // Whole seconds only: no sign, decimals or exponent can be typed.
                      onChange={(e) =>
                        setTurnTimer(e.target.value.replace(/\D/g, "").slice(0, TURN_TIMER_DIGITS))
                      }
                      onKeyDown={(e) => {
                        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                        e.preventDefault();
                        const delta = e.key === "ArrowUp" ? 1 : -1;
                        setTurnTimer((value) => stepTurnTimer(value, delta));
                      }}
                      aria-valuemin={MIN_TURN_TIMER_SECONDS}
                      aria-valuemax={MAX_TURN_TIMER_SECONDS}
                      aria-valuenow={turnTimer === "" ? undefined : Number(turnTimer)}
                      aria-label={en.turnTimerSeconds}
                      aria-describedby="turn-timer-range"
                    />
                    <span aria-hidden="true">{en.seconds}</span>
                    <span id="turn-timer-range" className="visually-hidden">
                      {formatCopy(en.turnTimerRange, {
                        min: MIN_TURN_TIMER_SECONDS,
                        max: MAX_TURN_TIMER_SECONDS,
                      })}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  className="outline"
                  onClick={create}
                  disabled={creating || noDeck}
                >
                  {en.create}
                </button>
              </fieldset>
              <form className="room-join" onSubmit={join}>
                <fieldset>
                  <legend className="home-label">{en.join}</legend>
                  <label htmlFor="room-code" className="visually-hidden">
                    {en.roomCode}
                  </label>
                  <input
                    id="room-code"
                    className="room-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder={en.codePlaceholder}
                    maxLength={6}
                    autoComplete="off"
                  />
                  <button type="submit" className="outline" disabled={noDeck || !code.trim()}>
                    {en.joinRoom}
                  </button>
                </fieldset>
              </form>
            </div>
            {error ? <p role="alert">{error}</p> : null}
          </section>

          {account ? (
            <section className="panel" aria-labelledby="home-record-title">
              <div className="panel-head">
                <h2 id="home-record-title" className="panel-title">
                  {en.record}
                </h2>
                {record?.winRate != null ? (
                  <p className="win-rate" data-testid="win-rate">
                    {en.winRate}
                    <span className="win-rate-value">
                      {formatCopy(en.percent, { percent: record.winRate })}
                    </span>
                  </p>
                ) : null}
              </div>
              {record ? (
                <RecordTiles record={record} />
              ) : (
                <p role={recordError ? "alert" : "status"}>
                  {recordError ? en.recordError : en.loadingRecord}
                </p>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}

/** Decks the home list shows before it scrolls. */
const DECKS_SHOWN = 7;

/**
 * The Valid Decks as one radio group, each in its Faction's colour. A radio is named by its
 * Deck's name and described by its Faction, card count and whether it is a Competitive Deck.
 */
function DeckList(props: {
  decks: readonly Deck[];
  selected: string | null;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const scrolls = props.decks.length > DECKS_SHOWN;
  // Past DECKS_SHOWN Decks the list scrolls, its height fitting exactly that many rows.
  useLayoutEffect(() => {
    const list = ref.current;
    if (!list || !scrolls) return;
    const fitRows = () => {
      const last = list.children[DECKS_SHOWN - 1];
      if (!(last instanceof HTMLElement)) return;
      const pad = Number.parseFloat(getComputedStyle(list).paddingBlockEnd) || 0;
      list.style.maxHeight = `${last.offsetTop + last.offsetHeight + pad}px`;
    };
    fitRows();
    const observer = new ResizeObserver(fitRows);
    observer.observe(list);
    return () => {
      observer.disconnect();
      list.style.maxHeight = "";
    };
  }, [scrolls]);
  return (
    <div
      ref={ref}
      className={scrolls ? "deck-options scrolls" : "deck-options"}
      role="radiogroup"
      aria-labelledby="home-decks-title"
    >
      {props.decks.map((d) => {
        const id = `home-deck-${d.id}`;
        const competitive = d.problems.competitive.length === 0;
        const faction = FACTION_NAME[d.faction];
        return (
          <label key={d.id} className={`deck-option f-${d.faction}`}>
            <input
              type="radio"
              name="home-deck"
              value={d.id}
              checked={d.id === props.selected}
              disabled={props.disabled}
              onChange={() => props.onSelect(d.id)}
              aria-labelledby={`${id}-name`}
              aria-describedby={competitive ? `${id}-about ${id}-badge` : `${id}-about`}
            />
            <span className="deck-tile" aria-hidden="true">
              <span className="deck-tile-face">
                <FactionIcon faction={d.faction} />
              </span>
            </span>
            <span className="deck-option-text">
              <span className="deck-option-name" id={`${id}-name`}>
                {d.name}
              </span>
              <span className="deck-option-about" id={`${id}-about`}>
                <span className={`faction-ink f-${d.faction}`}>{faction}</span>
                {" · "}
                {formatCopy(en.cardCount, { count: d.cards.length })}
              </span>
            </span>
            {competitive ? (
              <span className="deck-badge" id={`${id}-badge`}>
                {en.competitive}
              </span>
            ) : null}
          </label>
        );
      })}
    </div>
  );
}

/** A checkbox shown as a switch. `visibleLabel` replaces `label` on screen only. */
function Switch(props: {
  label: string;
  visibleLabel?: string;
  checked: boolean;
  disabled?: boolean;
  describedBy?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="toggle-switch">
      <input
        type="checkbox"
        role="switch"
        aria-label={props.visibleLabel ? props.label : undefined}
        aria-checked={props.checked}
        checked={props.checked}
        disabled={props.disabled}
        aria-describedby={props.describedBy}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      {props.visibleLabel ?? props.label}
    </label>
  );
}

/** Wins, Losses and Draws, Disconnect Wins and Losses included (#127). */
function RecordTiles({ record }: { record: ShownRecord }) {
  return (
    <dl className="home-record" data-testid="record">
      {(["wins", "losses", "draws"] as const).map((key) => (
        <div key={key}>
          <dt>{en[key]}</dt>
          <dd data-testid={`record-${key}`}>{record[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "Searching… 0:42", counted from when the server put the player in the Queue. */
function Searching({ state }: { state: SearchState }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const seconds = state.status === "searching" ? searchSeconds(state, now) : 0;
  return (
    <p className="searching">
      <span role="status">{en.searching}</span>{" "}
      <span className="search-time" data-testid="search-time">
        {clock(seconds)}
      </span>
    </p>
  );
}
