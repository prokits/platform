# Chapter 4: Text processing

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the seven items of `text-processing`. Read with [linux-lab.md](../../../authoring/linux-lab.md), [guidelines.md](../guidelines.md),
[facts.md](../facts.md) and the finished lessons of chapters 1 and 3. Titles, summaries and minutes are in `content/linux-course.ts`.

**The data.** `/var/lib/station/readings/`: `time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag`, a line every ten
seconds, about 252,000 lines in the daily files and 3.1 million in the compressed months. Real commands on all the daily
files take a quarter of a second here, so work on the real thing. Known truths (check them on the machine): gales on 8
December (12:58:50 to 22:20:40, 3,192 lines) and in the night of 19 to 20 December (1,101 lines, two dates); no readings
on 12 December from 13:00 to 16:00; short gaps at about 03:00 each night from the 26th (the backup, a thread that chapters
8 and 15 pull); strongest gust 59.4 knots on 8 December at 16:54:00; 803 `retry` lines. The files are the same for every
learner, except today's, which grows.

Every item asks a question about the station whose answer matters to somebody, and gets it from the data. The commands
come second.

## 4.1 Reading and searching text (`reading-and-searching`, lab, 14 min)

- **Opens on** 8,640 lines going by. `Ctrl+C`. Then `less`: `/`, `n`, `g`, `G`, `F` (follow, `Ctrl+C` to stop), `-S` for long lines. `head`, `tail`, `tail -n +2` (from line 2: drop the header), `tail -f` on today's file and watch a line arrive every ten seconds. `wc -l`. `zcat` and `zless` for the months.
- **`grep`.** `-c`, `-n`, `-v`, `-i`, `-h`, `-H`, `-l`, `-r`, `-A`/`-B`/`-C`, `-m`, `-F`. What it prints with one file and with several, and why. Its exit status: 0 found, 1 not found, 2 trouble. The trap: `grep 34` also finds 34 in a pressure, a direction and a time. A search on text is not a search on a column (4.4 to 4.6 fix that).
- **History:** `grep` is `g/re/p`, written in 1973 (facts). One note.
- **Task** (labs.md 4.1): `~/gales.txt` with every `gale` line of the daily files in time order and nothing else (so `-h`, or the file names get in). `MachineAnswer`s, for example the first gale of 20 December.

## 4.2 Standard streams and redirection (`streams-and-redirection`, lesson, 15 min)

- **Opens on** an error message that appears on the screen although the output was sent to a file.
- **Descriptors.** 0, 1, 2 are entries in the process's table of open files; the shell sets them before the program starts, and the program does not know. `ls -l /proc/self/fd > ~/fds.txt` and look inside: 1 points at the file it is printed in. `strace -f -e trace=openat,dup2,execve bash -c 'ls > /tmp/x'` shows the shell doing it.
- **`>`, `>>`, `<`, `2>`, `2>&1`, `&>`.** `2>&1` means "make 2 a copy of what 1 is **now**", so the order matters: `cmd > f 2>&1` and `cmd 2>&1 > f`. This is the lesson's twist, and the question everybody gets wrong. Also: the shell opens and empties the file before the program runs, so `sort f > f` leaves nothing; and `sudo echo x > /etc/f` fails, because the shell does the opening (`| sudo tee`).
- **Why two streams?** (facts: diagnostics after the phototypesetter wasted paper, if facts.md has it.)
- **Interactive `<FdTable>`** (shared: `src/components/linux/fd-table.tsx`; used again in 7.6 and 17.3). Builds a command from pieces (`> f`, `2> f`, `2>&1`, `>> f`, `< f`, in any order), shows the table after each step the shell takes, from left to right, then runs it on the machine and shows what really landed in the file and on the screen. It can also show the live table of a process on the machine. The model is compared with the real shell by a test.
- **Task:** split one command's results and errors into two files, and a third file with both in the order they came.

## 4.3 Pipes and pipelines (`pipes`, lesson, 15 min)

- **Opens on** a question that no single command answers: how many readings did we lose on 12 December, or the first three gales.
- **The mechanism.** `pipe()` gives two descriptors; the shell starts both programs at once and connects 1 to 0. They run at the same time: `sleep 3 | echo now`. The kernel's buffer is 64 KiB: a writer waits when it is full, a reader when it is empty. `ls -l /proc/$$/fd` inside a pipeline shows `pipe:[…]`. Prove the 64 KiB on the machine.
- **`<PipelineView>`** runs the learner's own pipeline and replays it. Video V5 (`/media/video/linux-pipeline.mp4`) fits after they have run one.
- **SIGPIPE.** `yes | head -n 1` ends. `${PIPESTATUS[@]}` shows 141, which is 128 + 13. The exit status of a pipeline is the last command's, so an error in the middle goes unseen; `set -o pipefail` is 7.5.
- Errors do not go down the pipe: `2>&1 |`. `tee` to look at the middle. `xargs` in one careful example (`find … -print0 | xargs -0`), and why it is needed: some programs take arguments and do not read their input.
- **Buffering:** `tail -f FILE | grep gale | cut -d, -f1` shows nothing for a long time, because `grep` saves up 4 KiB when it does not write to a terminal; `--line-buffered`. Test it here first.
- **History:** McIlroy's 1964 memo ("screw together like garden hose") and the night in 1973 (facts). The article 2.1 tells it; here one short note.
- **Task:** a one-line pipeline saved as a file, whose output the check compares with its own answer.

## 4.4 Regular expressions (`regular-expressions`, lab, 15 min)

- **Opens on** "every reading with a gust of 34 knots or more", which `grep 34` gets wrong twice: it finds too much, and it misses 41.
- **`<RegexLab>`** (shared: `src/components/linux/regex-lab.tsx`; used again in 4.6) tries a pattern on real lines from the machine with the real `grep`, marks what matched and lists what should have matched and did not, and the other way round. Basic or extended is a switch.
- **The pieces, each for a reason in this data:** a literal, `.`, and `\.` (why `59.4` also matches `5914`), `[3-9][0-9]`, `^` and `$`, `*`, `+`, `?`, `{2}`, `( | )`, `[^,]*,` to walk over a column. "Leftmost, then longest": what `grep -o` prints. Basic and extended syntax, and which programs use which. `-w`, `-x`. Shell wildcards are a different language that looks similar: `*` means something else; quote the pattern.
- **The honest end:** a number range in a regular expression is a clumsy thing (`3[4-9]|[4-9][0-9]`), and the next lessons do it with `awk -F, '$3 >= 34'`. Knowing when to stop is part of the skill.
- **Mechanism, folded away:** Thompson's 1968 paper and matching in one pass (facts); why some other engines can take forever on `(a+)+$`.
- **Task** (labs.md 4.4): the pattern in `~/gust-pattern.txt`, used with `grep -E -f` over the daily files, selects exactly the lines with a gust of 34.0 or more.

## 4.5 Sorting, columns and counting (`sort-cut-uniq`, lab, 14 min)

- **Opens on** "which hours have the most gale readings?" answered by five commands, each added to the one before while the learner looks at what comes out.
- **`cut`** (`-d,`, `-f`, `-c`), **`sort`** (`-t,`, `-k3,3`, `-n`, `-r`, `-u`, `-V`), **`uniq -c`** (only neighbours: sort first), **`tr`**, **`paste`**, **`column -t -s,`**, **`comm`** and **`join`** in a sentence each.
- **Traps shown on the machine:** `sort` without `-n` puts 9.8 after 12.1; `-k3` means "from field 3 to the end of the line"; the locale changes the order (`LC_ALL=C sort`); the header line sorted into the middle.
- **Task** (labs.md 4.5): `~/daily-max-gust.csv`, a line for each daily file with its date and its strongest gust, sorted by date. With this lesson's tools that means one file at a time or a clever double sort (`sort -t, -k1,1 -k3,3nr` and `uniq -w10`): lead them to it. The check accepts today's file or not, and any sensible header.
- **History:** Knuth and McIlroy, 1986: ten pages and six lines (facts, if there).

## 4.6 sed and awk (`sed-and-awk`, lab, 15 min)

- **`sed`** is `ed` for a stream: `s/…/…/`, `g`, `-E` with groups and `\1`, addresses (`1d`, `/gale/`, `10,20p` with `-n`), `-i.bak` and why the `.bak`. It works line by line and never holds the file.
- **`awk`** is a program for each line: pattern, action, `$1`, `$NF`, `NR`, `FNR`, `-F,`, `BEGIN`, `END`, arrays, `printf`. From `awk -F, '$3 >= 34'` (4.4's problem, in one honest line) to a mean per day, to the longest gap between two readings (turn times into seconds: `substr`, or `date` for the whole; this machine's `awk` is `mawk`, so no `gensub` or `strptime`: `mktime` works, test it).
- **`<RegexLab>`** may help with the groups in `sed -E`.
- **Task** (labs.md 4.6): `~/summary.csv` (mean wind and strongest gust for each day), and `~/metric/` with copies of two named files in m/s, made with `awk` or `sed`; the check allows rounding.
- When to stop: past about ten lines, write it in Python. History: three names, 1977 (facts).

## 4.7 Project: a report from raw data (`data-report`, project, 30 min)

- **The request.** One command that anybody can run on any directory of daily files, and that prints: how many days and readings; the strongest gust and when; each gale, with its start, end and length (a gale ends after 30 minutes without a gale reading); every gap of more than 60 seconds, with its length; lines that do not belong (a broken line, a header in the middle).
- **The learner writes** `~/report/make-report.sh DIRECTORY` in an editor (3.5). Scripts come properly in chapter 7, so give the two lines at the top and `"$1"`, and say so.
- **Built in stages**, each with its own `TaskCheck`: the totals; the gaps; the gales; then a run on a directory the check makes itself, with a gale over midnight, an empty day, and a line cut in half. Print a fixed, simple format, given at the start (`gap 2026-12-12T13:00:00Z 2026-12-12T16:00:00Z 10800`), so that the check can read it.
- **The findings matter:** the nightly gap at 03:00 that began on 26 December is real, and nobody has noticed it. The project ends with a sentence or two from the learner on what they would look at next.
- Hints in three levels for each stage. A reference script worth reading, with comments.
