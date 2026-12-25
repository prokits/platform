"use client";

import { ArrowLeft, Hand, Repeat, RotateCw } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Hints } from "@/components/codelab/hints";
import type { PredictionLock } from "@/components/robot/prediction";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { CorridorName, Way } from "@/lib/learn/corridors";
import { type Job, gather, networkOf, networkReady } from "@/lib/learn/jobs";
import { type Notebook, type Take, type Version, exampleCount, learnedFrom, nextId, projectVersions, takesOf, withDraft, withResult, withVersion } from "@/lib/learn/notebook";
import type { TeachProject } from "@/lib/learn/project";
import { passMark, whatChanged } from "@/lib/learn/report";
import { gotRound, practiceOf, testKey } from "@/lib/learn/tests";
import { Message, count, plural } from "./bits";
import { DriveView } from "./drive-view";
import { type NotebookStore, useWorker } from "./store";
import { TakeoverView } from "./takeover-view";
import { type Tested, ScoreBar, TestView } from "./test-view";
import { TrainView } from "./train-view";

export type ImproveViewProps = {
  scene: CorridorName;
  book: Notebook;
  store: NotebookStore;
  project: TeachProject;
  sample: boolean;
  lock: PredictionLock;
  onScreen: boolean;
  caption?: ReactNode;
};

type Adding = "other-way" | "takeovers" | "more-laps";
const LAPS: Record<Exclude<Adding, "takeovers">, { way: Way; laps: number; seed: number }> = {
  "other-way": { way: "clockwise", laps: 1, seed: 51 },
  "more-laps": { way: "anticlockwise", laps: 3, seed: 101 },
};

/** The workshop of a project: add to what the network learned from, train, test on the same starts, and go back when a change made it worse. */
export function ImproveView({ scene, book, store, project, sample, lock, onScreen, caption }: ImproveViewProps) {
  const [adding, setAdding] = useState<Adding | null>(null);
  const [choosing, setChoosing] = useState(false);
  const worker = useWorker(onScreen);
  const key = testKey(project.test);
  const { practice } = project;

  const first = networkOf(book, "laps");
  if (!first) {
    const own = book.takes.laps !== undefined;
    return (
      <Panel>
        <Message>{own ? "Your first network has not been trained yet. Train it in the step above, or do it here." : "There is no first network here yet. Teach one in the step above, or start from the sample driver's."}</Message>
        <div>
          <Button variant="primary" disabled={worker.busy} onClick={() => worker.start(networkReady(book, scene, "laps"), (made) => store.change((b) => withVersion(b, made)))} data-teach-first>
            {own ? "Train the first network" : "Start from the sample driver's network"}
          </Button>
        </div>
      </Panel>
    );
  }

  const versions = [first, ...projectVersions(book)];
  const current = versions.find((version) => version.id === book.current) ?? first;
  const waiting = book.waiting.map((id) => book.takes[id]).filter((take) => take !== undefined);
  const firstResult = first.results[key];
  const mark = firstResult ? passMark(gotRound(firstResult), project) : null;
  const failures = versions.filter((version) => version.results[key] && mark !== null && gotRound(version.results[key]) < mark).length;
  const offered = project.hints.slice(0, failures);

  const add = (take: Take) => {
    store.change((b) => {
      const id = nextId(b, "t");
      return { ...b, takes: { ...b.takes, [id]: { ...take, id } }, waiting: [...b.waiting, id], drafts: Object.fromEntries(Object.entries(b.drafts).filter(([draft]) => draft !== `add ${take.id}`)) };
    });
    setAdding(null);
    setChoosing(false);
  };
  /** The sample driver's second lap the same way round is another lap, not the first one again. */
  const nth = (kind: Take["kind"], way: Way | null): number => [...takesOf(book, current), ...waiting].filter((take) => /^t\d+$/.test(take.id) && take.kind === kind && take.way === way).length;
  const keepDraft = (part: Adding) => (take: Take) => store.change((b) => withDraft(b, { ...take, id: `add ${part}` }));

  const cancel = (
    <Button
      variant="ghost"
      onClick={() => {
        setAdding(null);
      }}
      data-teach-back
    >
      <ArrowLeft aria-hidden className="size-4" strokeWidth={2.5} /> Back
    </Button>
  );

  let view: ReactNode;
  if (adding === "takeovers") {
    view = (
      <TakeoverView
        key={`takeovers ${current.id}`}
        starts={practiceOf(scene, practice)}
        practice={practice}
        id="takeovers"
        take={null}
        draft={book.drafts["add takeovers"] ?? null}
        ready={() => ready(current)}
        sample={sample}
        onScreen={onScreen}
        onVersion={() => {}}
        onTake={add}
        onDraft={keepDraft("takeovers")}
        back={cancel}
        caption={caption}
      />
    );
  } else if (adding) {
    const wanted = LAPS[adding];
    view = (
      <DriveView
        key={adding}
        scene={scene}
        wanted={{ ...wanted, id: adding, seed: wanted.seed + 100 * nth("laps", wanted.way) }}
        take={null}
        draft={book.drafts[`add ${adding}`] ?? null}
        sample={sample}
        onScreen={onScreen}
        onTake={add}
        onDraft={keepDraft(adding)}
        back={cancel}
        caption={caption}
      />
    );
  } else if (waiting.length > 0) {
    const takes = [...takesOf(book, current), ...waiting];
    const base = current.takes.length === 1 && !book.takes.laps;
    view = (
      <TrainView
        key={`train ${waiting.map((take) => take.id).join()}`}
        examples={takes.reduce((sum, take) => sum + exampleCount(take), 0)}
        gather={() => gatherFor(book, scene, current, waiting)}
        id={nextId(book, "v")}
        base={current.id}
        version={null}
        onScreen={onScreen}
        onVersion={(made) => {
          store.change((b) => ({ ...withVersion(b, made), current: made.id, waiting: [] }));
          setChoosing(false);
        }}
        before={
          <>
            Added: <b className="font-bold text-ink">{learnedFrom(waiting)}</b>, {plural(waiting.reduce((sum, take) => sum + exampleCount(take), 0), "example")}. Now teach a new network from {base ? "the sample driver's 3 laps" : learnedFrom(takesOf(book, current))} and these together.
          </>
        }
        back={
          <>
            {!choosing && (
              <Button onClick={() => setChoosing(true)} data-teach-add-more>
                Add something else too
              </Button>
            )}
            <Button variant="ghost" onClick={() => store.change((b) => ({ ...b, waiting: [], takes: Object.fromEntries(Object.entries(b.takes).filter(([id]) => !b.waiting.includes(id))) }))} data-teach-discard>
              Throw it away
            </Button>
          </>
        }
        caption={caption}
      />
    );
  } else {
    view = (
      <TestView
        key={`test ${current.id}`}
        scene={scene}
        tests={[project.test]}
        subjects={[{ id: current.id, label: current.label, version: current, ready: () => ready(current) }]}
        lock={lock}
        onScreen={onScreen}
        title={<span className="block max-w-[calc(100vw-12.5rem)] truncate sm:max-w-none">{current.label}</span>}
        onResult={(_, tested, result) => store.change((b) => withResult(b, current.id, tested, result))}
        note={(tested) => <Progress tested={tested} book={book} current={current} first={first} mark={mark} testKey={key} />}
        before={
          <>
            This network learned from {current.label}. {current === first ? "Its count is what the next ones are compared with." : "Test it on the same starts as the one before."}
          </>
        }
        caption={caption}
      />
    );
  }

  const canAdd = !adding && (waiting.length > 0 ? choosing : current.results[key] !== undefined);
  return (
    <div className="flex flex-col gap-4" data-teach-improve={adding ?? (waiting.length > 0 ? "train" : current.results[key] ? "choose" : "test")}>
      {view}
      {canAdd && (
        <Panel title="What should it learn from next?">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <Choice icon={<RotateCw aria-hidden className="size-5" strokeWidth={2.25} />} name="A lap clockwise" about="Every corner, the other way round." go={() => setAdding("other-way")} tag="other-way" />
            <Choice icon={<Hand aria-hidden className="size-5" strokeWidth={2.25} />} name="Takeovers" about={`It drives from ${practice.starts ?? 1} practice starts; steer when it gets into trouble.`} go={() => setAdding("takeovers")} tag="takeovers" />
            <Choice icon={<Repeat aria-hidden className="size-5" strokeWidth={2.25} />} name="Three more laps" about="The same way round as before." go={() => setAdding("more-laps")} tag="more-laps" />
          </div>
        </Panel>
      )}
      {versions.length > 1 && !adding && (
        <Panel title="Your networks">
          <ul className="flex flex-col" data-teach-versions>
            {versions.map((version) => (
              <li key={version.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-2 sm:flex sm:py-1.5">
                <span className={cn("col-span-2 min-w-0 text-sm leading-snug sm:flex-1", version.id === current.id ? "font-bold text-ink" : "font-medium text-ink-2")}>{version.label}</span>
                <span className="flex items-center gap-3">
                  <ScoreBar result={version.results[key] ?? null} />
                </span>
                <span className="flex h-9 items-center justify-end sm:w-32">
                  {version.id === current.id ? (
                    <span className="text-[0.8125rem] font-semibold text-ink-3">Working on this</span>
                  ) : (
                    <Button size="sm" onClick={() => store.change((b) => ({ ...b, current: version.id }))} disabled={waiting.length > 0} data-teach-go-back={version.id}>
                      Go back to it
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {offered.length > 0 && !adding && <Hints hints={offered} open={book.hints} onOpen={() => store.change((b) => ({ ...b, hints: b.hints + 1 }))} />}
    </div>
  );
}

function* ready(version: Version): Job<Version> {
  return version;
}

/** The recordings the next network learns from: the current one's and the new ones. The first network may have been the sample driver's. */
function* gatherFor(book: Notebook, scene: CorridorName, current: Version, waiting: readonly Take[]): Job<Take[]> {
  const own = takesOf(book, current);
  const first = book.takes.laps ? [] : yield* gather(book, scene, "laps");
  return [...first, ...own, ...waiting];
}

/** What a result means for the project, and what the last change did. */
function Progress({ tested, book, current, first, mark, testKey: key }: { tested: Tested; book: Notebook; current: Version; first: Version; mark: number | null; testKey: string }) {
  const round = gotRound(tested.result);
  const base = book.versions[current.base ?? ""] ?? null;
  const takes = takesOf(book, current);
  const fresh = takes.filter((take) => !base?.takes.some((ref) => ref.id === take.id));
  const sum = (kind: Take["kind"]): number => takes.filter((take) => take.kind === kind).reduce((total, take) => total + exampleCount(take), 0);
  const change = base && whatChanged(current, base, key, { takeoverExamples: sum("takeovers"), lapExamples: sum("laps"), onlySameLaps: fresh.every((take) => take.kind === "laps" && take.way === "anticlockwise") });
  if (current.id === first.id) return <>That is your before. {mark !== null && mark > round && `A new network passes with ${count(mark)}.`} </>;
  return (
    <>
      {change ? `${change} ` : base?.results[key] && `Before the change it was ${gotRound(base.results[key])}. `}
      {mark !== null && (round >= mark ? <b className="font-bold text-green">That is enough to pass.</b> : `${mark} passes.`)}{" "}
    </>
  );
}

function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="not-prose flex flex-col gap-3 rounded-xl border-2 border-line bg-surface px-4 py-4 sm:px-5" aria-label={title}>
      {title && <div className="text-[1.0625rem] font-bold leading-snug text-ink">{title}</div>}
      {children}
    </section>
  );
}

function Choice({ icon, name, about, go, tag }: { icon: ReactNode; name: string; about: string; go: () => void; tag: string }) {
  return (
    <button
      type="button"
      onClick={go}
      data-teach-add={tag}
      className="pressable flex gap-3 rounded-lg border-2 border-line-strong bg-surface px-3.5 py-3 text-left [--edge:var(--line-strong)] hover:bg-sunken sm:flex-col sm:gap-2"
    >
      <span className="mt-0.5 text-accent sm:mt-0">{icon}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[0.9375rem] font-bold leading-snug text-ink">{name}</span>
        <span className="text-sm leading-snug text-ink-3">{about}</span>
      </span>
    </button>
  );
}
