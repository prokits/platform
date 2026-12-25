"use client";

import { DoorOpen } from "lucide-react";
import { useMemo, useState } from "react";
import { ArmTop, DockNames, PackageTop, Room } from "@/components/codelab/building";
import { MountedArmPanel, armAspect } from "@/components/codelab/mounted-arm";
import { Label, RoverGlyph, Stage, World } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { type RoverSample, type RoverScene, resolveScene, roverParams, roverView } from "@/lib/python";
import { type MountedSample, restingMounted } from "@/lib/python/arm-rover";
import { solveHand } from "@/lib/sim/bench-arm";
import { DOCKING } from "@/lib/sim/stations";

/** Four buildings of the pool. In the first the course's rover meets the box that is not on the map. */
const SEEDS = [86, 21, 138, 9] as const;
/** The largest is 3.4 × 2.6 m. One shape for all, so that nothing on the page moves when the building changes. */
const ASPECT = armAspect(1.4);
/** The open hand just over the package, on its way down. */
const REACHING = solveHand({ x: DOCKING.package, y: 0.02 }, -1).q;

const still = (pose: RoverSample["pose"]): RoverSample => ({ t: 0, pose, left: 0, right: 0, cmdLeft: 0, cmdRight: 0, range: 0, bumper: false, line: [] });

/** What is in a building, for someone who cannot see it. */
function describe(scene: RoverScene): string {
  const rooms = scene.decor?.rooms.length ?? 2;
  const box = scene.world.obstacles.some((o) => o.kind === "rect" && o.appears === 0);
  return `A building from above, with ${rooms} furnished rooms joined by doorways. The rover with the arm on its back stands at its start. A bookshelf with a small brown package on it has a yellow dock beside it, marked Shelf. In another room a table has a yellow dock marked Table.${box ? " A cardboard box with a question mark stands on the floor." : ""}`;
}

/**
 * The brief's picture: a building as the lab draws it, before anything has moved, and beside it the arm from the side as
 * it will be at the shelf. Everything in it comes from the lab's own parts, so the picture and the lab are one place.
 */
export function TheErrand() {
  const [at, setAt] = useState(0);
  const { scene, up, side, dock } = useMemo(() => {
    const scene = resolveScene("rover", `building-${SEEDS[at]}`) as RoverScene;
    const shelf = scene.stations?.find((one) => one.id === "shelf");
    const dock = shelf?.dock ?? scene.world.start;
    // The same building with the rover parked at the shelf: the package is then where the arm sees it.
    const parked = restingMounted({ ...scene, world: { ...scene.world, start: dock } });
    const side: MountedSample | null = parked && { ...parked, q: REACHING };
    return { scene, up: restingMounted(scene), side, dock };
  }, [at]);
  const { world } = scene;
  const params = roverParams(scene);
  const nearTop = world.bounds.maxY - world.start.y < 0.32;
  return (
    <Stage
      title={`Building ${SEEDS[at]}`}
      aspect={ASPECT.wide}
      aspectMobile={ASPECT.phone}
      toolbar={
        <Button size="sm" onClick={() => setAt((at + 1) % SEEDS.length)}>
          <DoorOpen className="size-4" strokeWidth={2.25} />
          Another building
        </Button>
      }
      caption="From above, the rover at its start. From the side, its arm once it has docked at the shelf. A box with a question mark is not on the map."
    >
      <div className="@container/scene absolute inset-0">
        <div className="flex size-full flex-col @min-[35rem]/scene:flex-row">
          <div className="relative min-h-0 min-w-0 flex-1">
            <World view={roverView(scene)} grid={false} scaleBar={false} label={describe(scene)}>
              <Room scene={scene} world={world} grid={scene.grid ?? 0.1} />
              {up && <PackageTop at={up.package} raised />}
              <DockNames scene={scene} world={world} />
              <RoverGlyph pose={world.start} params={params} />
              {up && <ArmTop pose={world.start} arm={up} radius={params.bodyRadius} />}
              {/* Above the rover, or beside it where a wall is in the way. */}
              <Label at={world.start} dx={nearTop ? 32 : 0} dy={nearTop ? 0 : -26}>
                Start
              </Label>
            </World>
          </div>
          {side && (
            <MountedArmPanel
              scene={scene}
              recording={null}
              t={0}
              arm={side}
              sample={still(dock)}
              className="h-(--arm-panel) shrink-0 border-t border-line @min-[35rem]/scene:h-auto @min-[35rem]/scene:w-[38%] @min-[35rem]/scene:max-w-80 @min-[35rem]/scene:border-l @min-[35rem]/scene:border-t-0"
            />
          )}
        </div>
      </div>
    </Stage>
  );
}
