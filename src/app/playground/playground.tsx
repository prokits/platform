"use client";

import { Check, ChevronDown } from "lucide-react";
import { Select } from "radix-ui";
import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { CodeLab, EXAMPLES, type Example, type LabKind, SCENES, SCENE_SUMMARIES, type SceneName, exampleById, sceneNamesFor } from "@/components/codelab";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";

/* -------------------------------------------------------------------------- */
/*  What is open: an example or your own program, and the scene it runs in    */
/* -------------------------------------------------------------------------- */

type Selection = {
  /** The example in the editor, or null for the learner's own program. */
  example: string | null;
  kind: LabKind;
  /** The scene last used for each kind, so switching back and forth keeps your place. */
  scenes: Record<LabKind, SceneName>;
};

const KINDS: { value: LabKind; label: string }[] = [
  { value: "rover", label: "Rover" },
  { value: "arm", label: "Arm" },
  { value: "motor", label: "Motor" },
];

const KIND_NAME: Record<LabKind, string> = { rover: "Rover", arm: "Arm", motor: "Motor" };

const DEFAULT_SELECTION: Selection = {
  example: null,
  kind: "rover",
  scenes: { rover: "open-floor", arm: "reach-targets", motor: "position-step" },
};

const STORAGE_KEY = "setpoint:playground";

function isSceneOf(kind: LabKind, name: unknown): name is SceneName {
  return typeof name === "string" && (sceneNamesFor(kind) as string[]).includes(name);
}

function withExample(selection: Selection, example: Example): Selection {
  return { example: example.id, kind: example.kind, scenes: { ...selection.scenes, [example.kind]: example.scene } };
}

/** Where the learner left off, unless the address asks for something in particular. */
function load(): Selection {
  let selection = DEFAULT_SELECTION;
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    if (stored && typeof stored === "object") {
      const { example, kind, scenes } = stored as Partial<Selection>;
      const known = KINDS.some((k) => k.value === kind) ? (kind as LabKind) : selection.kind;
      const kept = { ...selection.scenes };
      for (const k of KINDS) if (isSceneOf(k.value, scenes?.[k.value])) kept[k.value] = scenes[k.value];
      const opened = typeof example === "string" ? exampleById(example) : undefined;
      selection = { example: opened && opened.kind === known ? opened.id : null, kind: known, scenes: kept };
    }
  } catch {
    // Nothing saved, or storage is blocked.
  }
  const query = new URLSearchParams(window.location.search);
  const asked = exampleById(query.get("example") ?? "");
  if (asked) return withExample(selection, asked);
  const scene = query.get("scene");
  for (const k of KINDS) if (isSceneOf(k.value, scene)) return { example: null, kind: k.value, scenes: { ...selection.scenes, [k.value]: scene } };
  return selection;
}

let current: Selection | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => (current ??= load());
const getServerSnapshot = () => DEFAULT_SELECTION;

function select(next: Selection) {
  current = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // The playground still works; it just will not remember where you were.
  }
  // Keep the address a link to what is on screen.
  const example = next.example ? exampleById(next.example) : undefined;
  const scene = next.scenes[next.kind];
  const query = example && example.scene === scene ? `?example=${example.id}` : scene === DEFAULT_SELECTION.scenes.rover && !example ? "" : `?scene=${scene}`;
  window.history.replaceState(null, "", window.location.pathname + query);
  for (const listener of listeners) listener();
}

/* -------------------------------------------------------------------------- */
/*  Programs to start from when the editor is your own                        */
/* -------------------------------------------------------------------------- */

const OWN_STARTER: Record<LabKind, string> = {
  rover: `# This is your space. Nothing here is marked.
# Type "robot." to see everything the rover can do.

robot.wheels(0.5, 0.3)
sleep(3)
robot.stop()

print("heading:", round(robot.heading(), 2), "rad")
print("range:", round(robot.range(), 2), "m")
`,
  arm: `# This is your space. Nothing here is marked.
# Type "arm." to see everything the arm can do.

arm.move_joints([0.6, 0.9])

x, y = arm.tip()
print("tip at", round(x, 3), round(y, 3))
`,
  motor: `# This is your space. Nothing here is marked.
# Type "motor." to see everything the motor can do.

motor.set(3)    # volts

while clock() < 2:
    plot("speed", motor.speed())
    sleep(0.01)

motor.set(0)
`,
};

/* -------------------------------------------------------------------------- */
/*  Pieces                                                                    */
/* -------------------------------------------------------------------------- */

function ProgramCard({ selected, tag, title, summary, onSelect }: { selected: boolean; tag: string; title: string; summary: string; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex min-w-0 flex-col rounded-lg border-2 px-3.5 py-2.5 text-left",
        "transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.97]",
        selected ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong hover:bg-sunken",
      )}
    >
      <span className={cn("text-[0.8125rem] font-bold", selected ? "text-accent" : "text-ink-3")}>{tag}</span>
      <span className="mt-0.5 text-[0.9375rem] font-bold leading-snug text-ink">{title}</span>
      <span className="mt-1 text-[0.8125rem] leading-snug text-ink-2 max-sm:hidden">{summary}</span>
    </button>
  );
}

function ScenePicker({ kind, value, onChange }: { kind: LabKind; value: SceneName; onChange: (scene: SceneName) => void }) {
  return (
    <Select.Root value={value} onValueChange={(name) => onChange(name as SceneName)}>
      <Select.Trigger
        aria-label="Scene"
        className={cn(
          "inline-flex h-10 min-w-[12.5rem] items-center justify-between gap-3 rounded-md border-2 border-line-strong bg-surface pl-3.5 pr-2.5",
          "text-sm font-bold text-ink transition-[background-color,transform] duration-150 ease-out hover:bg-sunken active:scale-[0.98]",
        )}
      >
        {/* Given as children so the server can render it: the list itself only exists once it is open. */}
        <Select.Value>{SCENES[value].title}</Select.Value>
        <Select.Icon>
          <ChevronDown className="size-4 text-ink-3" strokeWidth={2.5} aria-hidden />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          align="start"
          sideOffset={6}
          className="z-50 max-h-[var(--radix-select-content-available-height)] w-[min(23rem,calc(100vw-2rem))] overflow-hidden rounded-lg bg-raised shadow-pop"
        >
          <Select.Viewport className="p-1.5">
            {sceneNamesFor(kind).map((name) => (
              <Select.Item
                key={name}
                value={name}
                className="relative flex cursor-default select-none flex-col rounded-md py-2 pl-9 pr-3 outline-none data-[highlighted]:bg-sunken"
              >
                <Select.ItemIndicator className="absolute left-2.5 top-2.5">
                  <Check className="size-4 text-accent" strokeWidth={2.5} aria-hidden />
                </Select.ItemIndicator>
                <Select.ItemText>
                  <span className="text-sm font-bold text-ink">{SCENES[name].title}</span>
                </Select.ItemText>
                <span className="mt-0.5 text-[0.8125rem] leading-snug text-ink-3">{SCENE_SUMMARIES[name]}</span>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

/* -------------------------------------------------------------------------- */
/*  The page                                                                  */
/* -------------------------------------------------------------------------- */

/** A free sandbox: any scene, your own program or one of the examples, and nothing marked. */
export function Playground({ heading }: { heading?: ReactNode }) {
  const selection = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  // Coming back later re-reads the address, so a link to an example opens that example.
  useEffect(
    () => () => {
      current = null;
    },
    [],
  );

  const { kind } = selection;
  const scene = selection.scenes[kind];
  const example = selection.example ? exampleById(selection.example) : undefined;
  // An example's checks talk about its own scene's goals. Somewhere else they would be asking for the impossible.
  const checks = example && example.scene === scene ? example.checks : undefined;
  const slot = example ? example.id : `own-${kind}`;

  return (
    <div className="mx-auto w-full max-w-[1264px] px-4 pb-24 pt-8 sm:px-6 sm:pt-10">
      {heading ?? (
        <>
          <h1 className="display text-[2.25rem] sm:text-[2.75rem]">Playground</h1>
          <p className="mt-2 max-w-[62ch] text-[1.0625rem] text-ink-2 text-pretty">
            Python, and a simulated rover, arm and motor to run it on. Nothing here is marked, and your code stays in this browser.
          </p>
        </>
      )}

      <div role="radiogroup" aria-label="Program" className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <ProgramCard
          selected={!example}
          tag="Blank"
          title="Your own program"
          summary="Start from a few lines and see where it goes."
          onSelect={() => select({ ...selection, example: null })}
        />
        {EXAMPLES.map((e) => (
          <ProgramCard key={e.id} selected={example?.id === e.id} tag={KIND_NAME[e.kind]} title={e.title} summary={e.summary} onSelect={() => select(withExample(selection, e))} />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <Segmented
          aria-label="Robot"
          value={kind}
          options={KINDS}
          onChange={(next) => select({ ...selection, kind: next, example: example && example.kind === next ? example.id : null })}
        />
        <ScenePicker kind={kind} value={scene} onChange={(next) => select({ ...selection, scenes: { ...selection.scenes, [kind]: next } })} />
        <p className="min-w-[16rem] flex-1 text-[0.9375rem] leading-snug text-ink-2 text-pretty" data-playground-scene={scene}>
          {SCENE_SUMMARIES[scene]}
        </p>
      </div>

      <div className="mt-4">
        <CodeLab
          id={`playground-${slot}`}
          kind={kind}
          scene={scene}
          starter={example ? example.code : OWN_STARTER[kind]}
          checks={checks}
          height={540}
        />
      </div>
    </div>
  );
}
