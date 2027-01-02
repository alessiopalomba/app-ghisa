import { Check, Play } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMe } from "../api/AuthGate";
import { sendJson } from "../api/api";
import { SaveStatus } from "../feedback/Save";
import { useApi } from "../hooks/useApi";
import { useFinished } from "../hooks/useFinished";
import { dayKey } from "../model/calendar";
import {
  AGENDA,
  amounts,
  dayName,
  doneWhereMoved,
  hhmm,
  nextWorkout,
  nextWorkoutText,
  sessionName,
  withQueued,
  zoned,
} from "../model/week";
import {
  type Pending,
  queuePut,
  readOutbox,
  saveOutbox,
  useOutbox,
} from "../offline/workoutStore";
import type { Agenda, AgendaItem } from "../types/types";
import { WeekIcon } from "./icons";
import { useUnderWay } from "./ResumeCard";
import { Suggestion } from "./TodayCard";
import { Panel } from "./ui";

function useAgendaState(): {
  items: AgendaItem[] | null;
  loading: boolean;
  outbox: Pending[];
} {
  const agenda = useApi<Agenda>(AGENDA);
  const owner = useMe()?.email ?? null;
  const outbox = useOutbox().filter((p) => p.owner === owner);
  const readable = agenda.status === "ok" && Array.isArray(agenda.data?.items);
  return {
    items: readable ? withQueued(agenda.data.items, outbox) : null,
    loading: agenda.status === "loading",
    outbox,
  };
}

/** The planned sessions as far as the phone knows them, or null while nothing can be read. */
export const useAgenda = (): AgendaItem[] | null => useAgendaState().items;

export const NOT_KEPT =
  "Il telefono non riesce a salvare: libera spazio e riprova.";

const morningId = (date: string) => `morning-${date}`;
const morningPath = (date: string) => `/api/week/morning/days/${date}`;

/** One tap: kept on the phone first, then sent, so it holds without network. */
export function useMorningDone() {
  const owner = useMe()?.email ?? null;
  return {
    done: (date: string) =>
      queuePut(morningId(date), owner, zoned(morningPath(date)), {
        title: `Routine del mattino del ${date}`,
      }),
    undo: async (date: string) => {
      // Only mine: another account on this phone may have the same day waiting.
      const mine = (p: Pending) =>
        p.id === morningId(date) && p.owner === owner;
      if (readOutbox().some(mine))
        saveOutbox(readOutbox().filter((p) => !mine(p)));
      else await sendJson("DELETE", morningPath(date));
    },
  };
}

type Run = (action: () => unknown) => void;

/** The missed strength session: whether it can be made up, or the others move on. The answer can be changed. */
function Recovery({
  item,
  next,
  primary,
  busy,
  run,
}: {
  item: AgendaItem;
  /** The strength sessions to come, told after a «No». */
  next: AgendaItem[];
  primary: boolean;
  busy: boolean;
  run: Run;
}) {
  const day = dayName(item.recoverOn!);
  const name = sessionName(item.session, item.title);
  const answer = (on: string | null) =>
    run(() =>
      sendJson(
        "PUT",
        zoned(`/api/week/days/${item.date}/${item.session.id}/recovery`),
        { on },
      ),
    );
  if (item.recover != null)
    return (
      <div className="state today-ask" role="status">
        <p>
          {item.recover
            ? `Recuperi «${name}» ${day}: il resto della settimana non si sposta.`
            : `Niente recupero: «${name}» ${item.movedTo ? `passa a ${dayName(item.movedTo)}` : "passa avanti"} e le altre scalano.`}
        </p>
        {!item.recover && next.length > 0 && (
          <ul
            className="plain-list today-next"
            aria-label="I prossimi allenamenti"
          >
            {next.map((i) => (
              <li key={`${i.date}-${i.session.id}`}>
                {dayName(i.date)}: {sessionName(i.session, i.title)}
              </li>
            ))}
          </ul>
        )}
        <button
          className="btn btn-ghost"
          type="button"
          disabled={busy}
          onClick={() => answer(item.recover ? null : item.recoverOn)}
        >
          {item.recover
            ? "Cambia: non la recupero"
            : `Cambia: la recupero ${day}`}
        </button>
      </div>
    );
  return (
    <div
      className="state today-ask"
      role="group"
      aria-label={`Recupero di ${name}`}
    >
      <p>
        <strong>Riesci a recuperare {day}?</strong> «{name}», prevista{" "}
        {dayName(item.date)}, è saltata.
      </p>
      <div className="form-actions">
        <button
          className={primary ? "btn" : "btn btn-ghost"}
          type="button"
          disabled={busy}
          onClick={() => answer(item.recoverOn)}
        >
          Sì, la recupero {day}
        </button>
        <button
          className="btn btn-ghost"
          type="button"
          disabled={busy}
          onClick={() => answer(null)}
        >
          No, sposta le altre
        </button>
      </div>
    </div>
  );
}

function startOf(item: AgendaItem): string | null {
  const { kind, routineId, runKind, durationSeconds, distanceMeters } =
    item.session;
  if (kind === "ROUTINE") return item.title ? `/allenati/${routineId}` : null;
  if (kind === "MORNING") return "/mattino";
  if (kind !== "RUN") return null;
  const query = new URLSearchParams();
  if (runKind) query.set("tipo", runKind);
  if (durationSeconds)
    query.set("minuti", String(Math.round(durationSeconds / 60)));
  if (distanceMeters) query.set("km", String(distanceMeters / 1000));
  return `/corsa?${query}`;
}

/** Runs a write and keeps what went wrong, to say it where the tap was. */
function useAction(): { busy: boolean; error: string | null; run: Run } {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run: Run = (action) => {
    setBusy(true);
    setError(null);
    Promise.resolve()
      .then(action)
      .catch((e: unknown) =>
        setError(
          e instanceof Error ? `Non salvato. ${e.message}` : "Non salvato.",
        ),
      )
      .finally(() => setBusy(false));
  };
  return { busy, error, run };
}

function Session({ item, primary }: { item: AgendaItem; primary: boolean }) {
  const { busy, error, run } = useAction();
  const morning = useMorningDone();
  const { session, status } = item;
  const name = sessionName(session, item.title);
  const start = startOf(item);
  const path = `/api/week/days/${item.date}/${session.id}`;
  const details = [
    session.kind === "RUN" &&
      amounts(session.durationSeconds, session.distanceMeters),
    item.recovery && "recupero",
    session.notes,
  ].filter(Boolean);
  return (
    <li className="today-session" data-status={status} aria-label={name}>
      <time>{hhmm(session.time)}</time>
      <div>
        <strong>{name}</strong>
        {details.length > 0 && <p className="mute">{details.join(" · ")}</p>}
        {status === "DONE" && (
          <p className="today-done">
            <Check size={16} aria-hidden="true" />
            Fatta
          </p>
        )}
        {status === "SKIPPED" && <p className="mute">Saltata</p>}
      </div>
      <div className="form-actions">
        {status === "PENDING" && start && (
          <Link
            className={primary ? "btn" : "btn btn-ghost"}
            to={start}
            aria-label={`Inizia: ${name}`}
          >
            <Play size={16} aria-hidden="true" />
            Inizia
          </Link>
        )}
        {status === "PENDING" && session.kind !== "REST" && (
          <details className="today-session-menu">
            <summary
              className="btn btn-ghost"
              aria-label={`⋯ Altre azioni per ${name}`}
            >
              ⋯
            </summary>
            <div className="more-items">
              {session.kind === "MORNING" && (
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() =>
                    run(() => {
                      if (!morning.done(item.date)) throw new Error(NOT_KEPT);
                    })
                  }
                >
                  Segna fatta
                </button>
              )}
              <button
                className="btn btn-ghost"
                type="button"
                disabled={busy}
                aria-label={`La salto: ${name}`}
                onClick={() =>
                  run(() => sendJson("PUT", zoned(`${path}/skip`), {}))
                }
              >
                La salto
              </button>
            </div>
          </details>
        )}
        {status === "SKIPPED" && (
          <button
            className="btn btn-ghost"
            type="button"
            disabled={busy}
            onClick={() => run(() => sendJson("DELETE", path))}
          >
            Annulla il salto
          </button>
        )}
        {status === "DONE" && session.kind === "MORNING" && (
          <button
            className="link link-button"
            type="button"
            disabled={busy}
            onClick={() => run(() => morning.undo(item.date))}
          >
            Non l'ho fatta
          </button>
        )}
      </div>
      <SaveStatus saving={busy} error={error} />
    </li>
  );
}

/** On "Oggi": the question about a missed strength session, then what to do today in order of time. */
export function TodayPlan() {
  const { items, loading, outbox } = useAgendaState();
  // The card of the workout just ended already says what comes next.
  const justFinished = useFinished() != null;
  const { busy, error, run } = useAction();
  // A workout under way has the only full button of the page.
  const underWay = useUnderWay() != null;
  if (loading) return null;
  const all = items ?? [];
  const today = dayKey(new Date());
  const ofDay = all
    .filter((i) => i.date === today)
    .sort((a, b) => a.session.time.localeCompare(b.session.time));
  const asked = all.filter((i) => i.recoverOn != null);
  const moved = all.filter(
    (i) =>
      !i.recovery &&
      i.movedTo != null &&
      i.movedTo >= today &&
      // After a workout «spostata a oggi» would read as still to do.
      !(justFinished && i.movedTo === today) &&
      i.date <= today &&
      !doneWhereMoved(all, i) &&
      // The question or its answer about the same routine already says where it goes.
      !asked.some((a) => a.session.routineId === i.session.routineId),
  );
  // Several misses of the same routine end on the same day: said once.
  const slips = [
    ...new Set(
      moved.map(
        (i) =>
          `«${sessionName(i.session, i.title)}» spostata a ${dayName(i.movedTo!)}.`,
      ),
    ),
  ];
  const next = all
    .filter(
      (i) =>
        i.session.kind === "ROUTINE" &&
        i.status === "PENDING" &&
        i.date >= today,
    )
    .slice(0, 3);
  // One full button: the first question, else the first thing to start.
  const question = underWay ? undefined : asked.find((i) => i.recover == null);
  const first =
    underWay || question
      ? undefined
      : ofDay.find((i) => i.status === "PENDING" && startOf(i) != null);
  // With no strength session to come in the program, a routine is suggested.
  const planned = all.some(
    (i) => i.session.kind === "ROUTINE" && i.date >= today,
  );
  const finished =
    (ofDay.some((i) => i.status === "DONE") &&
      ofDay.every(
        (i) => i.status !== "PENDING" || i.session.kind === "REST",
      )) ||
    // A workout outside the plan of the day: without this line the card would have only its title.
    (justFinished && planned && ofDay.length === 0);
  // A day without training says when the next one is.
  const upcoming =
    justFinished ||
    ofDay.some((i) => i.session.kind === "ROUTINE" || i.session.kind === "RUN")
      ? undefined
      : nextWorkout(all, today, outbox);
  // Not said twice when a «spostata a …» line already gives that day and routine.
  const coming = moved.some(
    (i) =>
      i.movedTo === upcoming?.date &&
      i.session.routineId === upcoming.session.routineId,
  )
    ? undefined
    : upcoming;
  return (
    <>
      {asked.length > 0 && (
        <div className="stack">
          {asked.map((item) => (
            <Recovery
              key={`${item.date}-${item.session.id}`}
              item={item}
              next={next}
              primary={item === question}
              busy={busy}
              run={run}
            />
          ))}
        </div>
      )}
      <Panel
        title="Cosa fai oggi"
        actions={
          items && (
            <Link className="link" to="/piano/settimana">
              Settimana
            </Link>
          )
        }
      >
        <div className="stack">
          {slips.map((text) => (
            <p className="state" role="status" key={text}>
              {text}
            </p>
          ))}
          {finished && (
            <p>
              <strong>Per oggi hai finito.</strong>
            </p>
          )}
          {ofDay.length > 0 ? (
            <ul className="today-sessions">
              {ofDay.map((item) => (
                <Session
                  key={`${item.session.id}-${item.recovery}`}
                  item={item}
                  primary={item === first}
                />
              ))}
            </ul>
          ) : (
            planned &&
            !justFinished && (
              <p className="mute">Oggi non c'è niente in programma.</p>
            )
          )}
          {coming && <p>{nextWorkoutText(coming)}</p>}
          {/* Also when the line above is left out as already said: the way to start stays. */}
          {!underWay &&
            upcoming?.session.kind === "ROUTINE" &&
            upcoming.title && (
              <Link
                className="btn btn-ghost"
                to={`/allenati/${upcoming.session.routineId}`}
              >
                <Play size={16} aria-hidden="true" />
                Inizia ora «{upcoming.title}»
              </Link>
            )}
          {!planned && (
            <Suggestion primary={!underWay && !question && !first} />
          )}
          {items?.length === 0 && (
            <Link className="btn btn-ghost" to="/piano/settimana">
              <WeekIcon size={16} aria-hidden="true" />
              Imposta la settimana
            </Link>
          )}
          <SaveStatus saving={busy} error={error} />
        </div>
      </Panel>
    </>
  );
}
