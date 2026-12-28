// node --import ./scripts/ts-hooks.mjs scripts/test-linux-expansion.mjs
import assert from "node:assert/strict";
import { restore } from "../lab/harness.mjs";
import { expansion } from "@/components/linux/room/expansion";
import { quotingQuery, readDirectory } from "@/components/linux/room/quoting";

const vars = {
  f: "gust log.csv", n: "3", x: "red blue", y: " green ", empty: "", star: "*", tilde: "~",
  quotes: '"gust log.csv"', leading: " a", trailing: "b ", path: "/a/b/archive.tar.gz", tabs: "a\tb\nc",
};
const files = { "-rf": "", "a.csv": "wind\nrain\n\n", "gust log.csv": "north west\n", ".hidden": "", "B.csv": "", "c.txt": "" };
const lines = [
  "wc -l $f", 'wc -l "$f"', "rm *", "rm -- *", "rm ./*", "echo {1..$n}", "echo {1..3}",
  "echo '$star' \"$star\" $star", "echo $tilde $quotes", 'echo "$x"$y', "echo a${leading}${trailing}b",
  'echo "$empty" $empty a${empty}b', "echo *.nothing .* [a-c]* ?.csv", "echo {a,b}$x",
  "echo start{a,{b,c}}end {a,b}{1,2}", "echo {5..1} {a..e} {01..05..2} {c..a}", "echo gust\\ log.csv",
  "echo ~ ~/bin '~' \"~\" \\~", 'echo "\\q\\$x" \\* "*".csv', "echo {,a} {a,} {,} x{,y}",
  "echo ${f} ${f%.*} ${#f} ${path##*/} ${path%/*}", 'echo "${empty:-two words}" ${unset:-$x} ${empty:-*.csv}',
  "echo $((n + 2 * (5 - 1))) $(( -7 / 3 )) $(( $n % 2 ))", 'echo "$(echo "$x")" $(echo a b)',
  "echo $(date +%F) $(ls)", 'echo "$(ls)"', 'echo "$(cat a.csv)" $(cat "$f")', "echo $(cat .hidden)",
  "echo $(echo *.csv)", "echo $(echo $(echo $x))", "echo a${tabs}b", "echo $x$y", "echo a''b '' \"\"",
  'echo "$trailing"$leading "$empty"$leading $trailing"$empty"', "echo [^B]* [.]hidden .h*", "echo g*'csv'",
  'echo "$quotes" "$tilde" "$tabs"', "echo {a,b{1..3}}{c,d}", "echo {x,y}\\ z", "echo $x{a,b}",
  "echo ${x:-not used} ${missing:-a b} ${unset:-$f}", "echo \"$f\".bak $f.bak", "echo 'a|b' \\; '#'",
  'echo ${unset:-""} ${unset:-"a b"} "${unset:-~}" ${unset:-~}', 'echo "${unset:-\'a b\'}" ${unset:-\'a b\'}',
  'echo a=~ a=~/bin ~"/bin" $((2**3**2)) "$(echo -n hi)"', 'echo ${f%"*.csv"} "$((n**2))" $((${n} + 2))',
];
const atoms = [
  "plain", "a", "-", "1", "''", '""', "'a b'", "'$x'", '"*.csv"', "\\ ", "\\$", "\\*", "\\\"", "\\\\",
  "$x", "$y", "$f", "$star", "$tilde", "$quotes", "$empty", "$leading", "$trailing", "$tabs", "$missing",
  '"$x"', '"$f"', '"$empty"', '"$star"', '"$y"', "${f%.*}", "${#x}", "${missing:-a b}", "${path##*/}",
  "$((n*2-1))", "$(echo a b)", '"$(echo c d)"', "{a,b}", "{1..3}", "{3..1}", "{x,{y,z}}", "{1..$n}",
  "*.csv", "?", "*", ".*", "[ab]*", "?.txt", "*.nothing",
];
let seed = 71029;
const pick = (items) => items[(seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % items.length];
const word = () => Array.from({ length: pick([1, 1, 2, 2, 3]) }, () => pick(atoms)).join("");
for (let i = 0; i < 450; i++) lines.push(`echo ${word()} ${word()} ${word()}`);

for (const line of ["a; b", "a|b", "a>b", "a &", "echo `date`", "echo !x", "a=$(ls)", "echo $(pwd)",
  "echo $((n++))", "echo ${x:=bad}", "echo {1..999999}", "echo {1..100}{1..100}", "echo *.csv/*", 'echo "a']) {
  assert.ok(expansion(line, vars, files).error, line);
}
assert.equal(expansion('wc -l "$f"').result.keptSpace, true);
for (const line of ["wc -l $f", "rm *", "echo $star", "echo 'gust log.csv'", 'echo "$empty a"', 'echo "$star"'])
  assert.equal(expansion(line, vars, files).result.keptSpace, false, line);
assert.deepEqual(expansion("echo {1..$n}").result.steps.filter((s) => s.changed).map((s) => s.stage), ["Split the line", "Insert values"]);
assert.deepEqual(expansion("rm *").result.args, ["rm", "a.csv", "gust log.csv", "-rf"]);

// Only the fixed fixtures and the generated grammar reach this Bash. The
// command name is an argument to printf, even for the lesson's rm example.
const quote = (text) => "'" + text.replaceAll("'", "'\\''") + "'";
const setup = [
  'set -e', 'cd "$(mktemp -d)"', '[[ $(id -un) == learner ]]',
  ...Object.entries(vars).map(([key, value]) => `${key}=${quote(value)}`),
  ...Object.entries(files).map(([name, text]) => `printf %s ${quote(text)} > ${quote(name)}`),
].join("\n");
const guest = await restore();
try {
  const folder = (await guest.ask("runuser -u learner -- mktemp -d")).trim();
  await guest.ask(`runuser -u learner -- bash -s`, {
    input: `cd ${quote(folder)}; touch -- -rf 'gust log.csv'; echo wind >a.csv; ln -s a.csv .link\n`,
  });
  const directory = readDirectory(await guest.ask(quotingQuery.replace("/home/learner/quoting", folder)));
  assert.deepEqual(expansion('echo * "$(cat a.csv)"', vars, directory).result.args, ["echo", "a.csv", "gust log.csv", "-rf", "wind"]);
  assert.ok(expansion("echo $(cat .link)", vars, directory).error);
  for (let i = 0; i < lines.length; i += 100) {
    const batch = lines.slice(i, i + 100);
    const input = [setup, ...batch.map((line) => `printf '%s\\0' ${line}; printf '\\036'`), ""].join("\n");
    const output = await guest.ask("runuser -u learner -- env LC_ALL=en_US.UTF-8 bash -s", { input, seconds: 90 });
    const rows = output.split("\x1e");
    assert.equal(rows.pop(), "");
    assert.equal(rows.length, batch.length);
    batch.forEach((line, j) => {
      const { result, error } = expansion(line, vars, files);
      assert.ok(result, `${line}: ${error}`);
      assert.deepEqual(result.args, rows[j].split("\0").slice(0, -1), line);
    });
  }
  console.log(`${lines.length} lines match Bash argument by argument on gull.`);
} finally {
  await guest.stop();
}
