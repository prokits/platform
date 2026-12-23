# Setpoint video

An independent npm package. Run these commands in this folder. Keep every direct Remotion dependency pinned to the same exact version. Fonts load from Google through @remotion/google-fonts, so allow network access at render time.

```sh
npm ci
npx remotion browser ensure
npm run studio
npm run still -- sense-think-act 684 1100
npm run render -- sense-think-act
npm run render -- --all
npx tsc --noEmit
```

Stills print their temporary PNG paths. Rendering writes a poster JPEG and a silent, fast-start H.264 MP4 (yuv420p, CRF 18) to `../public/media/video/<slug>.*`. Only render your slug when others are working.

## Add a film

1. Create `src/videos/<slug>/composition.tsx` with lowercase letters, digits and hyphens. The folder name becomes the composition ID through Webpack discovery. Keep local art, logic and caption data together. Put external assets under `public/<slug>/` and access them with `staticFile()`. Keep the Next app independent.
2. Storyboard the beats in a comment with frame ranges before animating. Use a default export like this one. Frames start at zero. Choose a poster that shows the idea clearly.

```tsx
/* 0–53 Title, 54–299 experiment, 300–359 next step */
import { Sequence, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import { Scene, Card, Canvas, World, Rover, pose, simulate, show, Captions } from "../../kit";
import cues from "./captions.json";

const track = simulate(pose(.4, .75), [[80, 175, 1.5]], 360);
function Drive() {
  const f = useCurrentFrame();
  return <Scene>
    <Sequence durationInFrames={54} premountFor={30}><Card title="Drive straight" /></Sequence>
    <Canvas opacity={show(f,54,300)}>
      <World x={120} y={80} w={1680} h={750} scale={500}>
        <Rover p={track[f]} trail={track.slice(0,f+1)} />
      </World>
    </Canvas>
    <Captions cues={cues} />
    <Sequence from={300} premountFor={30}>
      <Card title="Both wheels turn together." next="Now try a turn." />
    </Sequence>
  </Scene>;
}
export default {component: Drive, durationInFrames:360, poster:145} satisfies Film;
```

3. Create `captions.json` with whole sentences in Remotion Caption format. Times are milliseconds from the beginning of the composition (frame × 1000 / 30).

```json
[{"text":"Equal wheel speeds keep you on course.","startMs":6100,"endMs":9800,"timestampMs":null,"confidence":null}]
```

4. Render stills before and after each important beat. Inspect actual images for collisions, contrast, cramped text and clipping, then adjust and render again. Check every caption at normal playback speed in the full export. Aim below 8 MB and verify a single 1920×1080 30 fps H.264 video stream with `ffprobe -hide_banner ../public/media/video/<slug>.mp4`.

## Shared kit

Import the following from `../../kit` inside a composition.

- `c` and `font` hold palette tokens and loaded title, body and code families.
- `ramp(f,a,b)` eases from zero to one. `out` and `move` are easing functions.
- `enter(f,start,n)` gives a quick ease-out. `show(f,start,end,n)` also fades out. `settle(f,start)` is a damped spring.
- `Scene` provides a white full frame with Figtree and 120 px padding for flow content.
- `Canvas` fills the frame with SVG, using pixels from the top left. Keep absolute artwork within x 120–1800 and y 64–860.
- `Logo` draws the Setpoint response curve. `Card` uses its local frame for the title, or the closing card when passed a next line.
- `Captions` displays the current JSON sentence at x 120, y 920 with a short rise and fade.
- `World` draws a clipped grid. Set its pixel rectangle and pixels per metre. Its children use metres from bottom left, with y up. Camera x and y are offsets in metres applied after zoom.
- `Wall` accepts a box [left, bottom, width, height] in metres. Set hatch for a solid obstacle.
- `Goal` draws a dashed pad. Animate done from 0 to 1 for success.
- `Rover` takes pose p and optional signed wheel speeds [left, right], trail points and bumper intensity. Wheel travel drives the tread marks.
- `Ghost` draws the estimated pose in violet. `Trail` draws a polyline with a 0–1 progress fraction.
- `Ray` casts from the front sensor through boxes. `Scan` sweeps a fan with adjustable spread in radians.
- `Arrow` connects a and b. `Dimension` measures horizontally between `x` and `to` at height `y`. Both support progress.
- `Label` centres upright SVG text inside the world or directly in Canvas. Use plain text or tspan children.
- `Plot` draws axes and a line through normalised points in Canvas. Animate progress to trace it.
- `Readout` formats a changing value with digits and unit in HTML. Pass a value computed from the current frame.
- `CodePanel` shows Python lines in IBM Plex Mono. Animate the zero-based active row or reveal characters by count.
- `pose(x,y,theta)` starts a rover. Heading is counterclockwise from +x in radians. `along` offsets a point and `range` raycasts boxes.
- `step(p,left,right,dt)` integrates signed rim velocities in m/s over seconds. The wheelbase is 0.14 m and body radius 0.09 m.
- `simulate(start,commands,frames)` precomputes deterministic poses. Each command is [start frame, end frame, metres, optional radians]. Distances and turns are totals, eased over the interval. Overlapping commands add. Handle contacts and sensing explicitly.

## Direction

Use 1920×1080 at 30 fps. Open with a 45–60 frame title and close with a 60 frame next step. Keep it silent and legible on a small player. One idea at a time. Show the rover trying something before naming the idea. Let failure be gently funny.

Use white space and course tokens. Cobalt marks the rover and controls, ink the real world, cyan sensing, violet estimates or predictions, orange commands, green success and red errors or collisions. Use Gabarito 700/800 titles, Figtree 500/600/700 text with tabular readouts, and IBM Plex Mono for code. Use at least 34 px everywhere and 44–52 px for captions.

Write one direct present-tense sentence per caption, about nine words or fewer. Use second person where natural. Hold at least 75 frames and allow time for two readings. Keep action above the left-aligned lower third. Avoid hype, exclamation marks, em dashes, all-caps labels and the words “simply”, “just” and “obviously”.

Derive all motion from useCurrentFrame with interpolate or spring and the kit helpers. No CSS transitions, animations or Tailwind animation classes. Use pure functions, no state carried across frames, and Remotion random with a stable seed for noise. Use small rises with fades or draw lines on, stagger by 2–4 frames, ease out on entry, ease in and out for moves, then hold. Avoid bouncy motion, scaling from zero and frequent camera moves. Skip gradients, glows, particles, drop shadows, stock footage, emoji, credits and watermarks.
