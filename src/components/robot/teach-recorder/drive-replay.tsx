"use client";

import { Pause, Play, RotateCcw } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { useOnScreen } from "@/components/robot/use-on-screen";
import { Stage, useFrame, useRedraw } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { startOf, unpackDrive } from "@/lib/learn/drive-link";
import { runNetwork } from "@/lib/learn/session";
import { runChip } from "@/lib/learn/tests";
import { SIM_VERSION } from "@/lib/python/replay";
import { Buttons, Message } from "./bits";
import { Lanes } from "./lanes";
import { ASPECT, Bump, CorridorPicture, FloorLine, RoverAt } from "./picture";
import { Playback, lineOf } from "./playback";

const SPEEDS = [0.5, 1, 4] as const;
const SPEED_NAMES: Record<(typeof SPEEDS)[number], string> = { 0.5: "Half speed", 1: "Real speed", 4: "4 times" };

/** What a link to one run of a taught network opens: the network drives it again here. */
export function DriveReplay({ packed, damaged }: { packed: string; damaged: ReactNode }) {
  const redraw = useRedraw();
  const [frame, onScreen] = useOnScreen();
  const [speed, setSpeed] = useState<number>(1);
  const shared = useMemo(() => unpackDrive(packed), [packed]);
  const playback = useMemo(() => (shared ? new Playback(runNetwork(shared.knobs, startOf(shared), true)) : null), [shared]);
  const line = useMemo(() => (playback ? lineOf(playback.run) : []), [playback]);
  useFrame((dt) => {
    playback?.forward(dt * speed);
    redraw();
  }, (playback?.playing ?? false) && onScreen);

  if (!shared || !playback) return damaged;
  const { corridor } = startOf(shared);
  const { outcome } = playback.run;
  const touched = playback.ended && outcome === "touched";
  return (
    <div ref={frame} className="mx-auto flex max-w-[760px] flex-col gap-4" data-teach="shared-run" data-teach-state={playback.playing ? "playing" : playback.ended ? "watched" : "waiting"}>
      {shared.sim !== SIM_VERSION && (
        <Message tone="warning">This run was recorded on another version of the simulator. The same network may drive a little differently on this one.</Message>
      )}
      <Stage
        title={shared.way === "clockwise" ? `${corridor.title}, clockwise` : corridor.title}
        status={playback.ended ? { tone: outcome === "round" ? "green" : "red", text: runChip(outcome, playback.length) } : { tone: "accent", text: `${playback.t.toFixed(2)} s` }}
        aspect={ASPECT.wide}
        aspectMobile={ASPECT.phone}
        controlColumns={1}
        readouts={
          <Lanes
            playback={playback}
            turn
            seek={(t) => {
              playback.pause();
              playback.seek(t);
              redraw();
            }}
          />
        }
        controls={
          <Buttons>
            <Button
              variant="primary"
              onClick={() => {
                if (playback.playing) playback.pause();
                else playback.play();
                redraw();
              }}
              data-teach-play
            >
              {playback.playing ? <Pause aria-hidden className="size-4" strokeWidth={2.5} /> : playback.ended ? <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4 fill-current" strokeWidth={2.5} />}
              {playback.playing ? "Pause" : playback.ended ? "Watch again" : "Play the run"}
            </Button>
            <Segmented size="sm" aria-label="Playback speed" value={String(speed)} onChange={(value) => setSpeed(Number(value))} options={SPEEDS.map((one) => ({ value: String(one), label: SPEED_NAMES[one] }))} />
          </Buttons>
        }
      >
        <CorridorPicture corridor={corridor} world={playback.run.world} label={`${corridor.title} seen from above, a network driving, ${playback.t.toFixed(1)} s into its run.`}>
          <FloorLine points={line} count={playback.index + 1} tone="accent" />
          <RoverAt pose={playback.pose} touching={touched} />
          {touched && <Bump at={playback.pose} world={playback.run.world} />}
        </CorridorPicture>
      </Stage>
    </div>
  );
}
