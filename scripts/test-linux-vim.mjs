// node --import ./scripts/ts-hooks.mjs scripts/test-linux-vim.mjs
import assert from "node:assert/strict";
import { DRILLS, cursor, press, vim } from "../content/filesystem/editors/vim.ts";
import { restore } from "../lab/harness.mjs";

const cases = [];
const add = (text, keys) => cases.push({ text, keys });
for (const { from, to, keys } of DRILLS) {
  const solved = keys.reduce(press, vim(from));
  assert.equal(solved.text, to);
  assert.equal(solved.mode, "Normal");
  add(from, keys);
}

let seed = 53417;
function pick(choices) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return choices[Math.floor((seed / 2 ** 32) * choices.length)];
}

const files = [
  "station_name = gull\nsensor_baud = 9600\nunits = imperial",
  "# daily export\nkeep_days = 30\ninterval_s = 10\n# backup",
  "gale_kn = 34\nunits = metric\napi_listen = 127.0.0.1:8080",
];
const moves = ["h", "j", "k", "l", "w", "b", "e", "0", "$", "gg", "G", ["ArrowLeft"], ["ArrowRight"], ["ArrowUp"], ["ArrowDown"]];
const move = () => [...pick(moves)];
const esc = ["Esc"];
for (let i = 0; i < 440; i++) {
  const file = pick(files);
  const prefix = Array.from({ length: pick([1, 2, 3, 6, 9]) }, move).flat();
  const value = pick(["35", "gull", "x", "70"]);
  const op = pick(["d", "y", "c"]);
  const range = pick([[op], move(), [..."gg"], ["G"], ["$"], ["w"], ["b"], ["e"]]);
  const change = [op, ...range, ...(op === "c" ? [...value, ...esc] : [])];
  const edit = pick([change, ["x"], [..."dd"], [pick(["i", "a", "o"]), ...value, ...esc]]);
  const sequence = pick([
    move(), [op], [pick(["i", "a", "o"]), ...value],
    [pick(["i", "a"]), ...value, "Backspace", "Enter", "z", "Esc"],
    change, change, [...edit, "u"], [...edit, "u", "Ctrl+R"],
    // The real Vim retains the previous buffer's last change across :enew.
    // Establish a change before using dot, even if the chosen operator is a yank.
    ["x", ...edit, ...move(), "."], [...edit, ...move(), ...move()],
    [..."yy", ...move(), pick(["p", "P"])],
    [..."yw", ...move(), pick(["p", "P"])],
    [..."dd", ...move(), pick(["p", "P"])],
    ["/", "=", "Enter", ...pick(["", "n", "nn", "nww"])],
  ]);
  add(file, [...prefix, ...sequence]);
}
for (const flags of ["", "g", "c", "gc"]) {
  for (const scope of ["", "%"]) {
    for (const newName of ["site", "gull-2"]) {
      const count = (scope ? 2 : 1) * (flags.includes("g") ? 2 : 1);
      const replies = flags.includes("c") ? Array.from({ length: count }, () => pick(["y", "n"])) : [];
      add("# gull gull\n# gull gull", [...`:${scope}s/gull/${newName}/${flags}`, "Enter", ...replies]);
    }
  }
}
for (const op of ["d", "c", "y"]) {
  add(files[0], [op, ..."/units", "Enter", ...(op === "c" ? ["#", "Esc"] : ["p"])]);
}
for (const undo of [["u"], ["u", "u"], ["u", "Ctrl+R"]]) {
  add("# gull gull\n# gull gull", [...":%s/gull/site/gc", "Enter", ..."yyyy", ...undo]);
}
add(files[0], [..."G:%s/=/is/g", "Enter", "u"]);
add(files[0], [..."ww:s/gull/desk/", "Enter", "u"]);
add(files[0], [..."wwcwdesk", "Esc", "j", "0", "w", "w", "."]);
add(files[1], [..."jd", "Esc", "gg", "G", "d", "g", "g"]);
add(files[2], [..."wwi", "ArrowRight", "0", "Esc"]);
add(files[1], [...":%s/=/is/gc", "Enter", "q"]);

// <Cmd> runs the probe without leaving Insert or operator-pending mode. A fresh buffer
// per sequence keeps undo local. 't' makes each change a typed undo block, not a mapping.
const special = { Esc: "Esc", Enter: "CR", Backspace: "BS", "Ctrl+R": "C-R", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right" };
const input = cases.map(({ text, keys }) => [
  text.split("\n"),
  keys.map((key) => special[key] ? `\\<${special[key]}>` : key).join(""),
]);
const script = String.raw`
set nomore backspace=indent,eol,start
let results = []
function! Record()
  call add(g:results, [join(getline(1,'$'), "\n"), line('.'), col('.'), mode(1)])
endfunction
noremap <F12> <Cmd>call Record()<CR>
inoremap <F12> <Cmd>call Record()<CR>
for [lines, keys] in json_decode(readfile('cases')[0])
  enew!
  setlocal undolevels=-1
  call setline(1, lines)
  setlocal undolevels=1000
  call cursor(1, 1)
  let before = len(results)
  call feedkeys(eval('"' . keys . '"') . "\<F12>\<Esc>", 'xt')
  if len(results) != before + 1
    throw 'Lost probe at case ' . before . ': ' . keys
  endif
endfor
call writefile(map(results, 'json_encode(v:val)'), 'results')
qa!
`;

const m = await restore();
try {
  const output = await m.ask(`dir=$(mktemp -d) && cd "$dir" || exit 1
cat > cases
cat > test.vim <<'VIM'
${script}
VIM
TERM=xterm vim -N -u NONE -n -i NONE -S test.vim </dev/null >log 2>&1 || { tail -c 800 log; exit 1; }
cat results`, { input: JSON.stringify(input), seconds: 120 });
  const actual = output.trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(actual.length, cases.length);
  let errors = 0;
  cases.forEach(({ text, keys }, i) => {
    const state = keys.reduce(press, vim(text));
    const { line, column } = cursor(state);
    const predicted = [state.text, line, column, state.mode === "Insert" ? "i" : state.pending ? "no" : "n"];
    if (JSON.stringify(predicted) !== JSON.stringify(actual[i])) {
      errors++;
      console.error({ i, text, keys, predicted, vim: actual[i] });
    }
  });
  assert.equal(errors, 0, "differences from Vim on gull");
  console.log(`${cases.length} sequences agree with Vim on gull: text, line, column and mode.`);
} finally {
  await m.stop();
}
