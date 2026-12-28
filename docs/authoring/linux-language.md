# How the Linux course speaks

This page decides how every sentence of "Foundations of Linux" is written: lessons, labs, articles, projects, hints, the
messages of the checks, and the texts inside interactives. Where another document says something different about style, this
page wins.

It exists because the owner of the course read the first lesson in December 2026 and was not happy with it. The text was
correct, but it was clipped, clever and hard to follow. Their words: "be more explicit in your language", "be gentle and more
explanatory", "you need to explain what each output line means", "I want quality".

The model is lesson 1.1, `content/command-line/first-commands/lesson.mdx`. Read it before you write or revise anything.

## The reader

An adult who is new to this part of Linux. They are intelligent and willing to work, but they do not know what you know, and
English may not be their first language. Think of a patient colleague who sits next to them and explains what is happening
on the screen.

This does not make the course simpler. The subjects, the depth and the technical terms stay. What changes is that every
step of the explanation is written down, and no step is left for the reader to work out from a hint in the wording.

## Rules for sentences

1. **Name the thing you are talking about.** Repeat the noun where "it", "this one", "that" or "the other" could mean two
   things. When in doubt, write the noun again. Nobody has ever been confused by a repeated noun.
2. **Say who does what.** "The `ls` command lists the contents of a directory", not "`ls` lists" on its own at the first
   meeting, and not "Listed are…". Use "The `X` command", "the file `X`", "the option `-x`", "the directory `/x`", so that the
   reader always knows which kind of thing the code word is.
3. **Write complete sentences and join them.** Use "because", "so", "for example", "but", "which means that", "if". A row of
   very short sentences without these words reads like a riddle: the reader has to guess how they belong together. Most
   sentences have between 8 and 22 words.
4. **Say the plain thing, not the clever thing.** No punch lines, no aphorisms, no sentence that sounds good but needs a
   second reading. If you are pleased with a sentence, check that it also tells the reader something.
5. **Use everyday words and the normal word order.** Avoid idioms ("the one that counts", "goes for", "comes by", "has the
   last word"), inversions ("In it stands…", "Now comes…") and nouns made from verbs. Say "looks for", not "goes looking
   for".
6. **Explain before you use.** The first time a command, an option, a term, a file or a directory appears, say what it is and
   what it is for, in one full sentence. When an option has a meaning that helps to remember it, say so ("`-r` stands for
   reverse").
7. **Say why.** Before the reader types something, tell them what they are going to find out. After they typed it, tell them
   what they are looking at.
8. **Be kind.** The reader will make mistakes. Say that this is normal where it helps, once, and say how to go on. No jokes
   at the reader's expense, no "of course", "obviously", "simply", "just". Do not say that something is easy.
9. **Headings describe the step.** "How to read an error message", "Looking things up in the manual". Not "The manual" and
   not a play on words.

Still true from before: British spelling, sentence case, "you", present tense, no em dashes, no arrows or middle dots in
text, no exclamation marks, no invented characters.

### Before and after

These are real sentences from the first version. The owner marked most of them.

| Before | After |
|---|---|
| `cat` prints a file. This one says what the server does and who looked after it before you. | The `cat` command prints the contents of a file on the screen. You asked it to print the file `about-gull.txt`. This file contains a short note about the server: what it does, where it keeps the readings, and who set it up. |
| `ls` lists a directory. On its own it lists the one you are in. Give it a directory to list another, and an option to change how it does it. | The `ls` command shows you what is inside a directory. On its own, `ls` lists the contents of the directory you are currently in. If you write the name of another directory after it, `ls` lists the contents of that directory instead. If you add an option, `ls` shows the list in a different way. |
| Commands fail all day long, for everybody. The message nearly always has the same shape: who is speaking, what it was working on, and what went wrong. | Everybody mistypes commands, and people with twenty years of experience still do it every day. When it happens, the computer prints an error message. An error message can look unfriendly, but it usually tells you exactly what to fix. Most of them have three parts: |
| `ls` has more than fifty options, and nobody knows them all. The manual does. `man ls` opens its page in a program called `less`. | The `ls` command has more than fifty options, and nobody remembers all of them. You do not have to, because Linux has a manual that is built in. The command `man` opens it. For example, `man ls` opens the manual page for `ls`, where every option is explained. |
| The shell splits the line at the spaces, and spaces are all it needs: one or five between two words makes no difference. | The shell uses the spaces to find out where one word ends and the next one begins. It does not matter whether you type one space or five. |
| Tab goes as far as there is only one way to go on, and stops. A second Tab lists the ways. | When you press Tab, the shell completes the name for you. If several names begin with the letters you typed, it completes only the part that they have in common. Press Tab a second time, and the shell lists all the names that are possible. |
| Whoever gets an account on gull tomorrow is let in at once. | If somebody creates a new account on gull tomorrow, that user can log in immediately. |

## Explain what is on the screen

When output appears for the first time, the reader needs to know what each part of it means. Do not leave it to a sentence
under the block.

- **`<AnnotatedOutput>`** colours the parts of a piece of output, draws an arrow from a name to each part, and explains each
  part below. Use it the first time the reader meets output, a message, a log line, a table or a line of a file with three or
  more parts that do not explain themselves: `ls -l`, `df -h`, `ps aux`, `ip address`, `ss -tlnp`, a line of
  `/etc/passwd`, a line of the journal, `systemctl status`. The notes are full sentences.
- **`<CommandParts>`** does the same for a command line. Use it for a command with a new option or an unusual form.
- **When a command is new**, say in a list or in a sentence what each new part of the command line does, before or directly
  after the reader runs it.
- If a part of the output is not important yet, say so: "You can ignore this number for now."
- One such picture in a step is enough. The second time the same output appears, a sentence that points at the right column
  is better ("The size is the number in front of the date").

## Exercises worth doing

- **An exercise answers a question that a person would really ask.** "How windy is it at the station right now?" is one.
  "Write the names of the three largest files into a file" is not: it is work for the checker.
- **It uses what was just taught, and little else.** Never introduce new syntax only so that the checker has something to
  look at. If the answer is a value on the screen, ask for the value (`<MachineAnswer>`).
- **It is short.** One idea, usually one to three commands. Nothing is copied by hand, counted by eye or typed again.
- **The way is clear.** In chapters 1 to 4 a task lists its steps. Later, tasks may be more open, but the reader always knows
  what the result should be and where to start.
- **The difficulty fits the moment.** A first question about something new should be answerable by most readers at the first
  try. Put the hard question later, or in a `<Reveal>`.
- **The last hint contains the complete command** and says why it works. Somebody who is stuck can always go on.
- **The ending is rewarding.** `explain` tells the reader what they have just managed to do and where they will need it.

In the Administration and Internals levels the tasks are real administration work, and they stay demanding. The rules above
still hold: a clear goal, no busywork, and a way out for somebody who is stuck.

## Length

Being explicit takes more words. A step may have about 180 words of prose, not counting the notes in a picture, code and
questions. If a step gets longer, split it into two steps, or move what not everybody needs into a `<Reveal>`. A lesson may
have up to 11 steps. Do not leave out an explanation to save words. Leave out side remarks instead.

## Revising a lesson that exists

The facts, the order of the big ideas, the machine's scripts and the interactives of the existing lessons were tested and are
good. What needs work is the way they are told. For each step:

1. Read it as somebody who has done only the lessons before it. Mark every sentence that needs a second reading, every "it"
   without a clear noun, every command or output that is not explained.
2. Write the step again from scratch in the voice of lesson 1.1. Do not patch single words: a clipped paragraph stays clipped
   when you add two words to it.
3. Add `<AnnotatedOutput>` or `<CommandParts>` where new output or a new kind of command line appears.
4. Look at the question or the task: does it fit the rules above? If it is tiresome, too hard for its place, or work for the
   checker, replace it. Then change `lab/checks.sh`, `lab/reference.sh` and `lab/mistakes/` with it.
5. Rewrite all the texts that the reader meets on the way: options, feedback, `hint`, `explain`, `<Hint>`, `<Recap>`,
   `<Reveal>`, the titles of the stages and the messages in `checks.sh`, and the words inside the lesson's own interactives.
6. Keep every fact citation (`{/* F-… */}`), every quoted source and every transcript as it is, unless the step no longer
   needs it. New transcripts come from the machine.

Read the finished lesson aloud once. If you would not say a sentence like that to a colleague, write it again.
