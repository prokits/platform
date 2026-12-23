"use client";

import { Check, ExternalLink, Link2 } from "lucide-react";
import { Children, type ReactElement, type ReactNode, cloneElement, isValidElement, useEffect, useMemo, useState } from "react";
import { type CheckSpec, type LessonLabProps, type SceneInput, useLabCode, useLabRun } from "@/components/codelab";
import { Button, buttonClass } from "@/components/ui/button";
import { findBlanks, replayLink } from "@/lib/python";
import { usePlan } from "./plan-store";
import { PlanTable } from "./shape-art";
import { type Corner, HOUSE, floorFor, isValid, lineMiss, sideCount, sidesAnswer } from "./shape-model";

/**
 * The project's code labs take their floor, their corner marks and the outline they check from the learner's saved
 * plan. The lesson file writes each lab as an ordinary `<CodeLab>` with the props that never change, and wraps it
 * in one of these, which adds the props that come from the plan:
 *
 *   <PlanLab><CodeLab id="draw-a-shape-build" kind="rover" toolbox={["forward", "turn"]} /></PlanLab>
 *   <RealRovers program="draw-a-shape-build"><CodeLab id="draw-a-shape-real" ... readOnly /></RealRovers>
 *   <ShareRun lab="draw-a-shape-build" />
 *
 * Keeping the `<CodeLab>` tag in the lesson file is what lets the course find the lab by its id: for
 * `<ExplainMoment>`, for the content checker, and for a link that opens the lesson at the lab's step.
 */

/** How close the line has to stay to the outline, and its end to its start, m. */
const TOLERANCE = 0.1;

type LabElement = ReactElement<Partial<LessonLabProps>>;

/** The `<CodeLab>` the lesson file put inside the wrapper. */
function labIn(children: ReactNode): LabElement | null {
  return Children.toArray(children).find((child): child is LabElement => isValidElement(child)) ?? null;
}

/** The learner's plan once it is ready to drive. Until then, the course's house. */
function useDrivenPlan(): { corners: readonly Corner[]; own: boolean } {
  const saved = usePlan();
  return useMemo(() => (isValid(saved) ? { corners: saved, own: true } : { corners: HOUSE, own: false }), [saved]);
}

/** A floor that fits the plan, with a numbered mark on every corner. The rover starts on corner 1 with its pen down. */
function sceneFor(corners: readonly Corner[]): SceneInput {
  return {
    title: "Drawing floor",
    bounds: floorFor(corners),
    walled: true,
    obstacles: [],
    goals: corners.map((corner, i) => ({ id: `corner-${i + 1}`, x: corner.x, y: corner.y, r: 0.05, label: String(i + 1) })),
    start: { x: 0, y: 0, theta: 0 },
    pen: true,
  };
}

function checksFor(corners: readonly Corner[]): CheckSpec[] {
  return [
    {
      type: "trail-near",
      shape: corners.map((corner) => [corner.x, corner.y] as [number, number]),
      frame: "start",
      closed: true,
      tolerance: TOLERANCE,
      label: "Draw your outline, within 10 cm, and end where you started",
      hint: "The rover's line has to cover every side of your plan.",
      messages: {
        off: "Your line is {distance} from your outline at {time}.",
        missed: "Part of your outline was never drawn. Your line stayed {distance} away from it.",
        open: "The line ended {distance} from where it started.",
      },
    },
    { type: "no-collisions", label: "Touch nothing" },
  ];
}

function program(rows: string[]): string {
  return [
    "from toolbox import forward, turn",
    "",
    "# (metres, degrees) for each side.",
    "# degrees = 180 - inside angle.",
    "# Left is positive, right negative.",
    "sides = [",
    ...rows,
    "]",
    "",
    "for metres, degrees in sides:",
    "    forward(metres)",
    "    turn(degrees)",
  ].join("\n");
}

const rowNote = (corners: readonly Corner[], i: number): string => `# ${i + 1} to ${((i + 1) % corners.length) + 1}`;

/** The program with a gap for every number the learner has to supply. */
function starterFor(corners: readonly Corner[]): string {
  return program(Array.from({ length: sideCount(corners) }, (_, i) => `    (___, ___),  ${rowNote(corners, i)}`));
}

/** The program that draws the plan. */
function solutionFor(corners: readonly Corner[]): string {
  return program(sidesAnswer(corners).map((side, i) => `    (${side.metres}, ${side.degrees}),  ${rowNote(corners, i)}`));
}

/** Step 4: the learner writes the list of sides for their own plan, and a perfect rover draws it. */
export function PlanLab({ children }: { children: ReactNode }) {
  const { corners, own } = useDrivenPlan();
  const scene = useMemo(() => sceneFor(corners), [corners]);
  const checks = useMemo(() => checksFor(corners), [corners]);
  const lab = labIn(children);
  if (!lab) return null;
  return (
    <>
      {cloneElement(
        lab,
        // A list is saved for each number of sides, so a plan with more or fewer sides starts from a list of the right length.
        { scene, checks, starter: starterFor(corners), solution: solutionFor(corners), storageKey: `${lab.props.id}:${sideCount(corners)}` },
        <p>
          Fill in <code>sides</code>. Each pair is one side of your plan: how far to drive, then how far to turn at the corner where that side ends.
        </p>,
        <div className="not-prose my-3" data-plan-brief={own ? "own" : "house"}>
          <PlanTable corners={corners} />
        </div>,
        <p>{own ? "If you change your plan, this table and the marks on the floor change with it. Change your list to match. A plan with more or fewer sides gets a new list." : "You have no finished plan yet, so this is the course's house. Plan a shape of your own in the step above and it takes the house's place."}</p>,
      )}
      {lab.props.id && <LineMisses lab={lab.props.id} title="How close your line came" />}
    </>
  );
}

/** Step 5: the program of the lab called `program`, as it stands, on the realistic rovers. There is nothing to pass. */
export function RealRovers({ program: from, children }: { program: string; children: ReactNode }) {
  const { corners } = useDrivenPlan();
  const scene = useMemo(() => sceneFor(corners), [corners]);
  const checks = useMemo(() => checksFor(corners), [corners]);
  const written = useLabCode(from);
  const lab = labIn(children);
  if (!lab) return null;
  // A program with gaps in it cannot run. Until the learner's is whole, the rovers draw the plan with the course's numbers.
  const unfinished = written === null || findBlanks(written).length > 0;
  return (
    <>
      {cloneElement(
        lab,
        { scene, checks, starter: unfinished ? solutionFor(corners) : written },
        <p>{unfinished ? "Your own program still has gaps in it, so these rovers run the course's numbers for your plan." : "This is your program from the lab above, as it stands now. To change it, change it there."}</p>,
      )}
      {lab.props.id && <LineMisses lab={lab.props.id} title="How far each rover strayed" />}
    </>
  );
}

/** How each rover's line compares with the outline, measured from the last run of a lab. */
function LineMisses({ lab, title }: { lab: string; title: string }) {
  const run = useLabRun(lab);
  const rows = useMemo(() => {
    if (!run) return null;
    // The outline the lab itself checked the lines against, in the room's coordinates.
    const outline = [...(run.result.variants ?? []).flatMap((one) => one.checks), ...run.result.checks].find((check) => check.outline)?.outline;
    if (!outline) return null;
    const corners = outline.points.map(([x, y]) => ({ x, y }));
    return run.takes.map((take, i) => ({ label: run.worlds[i]?.label || (run.takes.length === 1 ? "Your rover" : `Rover ${i + 1}`), ...lineMiss(take.trail, corners), touched: take.hits.length > 0 }));
  }, [run]);

  return (
    <div className="not-prose mt-4 rounded-xl border-2 border-line bg-surface px-4 py-3.5 sm:px-5" data-line-misses={lab} data-rows={rows ? rows.length : 0}>
      <div className="text-sm font-bold text-ink">{title}</div>
      {rows ? (
        <table className="tabular mt-1.5 w-full border-collapse text-sm text-ink">
          <thead>
            <tr className="border-b-2 border-line text-xs font-bold text-ink-3">
              <th scope="col" className="py-2 pr-2 text-left">
                Rover
              </th>
              <th scope="col" className="px-2 py-2 text-left">
                Line and outline, furthest apart
              </th>
              <th scope="col" className="py-2 pl-2 text-left">
                End to start
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-line last:border-b-0" data-off={row.off.toFixed(4)} data-gap={row.gap.toFixed(4)}>
                <td className="py-2 pr-2 font-semibold">{row.label}</td>
                <td className="px-2 py-2">
                  {(row.off * 100).toFixed(1)} cm{row.touched && <span className="ml-2 font-semibold text-red">touched the rim</span>}
                </td>
                <td className="py-2 pl-2">{(row.gap * 100).toFixed(1)} cm</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-1 text-sm leading-snug text-ink-3">Run the program. The worst distance between the line and your outline shows up here.</p>
      )}
    </div>
  );
}

/** Step 7: a link that plays the last run of a lab again, for someone else to open. */
export function ShareRun({ lab }: { lab: string }) {
  const run = useLabRun(lab);
  const spec = run?.replays?.[run.shown];
  const [made, setMade] = useState<{ link: string; code: string } | null>(null);
  const [said, setSaid] = useState<"copied" | "shown" | "long" | null>(null);
  // A link belongs to the run it was made from: a newer run hides it.
  const link = made && made.code === run?.code ? made.link : null;

  useEffect(() => {
    if (said !== "copied") return;
    const timer = setTimeout(() => setSaid(null), 2400);
    return () => clearTimeout(timer);
  }, [said]);

  const copy = async () => {
    if (!spec || !run) return;
    const address = await replayLink(window.location.href, spec).catch(() => null);
    if (!address) return setSaid("long");
    setMade({ link: address, code: run.code });
    try {
      await navigator.clipboard.writeText(address);
      setSaid("copied");
    } catch {
      setSaid("shown");
    }
  };

  const line = !spec
    ? "Run your program in the lab where you wrote it. Its last run is the one the link plays."
    : said === "copied"
      ? "Link copied. Paste it into a message."
      : said === "shown"
        ? "This browser would not copy. Open the link and copy its address instead."
        : said === "long"
          ? "This program is too long to fit in a link."
          : "The link holds your program and your floor. Nothing is uploaded.";

  return (
    <div className="not-prose flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-xl border-2 border-line bg-surface px-4 py-4 sm:px-5" data-share-run={link ? "made" : ""}>
      <Button variant="primary" size="sm" disabled={!spec} onClick={() => void copy()} data-enter-passthrough data-share-copy>
        {said === "copied" ? <Check className="size-4" strokeWidth={3} /> : <Link2 className="size-4" strokeWidth={2.5} />}
        {said === "copied" ? "Copied" : "Copy a link to my drawing"}
      </Button>
      {link && (
        <a href={link} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")} data-share-open>
          <ExternalLink className="size-4" strokeWidth={2.5} />
          Open it
        </a>
      )}
      <span className="min-w-[12rem] flex-1 text-[0.8125rem] font-medium leading-snug text-ink-3" role="status">
        {line}
      </span>
    </div>
  );
}
