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

/* ---- terminal sessions in lesson text (src/components/lesson/console.ts) --------------------------------------- */

const { commandsOf, readConsole } = await import("@/components/lesson/console");
const copied = (code) => commandsOf(readConsole(code));

test("a console block: prompts, commands and output are told apart, and only the commands are copied", () => {
  const lines = readConsole("learner@gull:/etc$ ls -l hosts\n-rw-r--r-- 1 root root 61 hosts\nroot@gull:~# id -u\n0");
  assert.deepEqual(lines[0], { kind: "command", who: "learner@gull:", path: "/etc", sign: "$", text: "ls -l hosts" });
  assert.deepEqual(lines.map((line) => line.kind), ["command", "output", "command", "output"]);
  assert.equal(commandsOf(lines), "ls -l hosts\nid -u");
});

test("a command with $, # or > in it is kept whole, and an empty prompt copies nothing", () => {
  assert.equal(copied('learner@gull:~$ echo "$HOME" > a # note\nlearner@gull:~$ '), 'echo "$HOME" > a # note');
  assert.equal(copied("learner@gull:~$"), "");
  assert.equal(copied("/ # hostname\nbox"), "hostname");
  assert.equal(copied("bash-5.2$ pwd\n/"), "pwd");
});

test("a line that starts with > goes on with a command only when that command is not finished", () => {
  assert.equal(copied("learner@gull:~$ cat <<'EOF' > a\n> one\n> \n> EOF\n> printed\nlearner@gull:~$ cat a"), "cat <<'EOF' > a\none\n\nEOF\ncat a");
  assert.equal(copied("learner@gull:~$ grep gale log | \\\n> sort\n> quoted mail"), "grep gale log | \\\nsort");
  assert.equal(copied("learner@gull:~$ for f in *\n> do echo $f\n> done\na\n> b"), "for f in *\ndo echo $f\ndone");
  assert.equal(copied("learner@gull:~$ diff a b\n1c1\n< x\n---\n> y"), "diff a b");
});
