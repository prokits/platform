# Writing one item of the Linux course

Standing instructions for whoever writes a lesson, a lab or a project of "Foundations of Linux". The brief you were given names the
items; this page says how each one is made, tested and handed over.

The course teaches on a real Debian 13 machine called `gull`, which runs inside the page. The owner of the course said two
things about it, and both hold at the same time. About an early plan: "the course is too abstracted, you don't need to be that dumb
in the course, add more advanced stuff". So the course asks real questions about a real machine and shows the mechanism
underneath. About the first finished lesson: "be more explicit in your language", "be gentle and more explanatory", "you need to
explain what each output line means". So every step of an explanation is written out in plain, complete sentences.
[linux-language.md](linux-language.md) says how.

## Read first, in this order

0. [linux-language.md](linux-language.md): how the course speaks, when to draw a picture of output, what makes an exercise worth doing. Then the model, `content/command-line/first-commands/lesson.mdx`, as the learner reads it.
1. [linux-lab.md](linux-lab.md): how a lesson uses the machine, the components, the scripts, how to get real output, how to test. Sections 1 to 5 are working instructions.
2. The chapter's brief in `docs/curriculum/linux/chapters/`: the introduction and the briefs for your items. They say what each item must contain. Read the briefs of the neighbouring items as well, so that you neither repeat nor anticipate them.
3. [guidelines.md](../curriculum/linux/guidelines.md): voice, transcripts, checks, hints, facts.
4. [lesson-authoring.md](lesson-authoring.md): the MDX format and components, one question to a step.
5. Finished items as models for depth and for how a lab is built (not for their language, unless they have been revised): `content/filesystem/inodes-and-links/` (a lab with one task), `content/text-processing/sed-and-awk/` (a lot of ground in little time), `content/text-processing/streams-and-redirection/` (a lesson about a mechanism), `content/text-processing/data-report/` (a project), `content/processes/signals/` and `content/processes/jobs-and-sessions/` (labs about a running system).
6. The titles, summaries and minutes in `content/linux-course.ts`. Do not change them. If a summary no longer fits, say so in your report.

## What an item is

- **`lesson.mdx`**, 7 to 11 steps. It opens on a real question or something odd on the machine, with a sentence that says what the learner is looking at. Then a prediction whose wrong options are what people really believe, with feedback for each; the learner doing it, one stage at a time, and looking at what comes out; the mechanism; the case where the simple version breaks; in a lab, a checked task in a step of its own; a recall question; `<Recap>`. Use `<MachineAnswer>` where the answer is on the machine. More material than minutes goes in `<Reveal>`.
- **`lab/`**, where the item has a task or needs something on the machine: `setup.sh`, `checks.sh`, `reference.sh` and `mistakes/*.sh`. Three to five real mistakes for each task, each failing at its named stage with a message that says what is wrong on the machine and not what to type. A check accepts every correct route. It must finish well inside its time limit: the machine is about as fast as a computer from 1999, and slower on a learner's laptop than on yours.
- **`setup.sh` runs again** when the learner reloads the page or comes back: it must leave finished work alone. A reload keeps `/home/learner` and nothing else, so a lesson makes what it needs elsewhere itself, and never relies on what an earlier item left outside the home directory.
- **`leaves.sh` and `# after:`** (chapters 8 onwards): how one item builds on another. [linux-lab.md](linux-lab.md), section 3. The brief says which items have one and which names are fixed. In chapters 11 to 16 every lesson after 11.2 has `networking/dns` in front in its `# after:` line.
- **Links** to other items are `<See item="chapter/item" />` in a sentence, and `<See item="chapter/item" start />` only as the first word of one. Never type an item's number.

## Truth

- Every transcript is copied from the machine with `lab/session.mjs`. Never write output from memory. Before you claim that a tool does something, run it there. If the brief says something the machine does not do, the machine is right: follow it and say so in your report.
- Numbers that differ from learner to learner (PIDs, inode numbers, times) are fine in a transcript when the text says that theirs will differ.
- Historical and current claims come from `docs/curriculum/linux/facts.md` alone, cited as `{/* F-… */}`. If a fact is missing, leave the claim out and list it in your report. Do not edit that file.
- Lines of code and output of 52 characters or fewer where you can: that is what fits beside the terminal at 1280 px (a phone shows 31). Files you put on the machine: 72 columns or fewer.
- `lab/session.mjs` waits for ever at a question (a password, `rm -i`). Send what is typed there with `keys:`.

## Style

[linux-language.md](linux-language.md) is the standard for every text the learner sees: the lesson, the questions and their
feedback, hints, the stages and messages in `checks.sh`, and the words inside your own interactives. British spelling, sentence
case, present tense, "you". No em dashes, no arrows, no middle dots. No invented characters beyond the people who have accounts
on the machine.

## Test before you finish

- `node --import ./scripts/ts-hooks.mjs lab/test.mjs CHAPTER/ITEM …` passes for your items. Run one at a time: two at once are slow enough to time out. Other people's machines run beside yours, so repeat a test that failed on time alone.
- `pnpm check` has no error from your files. Heed its warnings about word counts.
- In a browser with Playwright, on the address your brief gives: do each item once as a learner would, typing in the terminal, answering, passing the check. `?preview=all` shows all steps at once. Then look at your screenshots at 1280 and 390 px, light and dark (`localStorage["setpoint:theme"]` = `light` or `dark`). No sideways scrolling, no console errors. A component asks the machine only while it is on screen, so scroll to it first.
- Read your own text once more as the reader, aloud if you can, with [linux-language.md](linux-language.md) beside you. Write every sentence again that needs a second reading. Every option of every question is plausible, the right one is not always the longest or in the same place, and the feedback is true.

## Limits

- Never start, stop or restart a server, and leave ports 3000, 3210 and 3220 to the people who run them. If the address stops answering, finish the rest and say so.
- Do not commit, stage, stash, reset or change branches. The main thread commits.
- Write only in your items' folders. If a shared component has a fault or lacks something, say so instead of changing it. Do not change `lab/`, `public/lab`, `docs/` or `content/linux-course.ts`.
- Do not send anything about this project or its owner to outside services. Nothing in an item needs the internet.
- Temporary files go in a folder made with `mktemp -d`.
- Do the work yourself, without starting subagents.

## Finish with a short report

The steps of each item in one line each; the test results; what the machine did that surprised you or that the brief had wrong;
facts and claims you left out; anything still open.
