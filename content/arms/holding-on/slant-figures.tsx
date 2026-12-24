"use client";

import { AngleArc, Arrow, Label, Line, Path, Stage, World, useWorld } from "@/components/stage";

const CONTACT = { x: 0, y: 0 };
/** Straight into the table. */
const DOWN = -Math.PI / 2;
/** The cone in both pictures: μ = 0.5, half-angle 26.6°. */
const CONE = Math.atan(0.5);
const REACH = 0.021;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const from = (angle: number, length: number) => ({ x: length * Math.cos(angle), y: length * Math.sin(angle) });

/** The table top, cut through, so that the cone can be drawn inside it. */
function TableTop() {
  const w = useWorld();
  const top = w.y(0);
  return (
    <g>
      <rect x={-4} y={top} width={w.width + 8} height={w.height - top + 8} fill="var(--mat)" />
      <path d={`M-4 ${top + 1.25}H${w.width + 4}`} stroke="var(--mat-edge)" strokeWidth={2.5} />
    </g>
  );
}

/** A finger with a round end on the table, leaning by `slant`: it pushes along its own length. */
function Finger({ slant }: { slant: number }) {
  const w = useWorld();
  const r = 0.0065;
  const end = w.p({ x: 0, y: r });
  const back = w.p({ x: -0.09 * Math.sin(slant), y: r + 0.09 * Math.cos(slant) });
  return <path d={`M${end.x} ${end.y}L${back.x} ${back.y}`} stroke="var(--wall-edge)" strokeWidth={w.s(2 * r)} strokeLinecap="round" />;
}

/** One fingertip pushing on a table at a slant, with the friction cone where it touches. */
function SlantedPush({ degrees, title, label }: { degrees: number; title: string; label: string }) {
  const slant = rad(degrees);
  const inside = slant <= CONE;
  const tone = inside ? "green" : "red";
  const wedge = [CONTACT, ...Array.from({ length: 25 }, (_, i) => from(DOWN - CONE + (2 * CONE * i) / 24, REACH))];
  const push = from(DOWN + slant, 0.019);
  return (
    <Stage title={title} aspect={1.25} aspectMobile={1.45}>
      <World view={{ x: [-0.036, 0.036], y: [-0.029, 0.026] }} padding={0} grid={false} scaleBar={false} label={label}>
        <TableTop />
        <Finger slant={slant} />
        <Path points={wedge} closed tone={tone} fill={tone} fillOpacity={0.16} width={2} />
        <Line a={CONTACT} b={from(DOWN, REACH + 0.003)} tone="ink-3" width={1.5} dashed="3 4" />
        <AngleArc at={CONTACT} from={DOWN} to={DOWN + slant} radius={34} fill={false} />
        <Arrow from={CONTACT} to={push} tone="orange" width={3.5} head={11} />
        <Label at={inside ? from(DOWN + CONE, REACH) : push} dx={inside ? 8 : 10} dy={-2} anchor="start" tone="ink">
          {`Push, ${degrees}°`}
        </Label>
        <Label at={from(DOWN - CONE, REACH)} dx={-8} dy={-2} anchor="end">
          Cone
        </Label>
        {!inside && (
          <>
            <Arrow from={{ x: 0.01, y: 0.005 }} to={{ x: 0.022, y: 0.005 }} tone="ink-2" width={2.5} head={10} />
            <Label at={{ x: 0.016, y: 0.005 }} dy={-14}>
              Slides
            </Label>
          </>
        )}
      </World>
    </Stage>
  );
}

/** 15° off square, inside a cone of 26.6°: the contact holds. */
export function PushInside() {
  return (
    <SlantedPush
      degrees={15}
      title="Inside the cone: it holds"
      label="A finger pushes down on a table, leaning a little to one side. Under the point where it touches, the friction cone opens into the table round a dotted line square to the surface. The push, an orange arrow 15 degrees from the dotted line, lies inside the cone, which is green."
    />
  );
}

/** 40° off square, outside the same cone: the contact slides. */
export function PushOutside() {
  return (
    <SlantedPush
      degrees={40}
      title="Outside the cone: it slides"
      label="The same finger on the same table, leaning much further. The push is now 40 degrees from the dotted line and lies outside the friction cone, which is red. An arrow along the table shows the fingertip sliding away."
    />
  );
}
