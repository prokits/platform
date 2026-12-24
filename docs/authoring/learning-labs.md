# Chapter 10's recorders, written out

Every `<TeachRecorder>` of chapter 10, "Robots that learn", as MDX that can be pasted into its lesson, with the predictions that go round them, what this simulator really does, and what the lesson's text has to say differently from the plan because of it. One section for each of 10.2, 10.3, 10.5 and 10.6. The widget itself, with every prop, gate and message, is in [lesson-authoring.md](./lesson-authoring.md#teach-by-driving-teachrecorder); the corridors and the engine are in [sim-reference.md](./sim-reference.md#11-srcliblearn-a-corridor-a-driver-and-a-small-network).

- **The numbers** are what this simulator gives. "The plan" is `docs/curriculum/chapters/10-learning.md`, whose numbers came from a separate Python model. Where the two differ, quote the column "What happens here".
- **Held by a test.** `scripts/test-teach.mjs` (`pnpm test:teach`, 3 s) holds every number a lesson quotes for the sample driver. The ranges over several seeds and over other drivers come from `scripts/study-teach.mjs` (40 s, not part of `pnpm test`), which prints the tables again.
- **`/dev/teach`** shows the same steps in the same order, in notebooks of its own. `?preview=all` opens every step.

## How to word the numbers

**The sample driver's numbers are exact.** "Use the sample driving" drives the same three laps for everyone (seed 1), the same examples always teach the same network, and the same network from the same start always gives the same run. Chromium 161, Firefox 162 and WebKit 27 were compared with each other and with Node on one Mac: for six seeds, every example, all 113 knobs of every network, and the outcome and the time of all 3,336 test runs were the same to the last digit. So a lesson can write "the sample driver's network gets round from 25 of the 30". Another kind of processor may still move a run by a hundredth of a second, so give times to a tenth, and do not build a question on a run that only just touches.

**The learner's own numbers are the learner's.** A person who drives the laps gets another network, and other counts. Three habits keep a lesson true for both:

- Say whose number it is: "the sample driver's network gets round from 25". Under a result of the learner's own network the widget adds the sample driver's, when it differs, so the two can be compared on the spot.
- Give the answer to a prediction, not the count: "touches a wall within a few seconds", "about the same", "fewer". These hold for nearly every driver we modelled. The exceptions are in [the table of other drivers](#other-drivers), and each has a line in the widget.
- Do not promise a red tile. A learner who steers with keys often gets round from 28 to 30 of the 30 at once: "Press a red tile, if there is one."

## Lesson 10.2's recorder

Recorder id `teach-by-driving`. 10.3 and 10.5 work in its notebook.

**Step 2: drive.**

```mdx
Drive three laps, keeping to the middle. Arrow keys or A and D; on a phone, the slider under the picture.

<TeachRecorder id="teach-by-driving" modes={["drive"]} gate="recorded" />
```

Text once the laps are done: "The sample driver's three laps give 1,157 examples. Yours will be near that: a lap takes about 19 seconds, and there are 20 examples in each second."

**Step 3: train.**

```mdx
<TeachRecorder id="teach-by-driving" modes={["train"]} gate="trained" />
```

**Step 4: let it drive.**

```mdx
<TeachRecorder id="teach-by-driving" modes={["test"]} gate="tested" />
```

**Step 5: the other way round.** The gate is the panel's own ("ran" is its default): the step opens when the learner has guessed and the run has ended. Leave `gate` off a recorder in a `<PredictPanel>`, unless it has more than one test to run (10.5).

```mdx
<PredictPanel
  question="Now start it the other way round, clockwise. What happens?"
  options={[
    { label: "It laps clockwise", feedback: "Every corner you drove turned left, with the block on your left. Clockwise, the block is on the right." },
    { label: "It touches a wall within a few seconds", correct: true },
    { label: "It turns round and goes anticlockwise", feedback: "Turning round in a corridor 0.4 m wide is nothing like anything in your laps." },
  ]}
  explain="Nothing in your three laps showed what to do with the block on the right. The network has no idea of a corridor. It has examples, and none of them look like this."
>
  <TeachRecorder id="teach-by-driving" modes={["test"]} tests={[{ label: "Clockwise", way: "clockwise" }]} />
</PredictPanel>
```

**Step 6: thirty starts.** Turned up to 45°, not 30°: see [what changed](#what-changed-in-the-plans-rules-and-why).

```mdx
<PredictPanel
  question="Back to anticlockwise. The test starts the rover at 30 places along the corridor, each up to 6 cm off the middle and turned up to 45°. From how many does it get round?"
  guess={{ label: "Gets round from", unit: "of 30", min: 0, max: 30, step: 1, answer: "measured", tolerance: 3 }}
  explain="From the one start it was taught at, it laps. From 30 it was not, the sample driver's network gets round from 25. One lap is one start; a test is many."
>
  <TeachRecorder id="teach-by-driving" modes={["test"]} tests={[{ label: "30 starts", starts: 30 }]} />
</PredictPanel>
```

**Step 7: where it fails.** The tiles of step 6 stay pressable, so this step needs no recorder. Text: "Press a red tile, if you have one. The sample driver's network fails from five starts, and each time it touches within a second: it was set down turned toward a wall, or close to the block already." (Start 19 is turned only 5°, but begins near the block.)

| Lesson 10.2 | The plan | What happens here |
| --- | --- | --- |
| Examples from the sample driver's three laps | 1,166 or 1,167 | 1,157 (1,150 to 1,157 over six seeds) |
| Nearest a wall in those laps | 4.4 to 4.9 cm | 6.2 cm (6.1 to 6.7) |
| Nearer than this one moment in twenty | 6.3 cm | 7.4 cm (7.2 to 7.4) |
| Trained in | 0.6 s | 0.1 s of work on a laptop, 0.3 to 0.4 s with its processor slowed 4 to 6 times; 1.3 s to watch: [how long training takes](#how-long-training-takes) |
| Drives from the start | laps in 19.1 to 19.6 s | laps in 19.3 s (19.2 to 19.3) |
| Clockwise | touches at 3.75 to 3.9 s | touches in the first corner at 3.7 s (2.7 to 3.7) |
| From 30 starts | 21, 24, 25 | 25 (23 to 25) |
| When the failures come | 0.45 to 1.95 s | 0.4 to 0.8 s: starts 3, 5, 15, 19 and 29 |

Text to change: 1,157 for 1,166 everywhere, "turned up to 45°", 3.7 s for 3.8 s in the text, the recap and 10.3's recall question 2, and "within a second" in step 7.

## Lesson 10.3's recorders

Recorder id `errors-that-grow`, working in 10.2's notebook: `from="teach-by-driving"`. A learner who skipped 10.2 gets the sample driver's laps and network, and is told so.

**Step 1: a failure, slowed down.**

```mdx
<TeachRecorder id="errors-that-grow" from="teach-by-driving" modes={["replay"]} gate="watched" />
```

The widget looks for a run that shows the point: one that begins as far from the walls as the driving nearly always was, and leaves that band slowly before it touches. The 30 starts of 10.2 rarely hold one (their failures begin turned toward a wall and are over in a second), so it looks among 100 more starts. The sample driver's network fails from 29 of those. The run shown touches at 1.8 s and has left the band at 1.5 s, which at half speed is 3.5 seconds to watch.

Text: "This is one of 100 more starts. Watch the line leave the band: 19 times in 20, the driving it learned from was at least 7.4 cm from a wall. Once the network is nearer than that, it is somewhere almost no example came from, and its turn there is a guess. The guess is a little wrong, which takes it nearer still." The band and its figure are the learner's own when they drove.

**Step 3: more of the same?** The recorder has three parts here: drive, train, test. The driving and the training are open from the start; the test waits for the guess.

```mdx
<PredictPanel
  question="One fix to try: drive more. Three more laps the same way, six in all. From how many of the same 30 starts will the new network get round?"
  options={[
    { label: "Many more", feedback: "Six careful laps are six laps near the middle." },
    { label: "About the same", correct: true },
    { label: "Fewer", feedback: "More examples from the same places seldom hurt much, and seldom help much either." },
  ]}
  explain="The network gets better at what it was already good at. The starts that fail need examples from places your driving never goes."
>
  <TeachRecorder id="errors-that-grow" from="teach-by-driving" network="more-laps" tests={[{ label: "30 starts", starts: 30 }]} />
</PredictPanel>
```

**Step 4: take over.**

```mdx
<TeachRecorder
  id="errors-that-grow"
  from="teach-by-driving"
  network="takeovers"
  modes={["takeover", "train", "test"]}
  tests={[{ label: "30 starts", starts: 30 }]}
  gate="tested"
/>
```

**Step 5: the other way round.** `network="other-way"` is the three laps and the clockwise lap, **without** the takeovers: the two fixes stand side by side, and the list under the result compares them.

```mdx
<TeachRecorder
  id="errors-that-grow"
  from="teach-by-driving"
  network="other-way"
  tests={[
    { label: "30 starts", starts: 30 },
    { label: "Clockwise", way: "clockwise" },
  ]}
  gate="tested"
/>
```

| Lesson 10.3, the same 30 starts | The plan | What happens here |
| --- | --- | --- |
| Three laps | 21, 24, 25 | 25 (23 to 25) |
| Six laps | 23, 23, 27; clockwise it touches | 24 (23 to 24); clockwise it touches at 3.1 s |
| Takeovers by the sample driver, ten practice starts | 4 to 8, 120 to 240 examples | 7, 162 examples (6 or 7, 138 to 163) |
| Three laps and the takeovers | 27, 29, 30; **clockwise it still touches** | 30 (30 at every seed); **clockwise it laps, in 20.8 s** (20.5 to 21.2) |
| One lap clockwise | 389 to 391 examples | 387 |
| Three laps and that lap | 28, 29, 30; laps clockwise in 18.4 to 19.4 s | 30 (30 at every seed); laps clockwise in 19.2 s |
| All of it | 30, 30, 30 | 30 (30 at every seed); laps clockwise in 19.2 s |

Text to change:

- **Step 4's "Clockwise it still touches" is not true here** for the sample driver, whose takeovers teach enough about walls on either side. For several other drivers it is. Leave the sentence out, or say: "Taught with takeovers, the sample driver's network even laps clockwise, though nobody showed it a clockwise corner."
- Step 4's rule for the sample driver: it takes over "when the rover is nearer a wall than 6 cm or turned more than 25° from the corridor, until it is back in the middle: half a second to a second and a half each time".
- Step 5: "One lap the other way did as much as the takeovers: 30 of 30 again, and it laps clockwise in 19.2 s."
- Recap: "Three more laps left it at 24 of 30, against 25 from three. Examples from where it goes wrong brought it to 30: taking over when it got into trouble, or one lap the other way."
- Recall question 2: 3.7 s.

## Lesson 10.5's recorders

Recorder id `beyond-the-demo`, `from="teach-by-driving"`: `from` names the notebook itself, which is 10.2's, not 10.3's recorder.

**Step 3: a floor that is a little different.** First the clean corridor, outside the panel, so that the count to compare with is on the page:

```mdx
First the corridor it was taught in, from 20 starts, with the network from three laps.

<TeachRecorder id="beyond-the-demo" from="teach-by-driving" modes={["test"]} tests={[{ label: "20 starts", starts: 20 }]} gate="tested" />
```

Then the same 20 starts, each in a world of its own, with both networks one after the other. The first test answers the prediction. This is the one recorder in a panel that has a `gate` of its own: without it the learner could go on before the second network has been tested.

```mdx
<PredictPanel
  question="The same 20 starts, each in a world a little different from the one it was taught in. From how many does it get round?"
  options={[
    { label: "About the same", feedback: "Every difference on the list changes what the network sees or what its turns do." },
    { label: "Fewer", correct: true },
    { label: "More", feedback: "Noise and lag make driving harder, not easier." },
  ]}
  explain="The differences between a simulator and the world that make working code fail are the sim-to-real gap. The network that had seen more situations, recoveries included, coped with more of them."
>
  <TeachRecorder id="beyond-the-demo" from="teach-by-driving" modes={["test"]} networks={["laps", "everything"]} tests={[{ label: "20 varied worlds", starts: 20, varied: 5000 }]} gate="tested" />
</PredictPanel>
```

| Lesson 10.5, the first 20 of the same starts | The plan, clean → varied | What happens here |
| --- | --- | --- |
| Three laps | 14 to 17 → 2 to 10 | 16 → 8 (14 to 16 → 1 to 8) |
| Three laps, takeovers and the lap clockwise | 20 → 18 to 20 | 20 → 20 (20 → 20 at every seed) |

Text to change:

- **The list of differences has one more: the wheels now and then skid**, about once in four seconds, and turn the rover by up to 30° in a tenth of a second. Write: "the walls aren't quite where the plan says, readings are noisier and some go missing, wheels slip and sometimes skid, motors lag."
- Step 4's `Reveal`, "three laps driven in varied worlds did no better", was not measured here: the recorder cannot drive laps in varied worlds. Keep it as the plan's own finding ("In a model of this corridor") or drop it.
- Recap and recall question 1: "from 16 of 20 to 8".

## Lesson 10.6's recorders

Recorder id `teach-test-fix`, on `corridor-l`, with a notebook of its own. All of the project's numbers (the 50 starts, the practice starts, the pass rule, the hints) are in `src/lib/learn/project.ts`, and are the widget's defaults on `corridor-l`: the MDX names none of them.

**Step 2: teach.**

```mdx
<TeachRecorder id="teach-test-fix" scene="corridor-l" modes={["drive", "train"]} gate="trained" />
```

**Step 3: test.**

```mdx
<TeachRecorder id="teach-test-fix" scene="corridor-l" modes={["test"]} gate="tested" />
```

**Step 4: read a failure.** The tiles show only the failed runs. The box asks for at least 15 words. A network with no failures passes this gate by itself.

```mdx
<TeachRecorder id="teach-test-fix" scene="corridor-l" modes={["replay"]} replay={{ run: "choose", write: true }} gate="explained" />
```

**Step 5: fix.** A workshop: test the network, choose what to add, train, test on the same 50, go back when a change made it worse. No gate: the report below asks for the result.

```mdx
<TeachRecorder id="teach-test-fix" scene="corridor-l" modes={["improve"]} />
```

**Step 6: report.**

```mdx
<TeachRecorder id="teach-test-fix" scene="corridor-l" modes={["report"]} gate="reported" />
```

| Lesson 10.6, the 50 starts in 50 varied worlds | The plan | What happens here |
| --- | --- | --- |
| Examples from the sample driver's three laps | about 1,500 | 1,489 (1,482 to 1,489) |
| Three laps | 39, 44, 45 | 38: 22 of 25 anticlockwise, 16 of 25 clockwise (28 to 46 over six seeds) |
| Six laps | not given | 42, which does not pass |
| Three laps and one clockwise (496 examples) | 47 to 49 | **47**, which passes (47, 47, 40, 42, 47, 47: passes at four of six seeds) |
| Then takeovers from the 20 practice starts | 43 to 74 takeovers; 50, 42, 48 | 37 takeovers, 999 examples; 47 (47 to 50, passes at every seed) |
| Three laps and takeovers, no clockwise lap | not given | 48 (46 to 50, passes at every seed) |
| Pass mark after 38 | 45 | 45 |

"Use the sample driving" is always seed 1, so a learner who presses it gets 38, then 47 with the clockwise lap. The other seeds stand for people who drive as well as it does.

Text to change: step 3, "the sample driver's network gets round from 38 of 50"; step 5, "With one lap clockwise: 47. With 37 takeovers as well: 47 again, no better for twice the examples. For another driver as careful as this one, takeovers took it from 40 to 49." Its quiz ("47, then 42 after adding 60 takeovers") describes something that can happen, and did in the study for less steady drivers; word it as an example, not as "in our runs".

**What the improve step says** after a test, besides the count: "45, against 44 before: more of the same." when only laps the same way were added and the count rose by three or fewer; "42, against 47 before: this change made it worse. Go back to the network before and try a different one."; and, when the takeovers are more than half as many as the laps' examples, "This one learned from 1,200 takeover examples. Short takeovers teach recovering; long ones teach your driving over again." The plan's line for "testing again without changing anything" is not needed: a network that has been tested offers no second test.

**What the report says is missing**, in this order: "Test your first network. Its count is your before."; "Pick a failed run of your first network and say what went wrong in it, in at least 15 words."; "Your first network got 38 of 50, so 45 passes. Teach it something more, and test the new network on the same 50 starts."; "Your first network got 33 of 50, so 41 passes. This one got 39." When nothing is: "This passes. From 38 to 47 of the same 50 starts." and **Hand in the report**.

## Other drivers

The learner is not the sample driver. `scripts/study-teach.mjs` models twelve other people, each at six seeds, as the sample driver with other habits. *Careful* has a steadier hand; *relaxed* and *sloppy* react later, steer less firmly and wobble more (0.25 s and 0.35 s); two keep 5 cm toward the block or 4 cm toward the outer wall; one looks too far ahead and cuts corners, one not far enough and turns late. The last five steer with keys, which turn fully or not at all: short taps, long presses, aiming at a spot ahead, the same with a reaction of 0.1 s, and long presses with a reaction of 0.35 s. Numbers are the lowest and highest of six seeds. "All" is three laps, takeovers and one lap clockwise.

| Driver | Nearest a wall, cm | 19 in 20 | From the start | Clockwise | 30: three laps | six | + takeovers | + clockwise lap | all |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **The sample driver** | 6.1 to 6.7 | 7.2 to 7.4 | laps, 19.2 to 19.3 s | touches, 2.7 to 3.7 s | 23 to 25 | 23 to 24 | 30 | 30 | 30 |
| Careful | 4.5 to 6.0 | 6.6 to 6.9 | laps, 19.3 s | touches, 3.2 to 3.7 s | 24 to 26 | 24 to 26 | 30 | 30 | 30 |
| Relaxed | touches (0 to 1) | 3.3 to 4.9 | laps, 19.0 to 19.6 s | touches, 3.1 to 3.8 s | 25 to 27 | 23 to 27 | 27 to 30 | 26 to 30 | 28 to 30 |
| Sloppy | touches (10 to 15) | 1.5 to 2.2 | laps 5 of 6 | laps 1 of 6 | 19 to 30 | 21 to 29 | 2 to 30 | 23 to 30 | 22 to 30 |
| Hugs the block | touches (0 to 1) | 3.1 to 4.3 | laps, 18.2 to 18.3 s | touches, 2.9 to 3.8 s | 17 to 23 | 20 to 22 | 30 | 23 to 28 | 28 to 30 |
| Hugs the wall | 0.2 to 2.8 | 2.9 to 4.2 | laps 5 of 6 | touches, 3.7 to 3.8 s | 19 to 27 | 26 to 29 | 29 to 30 | 18 to 30 | 28 to 29 |
| Cuts corners | touches (0 to 3) | 2.4 to 3.3 | laps, 19.4 to 19.5 s | touches, 2.7 to 4.0 s | 24 to 27 | 24 to 28 | 29 to 30 | 24 to 29 | 26 to 29 |
| Turns late | 4.7 to 7.1 | 7.1 to 8.2 | laps, 19.7 to 19.8 s | touches, 2.8 s | 26 to 28 | 27 to 30 | 30 | 29 to 30 | 29 to 30 |
| Taps keys | 2.7 to 4.7 | 5.3 to 6.7 | laps, 19.2 to 19.4 s | touches, 3.8 s | 25 to 27 | 25 to 28 | 29 to 30 | 27 to 29 | 29 to 30 |
| Holds keys | touches (0 to 1) | 2.8 to 4.3 | laps, 19.1 to 19.8 s | touches, 3.7 to 5.2 s | 27 to 30 | 28 to 29 | 28 to 30 | 27 to 30 | 28 to 30 |
| Aims with keys | 5.4 to 6.2 | 7.0 to 7.6 | laps, 20.1 to 20.3 s | laps 2 of 6 | 29 to 30 | 30 | 29 to 30 | 29 to 30 | 29 to 30 |
| Quick with keys | 6.9 to 7.4 | 7.8 to 8.1 | laps, 19.0 to 19.1 s | touches, 2.8 to 2.9 s | 24 to 29 | 23 to 27 | 30 | 29 to 30 | 30 |
| Slow on keys | touches (5 to 14) | 1.6 to 3.2 | laps 5 of 6 | laps 1 of 6 | 10 to 30 | 14 to 29 | 14 to 30 | 21 to 30 | 28 to 30 |

The same, for 10.3 and 10.5:

| Driver | Takeovers | Clockwise after takeovers | Clockwise after all | 20 starts, clean → varied: three laps | all |
| --- | --- | --- | --- | --- | --- |
| **The sample driver** | 6 to 7 (138 to 163) | laps, 20.5 to 21.2 s | laps, 19.0 to 19.3 s | 14 to 16 → 1 to 8 | 20 → 20 |
| Careful | 6 (135) | laps, 20.0 to 21.2 s | laps, 19.1 to 19.4 s | 15 to 17 → 6 to 8 | 20 → 20 |
| Relaxed | 20 to 50 (524 to 1310) | laps 4 of 6 | laps 5 of 6 | 16 to 18 → 3 to 12 | 18 to 20 → 12 to 18 |
| Sloppy | 30 to 46 (564 to 1061) | laps 2 of 6 | laps 4 of 6 | 15 to 20 → 2 to 12 | 14 to 20 → 0 to 8 |
| Hugs the block | 59 to 79 (1601 to 2123) | laps 4 of 6 | laps 4 of 6 | 10 to 14 → 0 to 2 | 18 to 20 → 6 to 15 |
| Hugs the wall | 54 to 64 (1471 to 1750) | touches, 2.6 s | laps, 19.2 to 19.7 s | 12 to 18 → 10 to 16 | 18 to 19 → 14 to 16 |
| Cuts corners | 84 to 85 (2223 to 2272) | laps 1 of 6 | laps 5 of 6 | 15 to 18 → 1 to 6 | 16 to 19 → 7 to 9 |
| Turns late | 6 (107) | touches, 2.7 to 2.8 s | laps, 19.7 to 19.9 s | 17 to 19 → 9 to 19 | 19 to 20 → 19 to 20 |
| Taps keys | 6 to 18 (134 to 417) | laps, 18.5 to 21.3 s | laps, 19.3 to 19.8 s | 16 to 18 → 7 to 14 | 19 to 20 → 18 to 20 |
| Holds keys | 10 to 64 (254 to 1544) | laps 2 of 6 | laps 4 of 6 | 18 to 20 → 7 to 17 | 18 to 20 → 9 to 16 |
| Aims with keys | 7 to 9 (146 to 176) | laps 3 of 6 | laps, 20.0 to 20.1 s | 19 to 20 → 10 to 20 | 19 to 20 → 13 to 20 |
| Quick with keys | 6 (88) | touches, 2.8 to 2.9 s | laps, 18.9 to 19.2 s | 15 to 19 → 8 to 12 | 20 → 20 |
| Slow on keys | 39 to 58 (915 to 1403) | touches, 3.7 to 5.3 s | laps 4 of 6 | 6 to 20 → 1 to 6 | 18 to 20 → 1 to 9 |

And 10.6's 50 starts on `corridor-l`. "Passes" counts, of six seeds, how often each of the three changes meets the pass rule (45, or 8 more than the first network):

| Driver | Three laps | + clockwise lap | + takeovers | both | Passes, of 6: + lap, + takeovers, both |
| --- | --- | --- | --- | --- | --- |
| **The sample driver** | 28 to 46 | 40 to 47 | 46 to 50 | 47 to 50 | 4, 6, 6 |
| Careful | 28 to 43 | 40 to 47 | 47 to 50 | 48 to 50 | 6, 6, 6 |
| Relaxed | 0 to 27 | 10 to 35 | 28 to 45 | 31 to 43 | 2, 6, 5 |
| Sloppy | 0 to 4 | 0 to 16 | 10 to 18 | 3 to 9 | 2, 6, 1 |
| Hugs the block | 21 to 31 | 12 to 23 | 20 to 43 | 28 to 39 | 0, 5, 2 |
| Hugs the wall | 24 to 36 | 7 to 34 | 30 to 46 | 32 to 45 | 0, 5, 4 |
| Cuts corners | 0 | 0 to 1 | 7 to 17 | 0 to 23 | 0, 5, 1 |
| Turns late | 30 to 45 | 37 to 49 | 47 to 50 | 48 to 50 | 4, 6, 6 |
| Taps keys | 10 to 36 | 27 to 41 | 45 to 50 | 45 to 48 | 3, 6, 6 |
| Holds keys | 6 to 38 | 4 to 42 | 34 to 43 | 35 to 44 | 1, 3, 3 |
| Aims with keys | 26 to 46 | 23 to 49 | 28 to 48 | 29 to 48 | 3, 4, 3 |
| Quick with keys | 28 to 47 | 39 to 48 | 48 to 50 | 49 to 50 | 5, 6, 6 |
| Slow on keys | 2 to 15 | 4 to 19 | 3 to 27 | 10 to 31 | 0, 2, 4 |

**What holds for all of them, and what does not.**

- *The network drives the corridor it was taught*: at every seed for ten of the thirteen, and at five of six for the two poorest drivers and for the one who hugs the outer wall. When it does not, the test says "Touched a wall at 5.3 s" and "The sample driver's network got round in 19.3 s here. Yours learned from your driving, and copies what was in it."
- *Clockwise it touches in the first corner*: true but for people whose laps wander a good deal, who sometimes get round (three of the drivers, at one or two seeds of six). The widget then says: "The sample driver's network touched a wall at 3.7 s here. Yours did better: your laps wandered more, so they showed it more of the corridor." The panel's answer stays (b), so the explanation should not say "as you saw".
- *Clearly fewer than 30*: **not for people who steer well with keys** (28 to 30 of 30 from the start). A key turns the rover fully or not at all, so their laps weave, and the examples show getting back to the middle all the time. That is the lesson's own point, and worth a sentence in 10.3: "If yours already got round from nearly all 30, look at your green trail: it weaves. Your laps are full of small recoveries."
- *Three more laps change little*: within 4 starts for eleven of the thirteen. For the slowest reactions, and for the one who hugs the wall, the later laps can teach a good deal more or less than the first (8 starts more at most, 7 fewer); the widget compares the two and names the touches in them.
- *Takeovers and a clockwise lap bring 28 or more*: for all but the sloppy driver and the one who cuts corners (22 and 26 at worst). Takeovers by somebody who touches walls teach touching walls: their own result can fall. The step still ends, because "Use the sample driver" is there and the lesson moves on whatever the count.
- *Varied worlds cost the three-lap network a third*: for most. Drivers who weave or turn late sometimes lose little. The recovered network loses at most two of 20 for the steady drivers; people whose laps touch walls or run close to them lose more, and the widget says what the sample driver's does.
- *10.6 can be passed*: by the 8-more rule even where 45 is out of reach. With takeovers it was passed at all six seeds by seven of the thirteen drivers. The driver who cuts corners gets stuck on the inner corner of the L, touching there again and again; that is the model, which never changes its line, not a person.

**The rover pulls while a person drives laps.** Its wheels are never quite equal: while the learner drives laps, the rover turns by itself at about 0.2 rad/s, now one way and now the other, and the learner corrects it without thinking. The examples hold the corrections and not the pull. Without it, the steadiest drivers got the worst networks: somebody who never strays shows no recoveries, and their network touched a wall even from its own start (0 to 17 of 30). With it, every steady driver's network laps, and gets round from 22 to 30. The idea is DART (Laskey and others, 2017). The sample driver has no pull, because its hand is unsteady already. A lesson need not mention it; if a learner asks why the rover drifts, the answer is: "Real wheels are never quite equal."

## What changed in the plan's rules, and why

With the plan's own settings, built here, the three-lap network was too good for the lessons: 26 to 27 of the 30 starts, and 17 to 18 of 20 clean against 13 to 16 varied, less than the third that 10.5 needs. Takeovers brought it to 27 to 29. The first four rows below were changed together to put that right: now 23 to 25, 14 to 16 against 1 to 8, and 30.

| Rule | The plan | Here | Why |
| --- | --- | --- | --- |
| Starts turned up to | 30° (45° in 10.6) | 45° everywhere | More starts turned toward a wall, which no careful lap shows. One spread for the whole chapter. |
| Sample driver | reacts in 0.25 s, firmness 10, wobble 0.15 | 0.2 s, 8, 0.1 | A driver who wanders less shows fewer recoveries, and so leaves the gap that 10.3 is about. |
| Varied worlds | walls, noise, lost readings, scale, slip, lag, late readings | the same, and a skid about every 4 s | A push that has to be recovered from is what a careful driver's examples lack, and what a real floor gives. |
| The sample driver takes over | nearer than 5 cm or turned more than 35°, for 1.5 s | nearer than 6 cm or turned more than 25°, until back in the middle, 0.5 to 1.5 s | Taking over late taught less, and 1.5 s at a time taught plain driving. |
| Keys | turn at 3 rad/s | 2 rad/s; the slider still reaches 3 | At 3 a key held a tenth of a second too long points the rover at the wall. |
| Practice starts in 10.6 | 20 | 20, half each way round, taking turns | Takeovers in one direction only taught one direction. |
| A practice start ends | with the lap | with the lap, a touch, or after 5 s of the network driving calmly | Watching it lap ten times is three minutes of nothing to do. |
| Training | a fixed step | the step shrinks to nothing over the 300 passes | The network no longer depends on which batch came last. |
| 10.3 step 1's run | one of 10.2's failed tests | one of 100 more starts | See step 1 above. |
| Laps by hand | as the learner steers | the rover pulls a little | See above. |
| The number of laps | a prop | fixed: three, three and one | No lesson uses another number. |

## How long training takes

300 passes over the examples, a few passes in every frame of the page, so that the curve can be watched falling and the page never waits. The time the widget gives is the work, not the wait.

| | 1,157 examples | 1,489 examples |
| --- | --- | --- |
| Chromium, a laptop | 0.08 to 0.10 s of work | 0.10 to 0.14 s |
| the same, processor slowed 4 times | 0.27 s | 0.33 s |
| slowed 6 times | 0.38 s | 0.48 s |
| Firefox and WebKit, the bare engine without a page round it | 0.11 s and 0.07 s | 0.13 s and 0.08 s |

With a picture between the passes it takes 1.3 to 1.4 s in every one of these rows, on purpose: at most four passes a frame, so that the curve is worth watching. Slowed 6 times, 2,500 examples (three laps and 37 takeovers) took 2.0 s. The page kept its 60 frames a second while training, and while driving by hand, at every speed tried. The test from 50 starts took 3.3 s at 6 times slower, at about 15 frames a second. These are a laptop slowed down, not a phone: no phone was measured.
