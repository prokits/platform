// node --import ./scripts/ts-hooks.mjs scripts/test-linux-grep.mjs
import assert from "node:assert/strict";
import { restore } from "../lab/harness.mjs";
import { explain, grepInput, grepQuery, readMatches } from "@/components/linux/room/grep";

const guest = await restore();
try {
  const search = async (pattern, syntax = "extended", lines, file) =>
    readMatches(await guest.ask(grepQuery, { input: grepInput(pattern, syntax, "$3 >= 34", file, lines) }));
  const naive = await search("34");
  assert.equal(naive.rows.filter((row) => row.wanted && !row.matched).length, 2);
  assert.equal(naive.rows.filter((row) => !row.wanted && row.matched).length, 1);
  const pattern = String.raw`^[^,]*,[^,]*,(3[4-9]|[4-9][0-9])\.`;
  const exact = await search(pattern);
  assert.equal(exact.count, 4293);
  assert.ok(exact.rows.every((row) => row.matched === row.wanted));
  const basic = await search(pattern, "basic");
  assert.ok(basic.rows.every((row) => !row.matched));
  assert.deepEqual(
    (await search("é|x", "extended", ["Ça éx:é", "ééx"])).rows.map((row) => row.parts),
    [
      ["Ça ", "é", "", "x", ":", "é", ""],
      ["", "é", "", "é", "", "x", ""],
    ],
  );
  const anchored = await search("^", "basic", undefined, "2026-12-08.csv");
  assert.equal(anchored.rows.length, 8);
  assert.equal(anchored.rows[0].wanted, false);
  assert.ok(anchored.rows.every((row) => row.matched && row.parts.length === 1));
  await assert.rejects(search("^$", "extended", []), /no lines to search/);
  const blanks = await search("^$", "extended", ["", "x", "", ""]);
  assert.deepEqual(blanks.rows.map((row) => row.matched), [true, false, true, true]);
  await assert.rejects(search("["), /grep: /);
  assert.deepEqual(
    explain(String.raw`^[3-9]\.`, "extended").map((p) => p.meaning),
    ["beginning of the line", "one digit from 3 to 9", "a real full stop"],
  );
  console.log("GNU grep, awk, byte offsets, empty matches and syntax errors passed.");
} finally {
  await guest.stop();
}
