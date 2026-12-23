import { resolveScene } from "@/lib/python/scenes";
import type { RoverScene, SceneInput } from "@/lib/python/types";

/**
 * Turn a widget's `scene` prop into a complete rover scene: the name of a room, or an object that starts
 * from `base` and changes parts of it. The same format, and the same rooms, as the code lab.
 * Throws a SceneError with a message meant for the lesson's author when the input cannot work.
 */
export function roverScene(input: SceneInput | undefined): RoverScene {
  return resolveScene("rover", input) as RoverScene;
}

/**
 * A stable identity for a `scene` prop. Lesson files pass scenes as literals, which are new objects on every
 * render, so widgets resolve the scene once per distinct value: `useMemo(() => roverScene(scene), [sceneKey(scene)])`.
 */
export function sceneKey(input: SceneInput | undefined): string {
  return typeof input === "string" ? input : JSON.stringify(input ?? null);
}
