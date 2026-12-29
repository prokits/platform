# Chapter 7: Bash scripting

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the eight items of `bash`. Read with [linux-item.md](../../../authoring/linux-item.md), [linux-lab.md](../../../authoring/linux-lab.md),
[facts.md](../facts.md) and the finished lessons of chapters 4 and 6. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** They type commands well: redirection, pipes, grep, sort, sed, awk (chapter 4, with one awk program of their
own in a file, 4.7), an editor, permissions, processes and exit statuses (6.1, 6.2). They have used quotes, `*`, `$HOME` and
`$(…)` without being told what the shell does with them.

**The thread.** One question: *what does the program really receive, and what happens when something goes wrong?* 7.1 answers the first
half and everything after it leans on it. The scripts of 7.3, 7.4 and 7.6 are small tools for the station that live in `~/bin` and
stay there. 7.5 breaks scripts on purpose. 7.7 is a script the course attacks.

**Where scripts live.** `~/bin`, made and put on `PATH` in 7.2. It survives a reload, like everything in the home directory. The
checks run each script as `learner`, from another directory, by its full path, with test input the learner has not seen.
Each check first tests that the file is there and may be run.

**Speed.** bash itself is slow, and so is starting programs. Reading one day's file (7,561 lines) with `while read` takes 1.1 s and with awk 0.05 s;
50 runs of `/bin/true` take 1.4 s (tried). So a loop goes over files, and awk goes over lines. A check gives a script 20 seconds.

Tried on the machine on 27 December 2026 and true there: everything marked (tried).

## 7.1 How bash reads a command line (`expansion-and-quoting`, lesson, 15 min)

- **What 3.2 has done:** wildcards are replaced by the shell before the command starts, `echo` and `printf '<%s>\n'` show the arguments, names with spaces typed by hand, names that start with a hyphen, `--`, `cp *.csv`. Do not teach these again. New here: a name that comes **out of a variable**, and the order of all the steps.
- **Opens on** `f="gust log.csv"`, a file with that name, and `wc -l $f`, which looks for two files (tried), although the quotes were there when the variable was set. Prediction first.
- **The order,** and it explains everything that follows: the line is cut into words and operators; braces; then tilde, variables, `$((…))` and `$(…)` from left to right; then **the results of these are split** at the characters in `IFS`; then `*`, `?` and `[…]` become names; then the quotes go. After that bash looks for the program. The program gets a list of strings and does not know how you typed them.
- **`<ExpansionView gate />`**, the interactive below: the learner's own line, stage by stage.
- **Look for yourself:** `set -x` prints the result (tried), and `printf '<%s>\n' …` shows where the words end. Use the second from here on.
- **Splitting.** It happens after the variable has been replaced, and it knows nothing of the quotes in the assignment. `"$f"` is one word, always. Rule: quote every expansion, unless you want it split and can say why.
- **The three kinds of quoting.** `'…'` nothing happens inside; `"…"` variables and `$(…)` happen, splitting and names do not; `\` for one character. A table of `echo $v`, `"$v"`, `'$v'` with `v="*"`.
- **Order makes surprises** (tried): `n=3; echo {1..$n}` prints `{1..3}`, because braces come first. `echo *.nothing` prints `*.nothing`: with no match the pattern stays. `"~"` is a tilde. Take one as a prediction and put the others in a `<Reveal>`.
- **What one space costs:** the installer line of 2011 (F-A36), exactly as it stood. Ask which argument does the damage.
- **`!`** in an interactive shell belongs to the history (1.4) and can bite inside double quotes: one line.
- History, one sentence each at most: the Bourne shell (F-U23), bash (F-G06).

## 7.2 Variables, the environment and PATH (`environment-and-path`, lab, 14 min)

- **Opens on** a script that works by hand and says `command not found` when it is run in another way. The learner sees it: `~/bin/hello` runs as `~/bin/hello`, not as `hello`; and `sudo hello` fails even when it is on `PATH` (`secure_path`, 5.3).
- **Two kinds of variables.** `x=1; export y=2; bash -c 'echo [$x] [$y]'` (tried: `[] [2]`). The environment is a list of strings that a process gets from its parent when it is started, in `/proc/PID/environ`; from 6.1: a copy, so nothing goes back up. `z=3 command` for one command. `env`, `declare -p`, `unset`.
- **PATH.** `type -a ls`, `command -v`, `hash`. The first match wins, from left to right. A name with a slash in it is not looked up. Why is `.` not on the list? Somebody puts a program named `ls` in `/tmp`. One prediction with this. Why `/usr/bin` came to be is F-U14, one sentence and a link to 3.1.
- **Which file does bash read, and when?** A login shell: `/etc/profile`, then the first of `~/.bash_profile`, `~/.bash_login`, `~/.profile`. Any other interactive shell: `/etc/bash.bashrc` and `~/.bashrc`. A script: none of them. Debian's `~/.profile` reads `~/.bashrc` and puts `~/bin` on `PATH` **if the directory exists when you log in** (tried: it does not exist at first). Test it with `bash -lc`, `bash -ic`, `bash -c` (tried; about half a second each on gull).
  A picture or a table with the three cases, and what cron and `ssh host command` give (cron: `PATH=/usr/bin:/bin`, check).
- **Where to put what:** exported variables in `~/.profile`; aliases, functions, prompt and history in `~/.bashrc`, below the line that returns when the shell is not interactive. A copy first, and try it in a new shell while the old one stays open.
- **The environment is input.** It comes from whoever started the program. Shellshock (F-A18): bash ran code it found in a variable, for 25 years. One note.
- **Task.** `~/bin` on `PATH` in every new shell of the learner's, login or not, once and not five times; `EDITOR` exported (nano or vim); an alias or function `today` that prints the last five readings of today. **Check** with `bash -lc` and `bash -ic` as learner. Mistakes: set but not exported; only in `~/.bashrc`, so a login shell that is not interactive lacks it; `PATH=~/bin` without the rest; `PATH="~/bin:$PATH"`, where the tilde is not expanded.

## 7.3 Scripts, arguments and exit codes (`first-scripts`, lab, 15 min)

- **The tool:** `~/bin/station-today [DATE]` prints one line about a day: `2026-12-12: 7560 readings, mean wind 13.2 kn, highest gust 38.1 kn` (take the real numbers from the machine). No argument: today. Exit 0 when it prints; 1, with a message on standard error, when there is no file for that day; 2, with a usage line on standard error, for something that is no date or for two arguments.
- **Opens on** the awk line of 4.6 that already does the work for one file, put into a file. Then it gets a first line, a mode, an argument, a test, an exit status: one step each.
- **`#!`.** The kernel reads the first two bytes and starts what is named there, with the script's path as an argument (F-A08 for where it comes from). `strace -e trace=execve` shows one `execve` and bash running. Three failures and what they print (tried): `/bin/sh` is dash on Debian and stops at `[[`; `#!/bin/nope` gives `cannot execute: required file not found`; a file written on Windows gives **the same message**, because the name ends in a carriage return (`cat -A` shows it).
- **Arguments.** `$1`, `$#`, `"$@"`, `$0`, `${1:-…}`, `shift`. `"$@"` keeps the words as they came, `$*` and an unquoted `$@` do not (tried with `"a b" c`).
- **Exit status.** `$?`, `exit N`, 0 is success. 126 and 127 come from the shell (tried), 128 + N from a signal (6.2). `if` takes a **command** and looks at its status: `if grep -q gale "$file"`. `&&` and `||`.
- **Tests.** `[` is a program, `[[` is part of bash. What `[` does with an empty variable (tried: `[: =: unary operator expected`), and with `>` (tried: `[ a > b ]` makes a file `b`). `-f`, `-r`, `-d`, `-z`, `=`; numbers with `(( ))` (tried: `[[ 10 > 9 ]]` is false, it compares text).
- **Is it a date?** `[[ $1 =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]`, and then `date -d "$1" +%F` for the 30th of February (tried: `invalid date`). `date -d ""` is today (tried), so the pattern has to come first.
- **Standard error** for messages, so that `station-today > file` holds only answers (4.2).
- **Task and check:** the tool as specified, tried with a normal day, a day with no file, `2026-02-30`, `yesterday` (accept it as a date or refuse it with 2), two arguments, from another directory. Allow rounding of one unit in the last place. Mistakes: usage on standard output; always 0; `cd` left out so that it works only in the readings directory; today's date fixed in the script.

## 7.4 Loops, functions and arrays (`loops-functions-arrays`, lab, 15 min)

- **The tool:** `~/bin/check-readings FILE…` looks at each file it is given and prints `ok NAME` or `bad NAME: REASON`; at the end how many of each reason; exit 1 if any was bad. Reasons: `no header`, `wrong number of fields`, `out of order`, `empty`. `setup.sh` puts a set of good and broken files in `~/incoming-check/`, two of them with spaces in their names and one with a leading dash.
- **Opens on** `for f in $(ls *.csv)` over that directory. Prediction: how many times does the loop run? Splitting (7.1) again. `for f in *.csv`, with `"$f"`; `./*.csv` for the dash; nothing matches: `[ -e "$f" ] || continue`, or `nullglob`.
- **Reading lines.** `while IFS= read -r line; do … done < file`. What `IFS=` and `-r` prevent. File names from `find`: `find … -print0 | while IFS= read -r -d '' f`. The trap (tried): a counter changed in a loop **after a pipe** is 0 afterwards, because each part of a pipeline is a process of its own (4.3, 6.1). `done < <(…)` keeps it (7.6 explains the form).
- **Not line by line.** `time` for the same count, done with `while read` and with awk: 1.1 s against 0.05 s (tried). Inside the loop over files, one awk.
- **Functions.** Arguments as in a script, `local`, `return` for a status and standard output for a result. Everything else is shared with the caller. One example of what happens without `local` when both use `i`.
- **Arrays.** `files=(…)`, `"${files[@]}"`, `${#files[@]}`, `+=`; as a way to build a command with options: `args=(-t, -k2,2nr); sort "${args[@]}"`. `declare -A count; ((count[$reason]++))`, `"${!count[@]}"`. `mapfile -t`.
- **`case`** for the reasons or for options: one example.
- **Task and check:** the tool on files the learner has not seen, one with a line feed in its name in a stage of its own. Mistakes: splits names; counts lost after a pipe; stops at the first bad file; reads in bash and is too slow (say so, with the time).

## 7.5 Robust scripts: errors, traps and locks (`robust-scripts`, lesson, 15 min)

- **Opens on** two lines from a program that a very large number of people had installed (F-A37): `STEAMROOT="$(cd "${0%/*}" && echo $PWD)"` and `rm -rf "$STEAMROOT/"*`. Everything is quoted. What has to go wrong? Predict, then try it **harmlessly**: the same lines with `echo` in front of `rm`, in a directory that was moved.
- **`set -euo pipefail`,** each letter with the failure it stops, shown on the machine: `-u` for the empty variable (it would not have helped here, since the variable is set, to nothing: `${STEAMROOT:?}` would), `-e` for a `cd` that fails, `pipefail` for `false | sort`.
- **Where `-e` does not look** (all tried): in `if`, `while`, before `&&` or `||`; in a function that is called in one of those, all the way down; `local x=$(false)`, because `local` succeeded; and it stops where you do not want it: `((i++))` when `i` is 0. `pipefail` makes `yes | head -1` fail with 141 (SIGPIPE, 4.3). Therefore: `-e` is a net and not a plan. Test what matters by hand.
- **Clean up.** `tmp=$(mktemp)`, `trap 'rm -f "$tmp"' EXIT`. It runs after `exit`, an error and `Ctrl+C`, and not after `kill -9` (tried; 6.2 said why). Write to a temporary file **in the same directory**, then `mv`: whoever reads sees the old file or the new one, never half (3.3: `mv` changes a name).
- **Two at once.** cron starts a script again while the last one still runs. A lock file made by hand stays behind after a crash; `flock` belongs to an open descriptor, and the kernel lets go when the process ends, however it ends (tried): `exec 9> lock; flock -n 9 || { echo … >&2; exit 1; }`. `<FdTable pid="shell" />` could show descriptor 9.
- **shellcheck** (tried: under a second on gull) on a script of twelve lines with four mistakes from this chapter. Read two of its messages properly. It finds quoting and `cd` without a way out, and cannot know what you meant.
- **A frame to keep,** ten lines: the first line, `set`, a `die` function, `usage`, `mktemp` with `trap`, `main "$@"`. The learner copies it to `~/bin/template.sh`. 7.7 starts from it.
- **`<Reveal>`:** when a script should not be a bash script. A page long, or data with structure: Python.

## 7.6 Here-documents, process substitution and descriptors (`advanced-redirection`, lab, 14 min)

- **The tool:** `~/bin/compare-days DAY1 DAY2` prints 24 lines `HH MEAN1 MEAN2`, the mean wind of each hour on both days, `-` where a day has no readings in an hour (12 December has a gap); `--help` prints a text; exit statuses as in 7.3.
- **Opens on** `diff <(…) <(…)` over two days (tried). What does `diff` get? `echo <(true)` prints `/dev/fd/63` (tried), and `ls -l <(echo hi)` shows the pipe behind it. A program that wants file names gets two pipes. So it may read them once, from front to back.
- **Here-documents.** `<<EOF`, and `<<'EOF'` with nothing expanded (tried); `<<-` takes away leading tabs, not spaces; `<<<` for one string. Where the text goes: descriptor 0. With `sudo tee /etc/… <<'EOF'` a script writes a file it may not open itself (5.3).
- **Descriptors of your own.** `exec 3> log`, `>&3`, `exec 3>&-`; `exec {fd}< file` lets bash choose (tried: 10). A whole script into a log: `exec > >(tee -a "$log") 2>&1`, and its catch: the script can end before `tee` has written. Two inputs at once: `while read -r a <&3 && read -r b <&4`.
- **When stdin is taken:** `ssh` or `ffmpeg` inside `while read` eats the rest of the list. `read -u 3 … done 3< list`. Show it with `cat > /dev/null` inside the loop, since there is no second machine yet.
- **Joining:** `join -t, -a1 -a2 -o 0,1.2,2.2 -e - <(hours "$1") <(hours "$2")` with a function `hours`. `join` wants sorted input (4.5).
- **Task and check:** the tool on two days the check picks, one with the gap, in either order; `--help` on standard output with 0; nothing left in `/tmp`. Mistakes: `paste`, which shifts the lines after the gap; the lines with `-` missing; help on standard error with 2.

## 7.7 Project: a maintenance script (`maintenance-script`, project, 30 min)

- **The program:** `~/bin/station-maint [-n] [-k DAYS] DIR`. For every daily file `YYYY-MM-DD.csv` in DIR older than DAYS days (30 if not given; by the date in its name; today's never), it writes `DIR/archive/YYYY-MM-DD.csv.gz`, makes sure that the copy is right, and only then removes the original. `-n` prints what it would do and changes nothing. One line for each file, a summary at the end, messages about trouble on standard error. Exit 0 when all is well, 1 when something failed, 2 for wrong use.
  Everything in DIR that is not a daily file is left alone.
- **`setup.sh`** makes `~/maint-practice/`: 45 small daily files (a hundred lines each, so that gzip is quick), and odd ones among them: a name with a space, one with a leading dash, a directory called `2026-10-01.csv`, a symbolic link to a file elsewhere, `2026-13-45.csv`, notes. A `reset-practice` command puts it back.
- **The steps** follow the design, not the typing: what may go wrong and in which order must things happen; the skeleton from 7.5; choosing the files; the copy (temporary name in `archive/`, `gzip`, compare with `zcat … | cmp - …`, `mv`, `rm`); `-n`; the lock; then the attacks. Each step has a small check or a question. The learner writes the program; the page does not show it whole. Hints go a long way, the reference is in `lab/`.
- **The attacks are announced,** and each is a stage of the check with a sentence that says what is done: (1) a plain run on a fresh tree, every byte compared; (2) a second run changes nothing and ends with 0; (3) hostile names: spaces, a line feed, leading dashes, a glob character; the directory and the link untouched; (4) a full file system (a small tmpfs, tried: `cp` and `gzip` fail with 1): it must end with 1, say so, keep every original whose copy is not complete, and leave no broken `.gz`; (5) two at once: one works, the other leaves with a message and a status that is not 0, nothing done twice; (6) stopped with TERM halfway: no half file, and the next run finishes the work.
  The whole check must stay below a minute on gull. Run the attacks on a tree of the check's own in `/var/tmp` or on the small tmpfs, never on the learner's files.
- **Mistakes** for the tests: `for f in $(ls)`; `gzip` straight on the original; a lock file made with `[ -e ]` and left behind; `rm` without looking at gzip's status; age taken from the time of the file.
- **Close:** what is still missing: somebody who runs it every night (`<See item="…" />` to the timers of chapter 8), and somewhere else to keep the copies (chapter 15).

## 7.8 Checkpoint: the command line (`core-checkpoint`, checkpoint, 15 min)

- Ten to twelve steps, one question or small task in each, no new material, from all of chapters 1 and 3 to 7. Mix the chapters. Half of them are done on the machine (`<MachineAnswer>` or a small check), half are predictions about a command that is shown.
- Every wrong answer's feedback says what is wrong **and links to the item that explains it**. No history.
- Take each question from a mistake that people really make: which file a redirection truncates; what a hard link keeps; who may delete a file; why a pipeline's counter is 0; what `kill -9` leaves behind; a mode for a shared directory; a quoted and an unquoted variable; which program a name runs; free memory. Do not repeat a question from a lesson; ask for the same idea on another case.
- `setup.sh` makes a directory with one broken situation that needs three chapters at once: a script in cron style that fails for three reasons (no `x`, a `PATH` it relied on, a directory it may not write to). The learner repairs it. This is the last step.
- It ends with what the Core level was for, in two sentences, and where Administration starts.

## Interactive: `<ExpansionView>`

For 7.1, in its own file with its model apart, registered like the others. The learner types a line (or picks one of the lesson's); the component shows it
after each stage, top to bottom, with what changed in that stage lit, and at the end the **arguments as separate solid blocks**, numbered from 0, with a space visibly inside a block where
there is one. Stages in which nothing changed are folded to one quiet line. Props: `line`, `examples`, `vars` (an object), `files` (names in the current
directory), `gate`. Without `vars` and `files` it reads the real ones: the names in the learner's directory `~/quoting` made by `setup.sh`, and the shell variables given in the prop.
- **Model:** quoting with `'`, `"` and `\`; braces (lists and `{1..5}`); tilde; `$x`, `${x}`, `${x:-…}`, `${#x}`, `${x%…}`, `${x##…}`, `$((…))`; `$(…)` only for `echo`, `date +%F` with a fixed date, `ls` and `cat FILE` on the given files; splitting with the default `IFS`; `*`, `?`, `[…]` on the given names. Anything else (`;`, `|`, `>`, `&`, backticks, `!`) gets a sentence that says it is not shown here. Nothing the learner types is run by the component.
- **Test:** at least 300 lines, written by hand and made at random from the grammar, run through the real bash on the machine with `printf '%s\0'`, and compared argument by argument. If bash says otherwise, bash is right.
- `gate`: the learner has made a line that gives one argument with a space in it from a variable, or something better that you document.
