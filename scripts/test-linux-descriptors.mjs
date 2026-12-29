// node --import ./scripts/ts-hooks.mjs scripts/test-linux-descriptors.mjs
import assert from "node:assert/strict";
import { restore } from "../lab/harness.mjs";
import { choices, exampleCommand, pipe, redirects, runInput, runQuery, readRun, liveQuery, table } from "@/components/linux/room/descriptors";

// Check every order, including repeated file opens and both copy directions.
// Generate the Bash syntax independently from the model. The probes are
// builtins so /proc/self is the command itself, even inside a pipeline.
const cases = [[]];
for (let n = 1; n <= 4; n++) {
  for (const prev of cases.filter((p) => p.length === n - 1)) for (const piece of choices) cases.push([...prev, piece]);
}
const unique = new Map();
for (const pieces of cases) {
  const syntax = pieces.filter((p) => p !== pipe).join(" ") + (pieces.includes(pipe) ? " | :" : "");
  if (!unique.has(syntax)) unique.set(syntax, []);
  unique.get(syntax).push(pieces);
}
const guest = await restore();
try {
  const body = `
exec 3>&1
dir=$(mktemp -d) || exit 1
trap 'rm -rf -- "$dir"' EXIT
cd "$dir"
touch in.txt tty
exec 1>tty 2>&1
probe() {
  for i in 0 1 2; do
    fd=/proc/self/fd/$i
    if [[ -p $fd ]]; then printf 'pipe ' >&3
    elif [[ $fd -ef tty ]]; then printf 'tty ' >&3
    elif [[ $fd -ef in.txt ]]; then printf 'in ' >&3
    elif [[ $fd -ef out.txt ]]; then printf 'out ' >&3
    elif [[ $fd -ef err.txt ]]; then printf 'err ' >&3
    else printf 'unknown ' >&3; fi
  done
  [[ -s out.txt ]] && echo kept >&3 || echo empty >&3
}
`;
  const queries = [...unique.keys()];
  const target = { tty: "Terminal", pipe, in: "in.txt", out: "out.txt", err: "err.txt" };
  for (let i = 0; i < queries.length; i += 160) {
    const batch = queries.slice(i, i + 160);
    const input = body + batch.map((s) => "echo old > out.txt; probe <tty " + s).join("\n") + "\n";
    const output = await guest.ask("runuser -u learner -- bash -s", { input, seconds: 90 });
    const rows = output.trim().split("\n");
    assert.equal(rows.length, batch.length, rows[0]);
    batch.forEach((query, j) => {
      const words = rows[j].split(" ");
      for (const pieces of unique.get(query)) {
        const last = redirects(pieces).at(-1);
        assert.deepEqual(
          last.fds,
          words.slice(0, 3).map((k) => target[k]),
          JSON.stringify(pieces),
        );
        assert.equal(last.emptied, words[3] === "empty", query);
      }
    });
  }
  console.log(cases.length, "orders verified against Bash on gull.");
  for (const pieces of [["> out.txt", "2>&1"], ["2>&1", "> out.txt"], [pipe], ["2> err.txt", ">> out.txt", "< in.txt"]]) {
    const result = readRun(await guest.ask(runQuery, { input: runInput(exampleCommand, pieces) }));
    console.log(pieces, result);
    assert.match(result.files[redirects(pieces).at(-1).fds[2] === "Terminal" ? "screen" : redirects(pieces).at(-1).fds[2]], /staton/);
  }
  for (const pid of ["shell", "station-collect"]) {
    const info = table(await guest.ask(liveQuery, { input: pid + "\0" }));
    assert.ok(info.rows.length);
    console.log(info);
  }
} finally {
  await guest.stop();
}
