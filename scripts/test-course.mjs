/**
 * Tests for the parts of the course shell that read lesson files as text (src/lib/course/lab-steps.ts).
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-course.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { labStepsIn } = await import("@/lib/course/lab-steps");

test("each code lab is found in the step that holds it, counting from 0", () => {
  const source = `
<Lesson>
<Step>
Watch it drive.
</Step>
<Step>
## Your turn
<CodeLab
  id="first-program-park"
  kind="rover"
  starter={\`
    robot.wheels(0.5, 0.5)
    sleep(1)
  \`}
/>
</Step>
<Step>
<CodeLab id='first-program-b' kind="rover" />
<CodeLab kind="rover" id={"first-program-c"} />
</Step>
</Lesson>`;
  assert.deepEqual(labStepsIn(source), { "first-program-park": 1, "first-program-b": 2, "first-program-c": 2 });
});

test("a lab with no id, a lab in a fenced example and an id that belongs to something else are left out", () => {
  const source = `
<Step>
\`\`\`mdx
<CodeLab id="only-an-example" kind="rover" />
\`\`\`
<CodeLab kind="rover" starter="robot.stop()" />
</Step>
<Step>
<Figure id="not-a-lab" src="/x.webp" />
<CodeLab id="real" kind="rover" />
</Step>`;
  assert.deepEqual(labStepsIn(source), { real: 1 });
});

test("when two labs share an id the first one wins, and a lab before any step is ignored", () => {
  const source = `<CodeLab id="stray" />\n<Step>\n<CodeLab id="twice" />\n</Step>\n<Step>\n<CodeLab id="twice" />\n</Step>`;
  assert.deepEqual(labStepsIn(source), { twice: 0 });
});
