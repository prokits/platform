# Setpoint design system

Read this before writing any UI. It is short on purpose. Everything here is a rule, not a suggestion.

## The idea

Setpoint should feel like the best kind of course: bright, friendly and confident, never childish and never a
SaaS dashboard. The page is white daylight. Ink is near-black. One cobalt blue marks the thing you act on.
Anything you can press sits on a solid edge and pushes down when pressed, so the interface feels like
something you handle rather than something you read. Colour beyond the blue always means something: green is
progress and right answers, and the hues tie what is drawn on a stage to its controls and readouts.
The interactive stage is the one loud thing on any screen. Everything around it stays quiet.

The course is designed light-first. A dark theme exists for people who switch to it; it is not the default.

## Colour: tokens only

Tailwind's stock palette has been removed. `bg-blue-500`, `text-gray-600`, `bg-white/10` etc. **do not exist** and will
silently produce no style. Never write a hex, rgb() or hsl() colour in a component. Use these classes (they follow
light and dark theme automatically), with any Tailwind prefix (`bg-`, `text-`, `border-`, `fill-`, `stroke-`, `ring-`, `outline-`):

| Token | Use |
| --- | --- |
| `bg` | page background |
| `surface` | panels and cards that sit on the page |
| `sunken` | recessed areas: the stage, tracks, inline code, hovered ghost buttons |
| `raised` | things that float above a surface: thumbs, popovers, selected segments |
| `ink` `ink-2` `ink-3` `ink-4` | text and strokes, from primary to disabled. `ink-4` is too faint for text you need to read |
| `line` `line-strong` | hairline borders (default / emphasised) |
| `accent` `accent-hover` `accent-press` `accent-edge` `accent-soft` | the cobalt blue. As a fill it takes `text-on-accent` (white). It also works as text and as a stroke. `accent-soft` is the tint behind a selected thing |
| `mark` | translucent highlighter yellow, behind text |
| `red` `green` `blue` `violet` `cyan` `orange` (+ `-soft` versions for tinted backgrounds) | meaning-carrying colour in diagrams and data. All pass contrast as text on `bg`/`surface` |
| `yellow` `pink` (+ `-soft`) | fills and strokes only (chapter colours, illustration). Too light for text |
| `axis-x` `axis-y` `axis-z` | aliases of red / green / blue. **x is red, y is green, z is blue. Always.** |
| `grid` `grid-strong` | stage grid lines (minor / major) |

Colour semantics used across the course (keep them consistent so learners build a visual vocabulary):

- **accent blue** = the thing you control or should look at now: the robot body, the active handle, the primary action.
- **red / green / blue** = x / y / z axes and things aligned with them. Also: green = correct / goal reached / progress, red = wrong / collision.
- **cyan** = sensing: sensor rays, measurements, lidar points.
- **violet** = the robot's belief or estimate (odometry, filtered values, predicted path) as opposed to ground truth.
- **orange** = commands and control effort (motor command, controller output), and warnings.
- **ink** = ground truth, structure, the world.

In canvas or three.js code, where classes do not reach, read the live values with `useTokens()` from
`@/components/stage` (it re-resolves when the theme changes). Do not hardcode.

Both themes must look right. Check your work in light **and** dark (`node scripts/shot.mjs <path> out.png --dark`).

## Type

Figtree for reading and controls. Gabarito, a heavy geometric face drawn for a learning platform, for titles
(`display` for big titles, `display-sm` for section titles; both set the family, weight and tracking, so only add a size).
IBM Plex Mono is for code only.

- Text is confident, not thin: labels and controls are `font-semibold` or `font-bold`, questions are `font-bold`, body is regular.
- Sentence case everywhere. **No all-caps labels**, no letter-spaced eyebrow text above headings.
- Numbers that change in place get the `tabular` class so they do not jitter. Do not use the mono font for readouts.
- No "A · B · C" middle-dot strings, no "→" glued to link or button text, no "Label — fragment" constructions.
- Body copy maxes out around 68 characters per line.
- Key terms, the first time they are defined, get the highlighter: `<Term>`.

## Shape and depth

Shapes are soft and generous. Radius follows hierarchy: `rounded-xs` (6) marks and chips, `rounded-sm`/`rounded-md` (8/12)
controls, `rounded-lg` (16) panels and answer options, `rounded-xl` (20) stages, `rounded-2xl` (28) hero panels.
Small round things (status chips, icon badges) are `rounded-full`. Do not put the same radius on everything.

**Pressable surfaces have an edge.** Buttons and answer options use the `pressable` utility: a solid edge under the
element that the face presses down onto. Set its colour with `[--edge:var(--token)]` and its depth with
`[--edge-depth:3px]`. Use `Button` rather than rebuilding this. Things you cannot press never get an edge.

Structure comes from 2 px borders in `line` (`border-2 border-line`) on the containers that matter (stages, options,
figures), from tinted panels (`bg-sunken`, or a `-soft` colour for asides), and from white space. Thin `border border-line`
hairlines are for dividers inside a container. No soft drop shadows: only things that genuinely float (popovers, tooltips)
get `shadow-pop`. Do not chop content into rows of identical cards.

No decorative gradients, glows, blurs or glass. No emoji as icons. Icons come from `lucide-react`, stroke width 2 to 2.5
so they match the weight of the type, and never stand in for a label on a primary action.

## Motion (short version of the house rules)

- Ask first whether it should animate at all. Things triggered by the keyboard or seen hundreds of times a session do not animate.
- Animate `transform` and `opacity` only. Never `transition: all`. Name the properties.
- Entering and exiting things use `ease-out` (`ease-(--ease-out)` or the `ease-out` utility); things moving on screen use `--ease-in-out`. Never `ease-in`.
- UI transitions run 120–250 ms. Only the arrival of a new lesson step and the occasional celebration may run longer.
- Nothing enters from `scale(0)`. Start at `scale(0.96)` with opacity 0. Popovers scale from their trigger.
- Every pressable thing answers a press: edged surfaces push down (`pressable`), flat ones use `active:scale-[0.97]`.
- Hover effects only where there is a hover-capable pointer (Tailwind's `hover:` already does this).
- Respect `prefers-reduced-motion`: keep fades, drop movement. For simulations, reduced motion does **not** mean freezing the physics, since that is content, but decorative easing and camera moves go away.
- Simulation and drag interactions must follow the pointer 1:1 with no easing lag. Springs are for decorative follow-through only.

## Copy

Plain, direct, second person, present tense. Say what something is or does. Buttons say exactly what happens
("Run code", "Check answer", "Connect robot"), and the same action keeps the same name everywhere.
Errors explain what happened and what to do next; they do not apologise. No exclamation marks, no hype.

## Components you already have

| Import | What |
| --- | --- |
| `@/components/ui/button` | `Button` (`variant`: primary, secondary, ghost, ink, danger; `size`: sm, md, lg), `IconButton` (needs `label`), `buttonClass()` for links |
| `@/components/ui/slider` | `Slider`: a labelled slider with a live readout (`label`, `unit`, `decimals`, `tone`, `origin`) |
| `@/components/ui/segmented` | `Segmented`: pick one of a few modes |
| `@/components/ui/switch` | `Switch`: labelled on/off |
| `@/components/ui/tooltip` | `Tooltip`, `TooltipProvider` |
| `@/components/ui/kbd` | `Kbd` |
| `@/lib/cn` | `cn()` to join class names |
| `@/lib/math/vec` | vectors, angles, `clamp`, `lerp`, `fmt()` for readouts |
| `@/lib/sim` | the simulation core: differential drive, worlds and sensors, `Rover`, planar arm FK/IK, `Pid`, `Motor` |

For anything that needs accessibility behaviour (dialogs, popovers, menus, tabs), build on `radix-ui` primitives and style them with tokens.

## Checklist before you call UI done

- Looks right in light (the default) and in dark, at 1280 px wide and at 390 px wide.
- Keyboard: everything reachable, focus ring visible, no trap.
- No hardcoded colours, no stock Tailwind palette classes, no all-caps labels, no decorative gradients or shadows.
- Changing numbers use `tabular`. Pressables respond to press.
