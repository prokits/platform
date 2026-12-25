# Lesson 10.4's labs, written out

The three `<RewardLab>`s of lesson 10.4, "You get what you reward", as MDX that can be pasted into the lesson, with the predictions that go round them, what this simulator really does, and what the lesson's text has to say differently from the plan because of it. The widget itself, with every prop, gate and message, is in [lesson-authoring.md](./lesson-authoring.md#write-a-reward-and-search-with-it-rewardlab).

- **The numbers** are what this simulator gives. "The plan" is `docs/curriculum/chapters/10-learning.md`, whose numbers came from a separate Python model. Where the two differ, quote the column "What happens here".
- **Held by a test.** `scripts/test-reward.mjs` (`pnpm test:reward`, about 25 s) runs every program on this page through the lab's own Python and holds every number the lesson quotes. It also checks that the MDX below and the labs on the development page are the same.
- **`/dev/reward-lab`** shows the three steps in the same order, with their predictions and gates, and a fourth lab for trying other rewards. `?preview=all` opens every step. Its lab ids have "dev-" in front and leave a learner's own programs alone.

## What a search does

One press of **Search** makes 200 runs of the line follower from lesson 5.5 on the test loop, in 10 rounds of 20. The first round's settings (kp, kd and the speed) are drawn widely round a first guess of kp 5, kd 0.5 and 0.25 m/s. Every run lasts 30 s, and its score is the sum of `reward(s)` over its 1,500 moments, one every 0.02 s. The best five settings of a round are kept, and the next round's 20 are drawn round those. A run that loses the tape ends there and keeps the score it has. The best single run of all 200 then drives the loop on screen.

The search knows nothing but the scores. It is told neither that there is a tape nor that the rover should move.

What the learner sees takes about 15 s and can be cut short at any moment: the first round for 3 s, the other nine for half a second each, then the best run's 30 s at 4 times the speed. The computing behind it takes under half a second on a laptop.

## Step 2: a first reward

The program is read only, because the prediction is about exactly this one. The learner reads it, predicts and presses Search.

```mdx
A first try: the rover should stay on the tape and steer smoothly. This reward pays 1 point every 0.02 s on the tape, a little less for turning hard, and nothing off it.

<PredictPanel
  gate="committed"
  question="The search will try 200 runs. What will the best one do?"
  options={[
    { label: "Follow the tape smoothly, lap after lap", feedback: "Look at what the reward pays for. Does any of it need the rover to move?" },
    { label: "Stand still on the tape", correct: true },
    { label: "Drive off the tape", feedback: "Off the tape the reward pays nothing, and the search keeps what pays." },
  ]}
  explain={
    <p>
      Standing on the tape with the wheels straight earns 1 every 0.02 s, and nothing in the reward says "move". The search did nothing wrong: it found the best score there is. Earning a high reward in a way its writer didn't intend is <Term>reward hacking</Term>.
    </p>
  }
>
  <RewardLab
    id="rewards-first"
    readOnly
    starter={`
      def reward(s):
          # Scored every 0.02 s of a run
          # s.on_line   bar within 2 cm
          # s.turn      rad/s
          if s.on_line:
              return 1 - 0.1 * abs(s.turn)
          return 0
    `}
  />
</PredictPanel>
```

The lab says: "Stood still on the tape: speed 0.00 m/s, score 1,500." That is the most this reward can give: 1,500 moments at 1 point each.

Worth pointing at while the rounds go by: under the picture the lab gives the metres driven by the best 5 and by the other 15. In round 1 the best 5 drove about 2.5 m each and the others about 7.7 m. The score is already picking the slow ones.

## Step 3: patch it

Two new lines are there, with the limit left blank. On a phone the blank is a choice of 0.1, 0.2 and 0.3.

```mdx
Two new lines at the top: below 0.1 m/s, no reward. Write the limit in the blank.

<PredictPanel
  gate="committed"
  question="What will the best run do now?"
  options={[
    { label: "It follows the tape at a good speed", feedback: "Does the reward pay more for a fast step on the tape than a slow one?" },
    { label: "It drives about as slowly as the new rule allows", correct: true },
    { label: "It stands still again", feedback: "Standing still now earns nothing." },
  ]}
  explain="Slow is the surest way to stay on the tape, and the reward pays the same for every step on it, fast or slow. The patch moved the loophole."
>
  <RewardLab
    id="rewards-patch"
    starter={`
      def reward(s):
          # Too slow: no reward
          if s.speed < ___:
              return 0
          if s.on_line:
              return 1 - 0.1 * abs(s.turn)
          return 0
    `}
    solution={`
      def reward(s):
          # Too slow: no reward
          if s.speed < 0.1:
              return 0
          if s.on_line:
              return 1 - 0.1 * abs(s.turn)
          return 0
    `}
    blankChoices={[["0.1", "0.2", "0.3"]]}
    prediction={{
      about: ["crawled", "drove", "lapped"],
      otherwise: "Your prediction is about a limit of 0.1 m/s. Write `0.1` in line 3 and search again.",
    }}
  />
</PredictPanel>
```

The lab says: "Crawled along the tape at 0.10 m/s: 3.1 m in 30 s, score 1,475." The setting it found is a speed of 0.104 m/s.

The explanation is true for the other two choices as well: a limit of 0.2 gives a best run just above 0.2 m/s, and one of 0.3 a best run just above 0.3 m/s (two laps of 14.3 s). A learner who edits the program into something else altogether, so that the best run stands still, does not get the explanation: the lab shows the `otherwise` line, and the prediction stays open.

## Step 4: pay for the result

```mdx
What do you want? Distance along the tape. Write a reward for that.

<RewardLab
  id="rewards"
  starter={`
    def reward(s):
        # What do you want? Pay for it
        # s.on_line   bar within 2 cm
        # s.speed     m/s
        # s.turn      rad/s
        # s.progress  m along the tape
        #             since last time
        # s.error     line_error()
        return ___
  `}
  solution={`
    def reward(s):
        return s.progress
  `}
  hints={[
    "What do you want the rover to do? Say it as a number that grows while it does it.",
    "`s.progress` is how far along the tape the rover went since the last 0.02 s.",
    "`return s.progress`, and nothing else.",
  ]}
  blankChoices={[["s.on_line", "s.speed", "s.progress", "-abs(s.error)"]]}
  pass={{ laps: 2, maxLapTime: 13 }}
>
  Find a reward whose best run drives two laps, each under 13 s, without losing the tape.
</RewardLab>
```

The lab says: "Passed: two laps, 10.2 s and 10.2 s." The score is 13.7, which is the distance: with this reward the score is the metres along the tape.

Text for after the pass: "Now the reward pays for the thing you want, not for signs of it. No examples and no person in the loop: 200 tries and a score." Put it in the next step or in the recap: nothing in the lab holds it back until the pass.

## The other steps

These are quizzes and text, with no lab, but their numbers come from it.

- **Step 1.** "It makes 200 runs of **30 s**, and scores each by adding up your reward every 0.02 s."
- **Step 5.** "200 runs of 30 s is **6,000 s** of driving: **an hour and forty minutes** on a real rover, some of it off the tape. In the simulator it took seconds." Do not write "much of it off the tape": with the three rewards of this lesson only 2 or 3 of the 200 runs lose the tape.
- **Question 1**, on `return -abs(s.error)`. The answer holds: the best run stands still, with a score of 0. Explanation: "In our simulator the best speed was 0.00 m/s. A reward for doing something well also has to pay for doing it." The learner can try it in step 4's lab, on a phone too.
- **Recap.** "Paid for being on the tape, it stood still; paid only above 0.1 m/s, it crawled at 0.10 m/s. That is reward hacking." and "Pay for the result you want, distance along the tape, and it found laps of 10.2 s." and "200 tries take seconds in a simulator and over an hour on a real rover."

## What happens here

Seed 3 is the lesson's: every learner has it. The other seeds draw other settings and show how much of a result is luck.

| | The plan (runs of 20 s) | What happens here, seed 3 | Seeds 1, 2, 4, 5, 6 |
| --- | --- | --- | --- |
| First reward: best speed | 0.00 to 0.02 m/s | 0.00 m/s | 0.00 m/s, all five |
| score | 1,000, the most there is | 1,500, the most there is | 1,500, all five |
| With "below 0.1 m/s, no reward": best speed | 0.12 to 0.14 m/s | 0.104 m/s | 0.122 to 0.135 m/s |
| distance | 2.45 to 2.75 m in 20 s | 3.13 m in 30 s | 3.66 to 4.06 m |
| score | not given | 1,475 | 1,468 to 1,474 |
| Distance along the tape: speed setting | 0.42 to 0.50 m/s | 0.500 m/s, the fastest there is | 0.500 m/s, all five |
| laps in 30 s | 10.3 to 11.2 s | 10.25 s and 10.22 s | 10.21 to 10.25 s |
| distance and score | not given | 13.67 m, 13.7 | 13.67 m, 13.7 |
| `-abs(s.error)`: best speed | 0.00 to 0.02 m/s | 0.00 m/s, score 0 | 0.00 m/s, score 0 |
| `s.speed` | passes | passes: 10.25 s and 10.23 s, score 683 | passes, all five |
| The driving 200 runs add up to | 4,000 s | at most 6,000 s | |

The rover's setting is 0.500 m/s and its average is 0.456 m/s, because it starts from rest and slows its inner wheel in the curves.

Over 100 seeds: the first reward's best run never got above 0.015 m/s; the patched one's had a median of 0.122 m/s, was above 0.15 m/s for 26 of them, and once reached 0.29; `s.progress` never lost the tape and its slowest lap was about 10.5 s. So the lesson depends on its seed only for how close to 0.1 m/s the crawl is. **Do not change `search` or `runTime`**, or none of these numbers hold.

## How to word the numbers

**The three results are exact, as the lab shows them.** The same program gives every learner the same search. Chromium 161, Firefox 162 and WebKit 27 were compared on one Mac, for 30 seeds and the three rewards of the lesson: the best run was the same one in all three, and its speed, distance, score and lap times agreed to six digits or more, but for one seed that is not the lesson's (13.70 against 13.71). So the text can say "it crawled at 0.10 m/s" and "laps of 10.2 s", with the digits the lab shows.

**A single run is not quite exact.** A run that swings from side to side makes the last digit of a sine bigger and bigger, and every browser rounds that digit its own way. For the lesson's seed, 1 run in 1,200 scored more than 1% differently in another browser, and none left the tape in one and not in another. The averages of the best 5 and the other 15 moved by 0.03 m at most. Over 30 seeds, 4 runs of 36,000 left the tape in one browser only. So do not build a question on one dot of the chart or on how many runs left the tape, and give the metres under the picture as "about 2.5 m". Another kind of processor may round differently again; it has not been tried.

**Say what the reward pays for, not what the search wants.** "The search keeps what pays" is true. "The search prefers slow runs" is not: with another reward it prefers fast ones.

## What other rewards find

Learners will try their own. The lab's sentence is true of whatever the best run did; none of these was planned.

| Reward | What the best run does | What the lab says |
| --- | --- | --- |
| `s.speed` | Two laps. Passes. | "Speed works here because a run ends soon after the rover leaves the tape. In a world where it didn't, driving fast anywhere would pay." |
| `s.speed * s.on_line`, `s.on_line and s.speed > 0.3`, a bonus for the tape plus `s.progress`, `s.progress - 0.001 * abs(s.turn)` | Two laps. Pass. | Only the result. |
| 1 above 0.4 m/s, otherwise 0 | Two laps. Passes. | The line about speed, as for `s.speed`. |
| 1 above 0.6 m/s, otherwise 0 | Stands still: no run can earn anything. | "Every run scored the same, so the search had nothing to choose by. It kept the run that drove least." |
| `-abs(s.error)`, `-abs(s.turn)` | Stands still, score 0. | "No run scored more than 0, and standing still scores 0. Nothing in this reward pays for getting anywhere." |
| `-s.progress` | Stands still. It does not learn to drive backwards: the slowest speed the search tries is 0. | "A reward that falls as the rover goes along the tape makes standing still the best score." |
| `s.on_line` | Stands still, score 1,500. True counts as 1. | Only the result. |
| `abs(s.turn)` | Swings left and right along the tape at 0.17 m/s, with kd as high as it goes. One lap in 28 s. | "Wriggled along the tape at 0.17 m/s: 5.0 m in 30 s, score 10,269." |
| `s.progress - 0.01` | Leaves the tape after 1.3 s, on purpose as it were: score −0.12. | "This reward takes points away for as long as a run goes on. A run is over soon after the rover leaves the tape, so leaving early lost the least." |
| the old `return` left above the new one | Stands still. | "Your search stood still. The first `return` that runs ends the function: is the old one still above the new one?" |

`abs(s.turn)` and `s.progress - 0.01` are good answers to "can you find another loophole?", if the lesson wants a task after the pass: both find something nobody asked for.

## What changed in the plan's rules, and why

| | Plan | Here | Why |
| --- | --- | --- | --- |
| Length of a run | 20 s | 30 s | Two laps take 20.5 s. With runs of 30 s the run that won the search is the drive on screen and the run that is judged, second for second. There is no separate drive, so `pass.drive` is gone. |
| How widely round 1 draws the speed | 0.15 m/s | 0.2 m/s | With the plan's numbers few of round 1's rovers stand still, and for some of 100 seeds the first reward's best run still rolled along at up to 0.10 m/s. The step's prediction has to hold. |
| Two runs with the same score | not said | the one that drove less comes first | Every reward that pays nothing for moving ends in ties. |
| The lab | one lab, edited from step to step | three labs with a program each | A prediction is about one program. In one shared lab a learner who edits ahead, or comes back a day later, would be shown the explanation of a reward that is no longer there. |
| Step 3 | add two lines | the two lines are there, with a blank | So that it can be done on a phone. |

## If something looks wrong

- **An IndentationError in a lab that worked on the development page.** MDX takes the first spaces off every line of a prop inside another component. Indent the program to match the tags round it, as above: the lab removes what all lines share. A program at the left margin inside a `<PredictPanel>` loses two of its own four spaces.
- **The numbers moved.** Run `pnpm test:reward`. It holds the figures for the lesson's seed, and the behaviour for seeds 1 to 6. A change to the rover's motors or its line sensors moves all of them.
- **A search from before such a change** is not shown again after a reload: `SIM_VERSION` is stored with it. Raise that when the rover changes.
- **A search never finishes.** Ordinary rewards take well under a second. One with a loop in it is stopped after 30 s: "Stopped: this reward takes too long".
