import { COURSE_SCENES } from "@/lib/python/course-scenes";
import { resolveScene } from "@/lib/python/scenes";
import type { RoverScene, SceneInput } from "@/lib/python/types";
import type { World } from "@/lib/sim";

/**
 * Turn a widget's `scene` prop into a complete rover scene: the name of a room, or an object that starts
 * from `base` and changes parts of it. The same format the code lab takes, plus the course's own rooms.
 * Throws a SceneError with a message meant for the lesson's author when the input cannot work.
 */
export function roverScene(input: SceneInput | undefined): RoverScene {
  if (typeof input === "string" && COURSE_SCENES[input]) return COURSE_SCENES[input];
  if (input && typeof input === "object") {
    const { base, ...rest } = input as { base?: string; world?: Partial<World> } & Record<string, unknown>;
    const from = base ? COURSE_SCENES[base] : undefined;
    if (from) {
      const { title, view, grid, rover, scanner, noise } = from;
      const merged = { title, view, grid, rover, scanner, noise, ...rest, world: { ...from.world, ...(rest.world ?? {}) } } as SceneInput;
      const scene = resolveScene("rover", merged) as RoverScene;
      // Changing a named room keeps its name unless the author gave a new one.
      return rest.title === undefined ? { ...scene, title: from.title } : scene;
    }
  }
  return resolveScene("rover", input) as RoverScene;
}

/**
 * A stable identity for a `scene` prop. Lesson files pass scenes as literals, which are new objects on every
 * render, so widgets resolve the scene once per distinct value: `useMemo(() => roverScene(scene), [sceneKey(scene)])`.
 */
export function sceneKey(input: SceneInput | undefined): string {
  return typeof input === "string" ? input : JSON.stringify(input ?? null);
}
