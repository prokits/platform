"use client";

import { ChevronDown, ChevronLeft, ChevronRight, Link2 } from "lucide-react";
import { useRef, useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { useMachine } from "@/lib/machine/machine";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";
import { recordedUnits } from "./room/unit-recording";
import { incoming, outgoing, readUnit, stateLabel, unitQuery, type Edge, type Relation, type UnitState } from "./room/units";

type Props = { unit?: string; gate?: boolean };
type View = "pull" | "order";
type Graph = ReturnType<typeof readUnit>;

/** What systemctl calls the state of a unit's file, in words. */
const fileStates: Record<string, string> = {
  enabled: "Yes (enabled)",
  disabled: "Only if another unit asks for it (disabled)",
  static: "Only if another unit asks for it (static)",
  generated: "Yes (systemd writes the file at each start)",
  masked: "No (masked)",
};

function Name({ unit }: { unit: UnitState }) {
  const label = stateLabel(unit);
  const tone = label.startsWith("active") ? "text-green" : label === "inactive" ? "text-ink-2" : "text-orange";
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2">
      <code className="font-bold">{unit.name}</code>
      <span className="flex flex-wrap gap-x-2 text-[13px] font-semibold text-ink-2">
        {unit.name.split(".").pop()} <span className={tone}>{label}</span>
      </span>
    </span>
  );
}

function Connections({ edges, select }: { edges: Edge[]; select: (name: string) => void }) {
  const [count, setCount] = useState(3);
  return (
    <div className="grid gap-2">
      {edges.slice(0, count).map(({ unit, relation, link }) => {
        const weak = relation.startsWith("Want");
        const order = relation === "After" || relation === "Before";
        return (
          <button key={relation + unit.name} type="button" onClick={() => select(unit.name)}
            className={`grid min-w-0 gap-0.5 rounded-md border-l-4 bg-raised px-2.5 py-1.5 text-left shadow-[0_2px_0_var(--mat-edge)] hover:bg-accent-soft motion-safe:active:scale-[0.98] ${
              order ? "border-orange" : weak ? "border-dashed border-cyan" : "border-accent"
            }`}>
            {!order && (
              <span className={`text-[13px] font-bold ${weak ? "text-cyan" : "text-accent"}`}>
                {relation}, {weak ? "a weak request" : "a strong request"}
              </span>
            )}
            <Name unit={unit} />
            {link && (
              <span className="mt-1 flex items-start gap-1.5 text-[13px] text-ink-2">
                <Link2 size={16} className="mt-0.5 shrink-0" aria-hidden />
                <code><span className="sr-only">Link: </span>{link}</code>
              </span>
            )}
          </button>
        );
      })}
      {edges.length > 3 && (
        <Button size="sm" variant="ghost" onClick={() => setCount(count < edges.length ? count + 6 : 3)}>
          {count < edges.length ? `Show ${Math.min(6, edges.length - count)} more (${edges.length - count} left)` : "Show fewer"}
        </Button>
      )}
    </div>
  );
}

function Diagram({ graph, view, select }: { graph: Graph; view: View; select: (name: string) => void }) {
  const [defaults, setDefaults] = useState(false);
  const { centre, edges, props } = graph;
  const order = view === "order";
  const above: readonly Relation[] = order ? ["After"] : incoming;
  const below: readonly Relation[] = order ? ["Before"] : outgoing;
  const automatic = edges.filter((e) => e.automatic && (above.includes(e.relation) || below.includes(e.relation)));
  const neighbours = (side: readonly Relation[]) => edges.filter((e) => !e.automatic && side.includes(e.relation));
  const top = neighbours(above);
  const bottom = neighbours(below);
  return (
    <div className="px-3 pb-3">
      <p className="mb-3 font-medium text-ink-2">
        {order ? "If both units are started, one of them waits for the other. The order does not start anything."
          : "If a unit asks for another one, systemd starts both. This says nothing about the order. If the request is weak, the unit that asks starts even if the other one fails."}
      </p>
      <div className="mx-2 border-l-2 border-ink-4 pb-3 pl-3">
        <p className="mb-1 font-bold">{order ? <>Starts before <code>{centre.name}</code></> : <>Asks for <code>{centre.name}</code></>}</p>
        {top.length ? <Connections edges={top} select={select} /> : <p className="text-ink-2">No other unit</p>}
      </div>
      <div className="grid gap-1 rounded-lg border-2 border-accent bg-surface px-3 py-2" role="region" aria-label="Unit in the middle">
        <div role="status" className="text-accent"><Name unit={centre} /></div>
        <p className="font-semibold">{props.Description}</p>
        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px] [&_dt]:font-semibold [&_dt]:text-ink-2">
          <dt>File</dt><dd>{props.FragmentPath ? <code>{props.FragmentPath}</code> : "This unit has no file."}</dd>
          {props.DropInPaths && <><dt>Added lines</dt><dd><code>{props.DropInPaths}</code></dd></>}
          {props.UnitFileState && <><dt>Starts with gull</dt><dd>{fileStates[props.UnitFileState] ?? props.UnitFileState}</dd></>}
          {Number(props.MainPID) > 0 && <><dt>Main process</dt><dd>{props.MainPID}</dd></>}
        </dl>
      </div>
      <div className="mx-2 border-l-2 border-ink-4 pt-3 pl-3">
        <p className="mb-1 font-bold">{order ? <>Starts after <code>{centre.name}</code></> : <><code>{centre.name}</code> asks for</>}</p>
        {bottom.length ? <Connections edges={bottom} select={select} /> : <p className="text-ink-2">No other unit</p>}
      </div>
      {automatic.length > 0 && (
        <div className="mt-2">
          <button type="button" aria-expanded={defaults} onClick={() => setDefaults(!defaults)}
            className="flex items-center gap-1 rounded-sm text-left font-bold text-ink-2 hover:text-ink">
            {defaults ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
            Added by systemd for every service ({automatic.length})
          </button>
          {defaults && <Connections edges={automatic} select={select} />}
        </div>
      )}
    </div>
  );
}

function Explorer({ unit = "station-api.service", gate }: Props) {
  const { phase } = useMachine();
  const [history, setHistory] = useState([unit]);
  const [view, setView] = useState<View>("pull");
  const [seen, setSeen] = useState({ pull: false, order: false, moved: false });
  const [query, setQuery] = useState("");
  const name = history[history.length - 1];
  const { ref, latest, text } = useReading(unitQuery, name + "\0", "poll", 2500);
  const live = latest !== undefined;
  const pending = live && text === undefined;
  const graph = live ? readUnit(latest.text) : recordedUnits.get(name) ?? (history.length === 1 ? recordedUnits.get("station-api.service") : undefined);
  const found = graph?.centre.name && (graph.centre.load !== "not-found" || graph.edges.length > 0);
  const controls = useRef<HTMLDivElement>(null);
  if (gate && found && !pending) {
    const moved = seen.moved || (history.length > 1 && graph.centre.name !== unit);
    if (!seen[view] || moved !== seen.moved) setSeen({ ...seen, [view]: true, moved });
  }

  function navigate(next: string[]) {
    setHistory(next);
    setQuery("");
    controls.current?.focus({ preventScroll: true });
    controls.current?.scrollIntoView({ block: "nearest" });
  }
  function select(next: string) {
    if (next && next !== name && !pending) navigate([...history, next]);
  }
  return (
    <div ref={ref} className="min-w-0 text-sm [overflow-wrap:anywhere]" data-enter-passthrough>
      {gate && <Gate done={seen.moved && seen.order && seen.pull} hint="Put another unit in the middle, and look at both views." />}
      <Stage title="Units and their neighbours" aspect="auto" className={labControls}
        status={live ? { tone: "accent", text: pending ? "Reading" : "Live" } : { tone: "ink", text: "Recorded" }}
        caption={<>
          {phase === "failed" && `${machineFailed} `}
          Select a unit to put it in the middle. {view === "pull" &&
            "Some units show the path of a link. This link exists because somebody has enabled the unit."}
        </>}>
        <div ref={controls} tabIndex={-1} className="grid scroll-mt-20 grid-cols-1 gap-3 p-3 focus-visible:-outline-offset-2">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); select(query.trim()); }}>
            <Button size="sm" className="px-2" disabled={history.length < 2 || pending} onClick={() => navigate(history.slice(0, -1))}>
              <ChevronLeft size={16} aria-hidden />Back
            </Button>
            <input aria-label="Unit name" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={255}
              className="min-w-0 flex-1 rounded-md border-2 border-line-strong bg-surface px-2 font-mono"
              value={query} placeholder={name} onChange={(e) => setQuery(e.target.value)} />
            <Button size="sm" type="submit" variant="primary" disabled={!query.trim() || pending}>Find</Button>
          </form>
          <Segmented<View> aria-label="Unit relationships" value={view} className="w-full [&_button]:flex-1"
            options={[{ value: "pull", label: "Who asks for whom" }, { value: "order", label: "Who starts first" }]}
            onChange={setView} />
        </div>
        {found ? <Diagram key={graph.centre.name + view} graph={graph} view={view} select={select} /> : (
          <p role="status" className="p-4 pt-0 font-semibold">
            {live ? `gull has no unit with the name ${name}. Check the spelling, or try another name.` : `${name} is not in the recorded example. Try again when gull has started.`}
          </p>
        )}
      </Stage>
    </div>
  );
}

export function UnitGraph(props: Props) {
  const { run } = useMachine();
  return <Explorer key={`${run}:${props.unit}`} {...props} />;
}
