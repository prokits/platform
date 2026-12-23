# Chapter 4: Sensing a messy world

Chapter slug `sensing`. Six items (two lessons, three labs, one checkpoint), 81 minutes.

## Arc

- **Opening failure.** The last step of 3.5: `forward(4)` with encoders, down a corridor 0.8 m wide. Both wheels count the same, tick for tick, and the rover scrapes the left wall after 2.9 m. Counting is not enough; the rover must look.
- **Through-line.** A sensor's number is a measurement with habits. A distance sensor times an echo, so it misses what sends the echo elsewhere (a wall at a glancing angle, a soft cushion) or what its beam passes (glass for light, a thin leg beside a laser's line). Every reading wobbles, and now and then one is wildly wrong. Averages calm the wobble but are dragged by wild readings; medians ignore them; both make the robot learn about the world late. A scanner gives a ring of distances that the code can search. And seeing is not stopping: between a reading and standing still, the rover travels a distance set by its speed, its sensor, its filter, its loop and its motors.
- **True at the end.** (1) Distance = 343 m/s × echo time ÷ 2; 1 m means 5.8 ms. (2) Sonar loses a flat wall turned more than about 20° from square-on; lidar sees through glass; both have a minimum and a maximum range (the rover's is 2 m). (3) Noise is described by a mean and a spread (here about 0.01 m); one outlier can stop a rover a metre early. (4) A window of N readings lags by about (N − 1) ÷ 2 readings; a median of 5 at 20 readings a second ignores single glitches and lags 0.1 s. (5) Reading i of a scan points at i × 360° ÷ count, counter-clockwise from straight ahead. (6) Stopping distance ≈ speed × reaction time + speed × braking lag, about 0.16 s × speed for this rover, so the stop point must move with speed.
- **Misconceptions defused.** "Sensors report the truth" (4.1, 4.2: blind spots and wobble). "No echo means nothing is there" (4.1: the corridor wall the sonar never heard). "Averaging always helps" (4.3: the average dragged by one glitch, and the lag of a long window). "A scanner sees everything around it" (4.4: the glass door). "If it sees the wall in time, it stops in time" (4.5: the same rule stops 7 cm further on at full speed).
- **Scope fences.** No Kalman filter (a `Reveal` in 4.3 may name it as "a filter that also knows how the robot moves", nothing more). No probability distributions by name beyond "a hump" (the bell curve is used, not derived, in 7.5). No proportional control: the fix in 4.5 is a better stop point, not a speed that falls with distance (5.2). No cameras.
- **Failure that leads on.** The last step of 4.5: the rover stops 0.30 m from a box, and then someone pushes the box toward it. The program has stopped, and the box runs into it. Stopping is not holding.

## Shared setup for this chapter

- **The rover.** As chapter 3, plus: the front distance sensor produces 20 new readings a second and holds the last one in between (`rangeRate: 20`, widgets.md S10), with noise of spread 0.01 m from 4.2 on. 4.1's opener uses the sonar model (`rangeModel: "sonar"`: a 30° cone that loses walls turned more than about 20°). From 4.4 the rover also has a 36-beam scanner (`scanner: 36`).
- **Glitches.** Where a lesson says "glitches on": `rangeOutliers: { short: 0.03, dropout: 0.03 }`: 3% of readings are a false short reading between 0.03 and 0.30 m, and 3% are a missed echo that reads 2.00 m.
- **Numbers used all chapter.** Sound travels 343 m/s; 1 m there and back takes 5.83 ms. The rover's sensor reads 2.00 m when it hears nothing (`robot.RANGE_MAX`). The 1.5 stop loop (`while robot.range() > 0.3`, half speed, `sleep(0.05)`) stops at about 0.29 m with no glitches; with glitches on it stops early (1.2 to 1.5 m from the wall) in 9 runs out of 10. With a median of the last 5 readings it stops between 0.25 and 0.28 m in all of them. At full speed (0.5 m/s) that median loop stops at about 0.23 m: reaction about 0.15 s, braking 0.01 s.
- **Widgets.** `RangeProbe`, `FilterScope`, `ScanView`, `ClipQuiz`, `BatchRunner`, `DriveRoom`, `PredictPanel`, `CodeLab` (widgets.md); `Sort`. Lesson-local: `StopTimeline` (4.5).
- **Worlds** (definitions also in widgets.md section 6): `encoder-corridor`, `wall-1m`, `outlier-corridor`, `scan-room`, `one-box`, `glass-door`, `dock-wall`, `moving-box`; for the checkpoint clips also `pad-strip`, `doorway`, `open-floor`, `l-route`, `angled-wall`, `facing-down`.

---

## 4.1 `blind-spots`: What a distance sensor sees

- **Kind** lesson. **Minutes** 13. **Hardware** yes.
- **Summary** Turn a wall until the echo misses the sensor, and learn where distance sensors lie.
- **Objective.** The learner can turn an echo time into a distance (distance = 343 m/s × time ÷ 2), predict where sonar and lidar will miss something that is there (a glancing wall, a soft surface, glass, a thin object, too close, too far), and choose a sensor for a job.
- **Prerequisites.** `square`, `first-loop`.
- **Python introduced.** None.

### Steps

1. **Watch it fail.** "Chapter 3 ended in this corridor. This time the rover looks: it stops if anything is within 0.30 m ahead."
   Interactive: `DriveRoom` (`scene="encoder-corridor"` with `rover: { rangeModel: "sonar" }`, `control="auto"`, behaviour `{ type: "python", code: "while robot.range() > 0.3:\n    robot.wheels(0.5, 0.5)\n    sleep(0.05)\nrobot.stop()" }`, `show: { range: true, trail: true }`, readouts range). The rover drifts left and scrapes the wall after 2.9 m, wheels still turning; the readout shows "2.00 m" the whole way. Text: "It was looking the whole time. It never heard the wall it was scraping."
2. **Predict.** "The sensor sends a click of sound and times the echo. Sound covers 343 m every second. The wall is 1 m away. How long until the echo comes back?"
   Interactive: `PredictPanel` wrapping `RangeProbe` (`sensor: "sonar"`, wall square-on at 1 m, `timeOfFlight: true`). Options: (a) "2.9 ms" — feedback: "That gets the sound to the wall. It has to come back too." (b) "5.8 ms" (correct) (c) "343 ms" — feedback: "In 343 ms sound travels about 118 m." (d) "1 second" — feedback: "Sound is much faster than that over a metre." Run: the ping travels out, the echo returns, the timeline reads 5.83 ms.
3. **Name it.** Measuring distance by timing how long a pulse takes to come back is <Term>time of flight</Term>. `Callout tone="math"`: "Distance = 343 m/s × echo time ÷ 2. Divide by 2 because the sound goes there and back." Then `NumericAnswer` "An echo returns after 8.75 ms. How far is the wall?" answer 1.50, unit m, tolerance 0.01. Explain: "343 × 0.00875 ÷ 2 = 1.50 m."
4. **Predict: turn the wall.** "Now turn the wall away from square-on. At what angle does the sensor stop hearing it?"
   Interactive: `PredictPanel` with `guess` (label "Angle when the echo is lost", min 0, max 90, step 1, unit degrees, `answer: "measured"`, tolerance 5), wrapping step 5's probe.
5. **Play.** "Turn it and watch the sound."
   Interactive: `RangeProbe` (`sensor: "sonar"`, `objects: ["wall"]`, `wallAngle: [-80, 80]`, `showRays: true`). Sampled rays bounce off like balls; past about 20° every echo leaves sideways and the reading jumps to "2.00 m (no echo)". Gate: `found: ["angled-wall"]`. Surprise: the sensor does not report "far away"; it reports "nothing", while the wall is 1 m in front of it.
6. **Name it.** A place or angle where a sensor cannot detect something that is there is a <Term>blind spot</Term>. Back in the corridor, the rover met the wall at 12°, so the wall was 78° from square-on to the sensor: far past 20°.
7. **Play: more blind spots.** "Find something the sonar hears and the laser misses, and something the laser sees and the sonar misses."
   Interactive: `RangeProbe` (`sensor: "both"`, `objects: ["wall", "glass", "cushion", "post"]`, draggable). Glass: sonar hears it, the lidar beam passes through. Cushion: sonar hears nothing, lidar sees it. A 2 cm chair leg off to one side: inside the sonar's cone it answers; the lidar's thin beam misses it. Dragging anything within 2 cm of the sensor reads the minimum, 0.02 m. Gate: `found: ["glass", "cushion", "too-close"]`.
8. **Sort.** "Which sensor can miss each of these?"
   Interactive: `Sort` with buckets "Sonar can miss it", "Lidar can miss it", "Both can miss it". Items: "A glass door" (lidar); "A thick cushion" (sonar); "A wall you approach at a shallow angle" (sonar); "A thin chair leg beside the beam" (lidar); "A box 3 m away" (both: the rover's sensors read at most 2 m); "A box 1 cm from the sensor" (both: closer than the minimum).
9. **Twist: a doorway that looks like a wall.** "The rover drives straight at the middle of a 0.5 m doorway. From 1.5 m away, what does the sonar read?"
   Interactive: `PredictPanel` wrapping `RangeProbe` (`sensor: "both"`, `objects: ["doorway"]`, the sensor on a slider from 2.0 to 0.3 m away). Options: (a) "2.00 m: it sees through the gap" (b) "About 1.5 m: it hears the wall around the doorway" (correct) (c) "Half one, half the other". Explain: "The cone is 30° wide. At 1.5 m it is 0.8 m across, wider than the gap, so the door frame answers first. Closer than about 0.93 m the cone fits through and the sonar sees the room beyond. The laser beam sees through the gap from any distance."
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `square`).
12. **Recall question 3** (brings back `first-loop`).

### Questions

1. (This lesson) "An echo returns 2.9 ms after the click. How far away is the object?" `NumericAnswer` answer 0.50, unit m, tolerance 0.01. Explain: "343 × 0.0029 ÷ 2 = 0.497 m, about 0.50 m."
2. (Brings back `square`) "In 3.5, twenty rovers drifted apart running the same square. Why would a distance sensor help more than better encoders?"
   - "It measures the world, so the rover can correct errors it has built up" (correct)
   - "Sensors have no noise" — feedback: "They do (next lesson). But a sensor's errors do not pile up over the trip the way drift does."
   - "Encoders cannot count fast enough" — feedback: "They count every tick. They count the wheel, not the floor."
   Explain: "Encoders tell the rover what it did. A sensor tells it where things are now."
3. (Brings back `first-loop`) "Your 1.5 loop stopped 0.30 m from a wall using `robot.range()`. If the wall had been glass and the sensor a lidar, what would have happened?"
   - "It would have driven into the glass" (correct)
   - "It would have stopped at 0.30 m as before" — feedback: "The laser passes through glass, so the reading stays large."
   - "It would have stopped early" — feedback: "Nothing reflects the beam early; it reads the room beyond the glass."

### Recap

- A distance sensor times an echo: distance = 343 m/s × time ÷ 2.
- Every sensor has blind spots: sonar loses glancing walls and soft things; lidar passes glass and thin things beside its beam; both have a minimum and a maximum range.
- "No echo" means "heard nothing", not "nothing there".

### Media

- HC-SR04 ultrasonic sensor photo (CC BY-SA 3.0, Wikimedia Commons, `File:HC_SR04_Ultrasonic_sensor_1480322_3_4_HDR_Enhancer.jpg`) as a `Figure` in step 2: "One speaker clicks, the other listens."
- Time of flight diagram (CC BY-SA 4.0, `File:20200501_Time_of_flight.svg`) beside step 3.
- Scanning lidar animation (public domain, `File:LIDAR-scanned-SICK-LMS-animation.gif`) in step 7, captioned "A lidar times a laser pulse instead of sound."

### Optional hardware

Any robot with a distance sensor (tier 1). Open `<LiveRange seconds={8} title="Distance ahead" />`. Stand a large book or a box 50 cm in front of the sensor, square-on, then turn it slowly. Note the angle at which the reading jumps to its maximum and compare it with the simulator's 20° (cheap sensors vary from about 15° to 30°). Then try a cushion, a woolly jumper, and a window at the same distance. Most learners find the cushion reads far too long or nothing at all.

---

## 4.2 `noise`: Every reading wobbles

- **Kind** lab. **Minutes** 14. **Hardware** yes.
- **Summary** Collect readings into a list and describe their wobble with an average and a spread.
- **Objective.** The learner can collect sensor readings into a Python list, compute their mean and spread, read a histogram, and explain why noise moves a stopping point a little while one outlier moves it a lot.
- **Prerequisites.** `blind-spots`, `counting-turns`.
- **Python introduced.** Lists: `[]`, `append`, `len`, `sum`; `for` over a list.

### Steps

1. **Hook.** The rover sits facing a wall exactly 1.00 m away and prints ten readings, one every 0.05 s: 1.004, 0.991, 1.012, 0.998, 1.007, 0.986, 1.001, 1.015, 0.995, 1.003 (the seeded run prints these).
   Interactive: `CodeLab` (world `wall-1m`, read-only, `autoRun`). Then `Quiz` "Which reading is right?"
   - "The first one" — feedback: "The first reading is no more special than the others."
   - "The one that comes up most often" — feedback: "No value repeats exactly; and even the most common value is not the truth."
   - "None of them exactly" (correct)
   Explain: "The wall is 1.000 m away. Every reading is a few millimetres off, in no particular direction."
2. **Predict.** "Take 200 readings and draw a bar chart of how often each value comes up. What shape will it be?"
   Interactive: `PredictPanel` wrapping `FilterScope`. Options: (a) "Flat: every value equally often" — feedback: "Small errors are much more common than large ones." (b) "One hump, centred near 1.00 m" (correct) (c) "Two humps, one each side of 1.00 m" — feedback: "Nothing pushes readings away from the middle." (d) "A single spike at exactly 1.00 m" — feedback: "That would mean no wobble at all."
3. **Play.** "Change the noise and the rate. Watch the hump."
   Interactive: `FilterScope` (`signal: "still"`, `filters: ["none"]`, `histogram: true`, `sliders: ["noise", "rate"]`). Gate: the learner has moved the noise slider. Surprise: more noise widens the hump, but its middle stays on the true distance.
4. **Name it.** Random wobble in readings of something that is not changing is <Term>noise</Term>. How many new readings a sensor makes per second is its <Term>sample rate</Term> (20 here). A bar chart of how many readings fell in each range of values is a <Term>histogram</Term>. The sum of the readings divided by how many there are is the <Term>mean</Term>. How far readings typically sit from the mean is the <Term>spread</Term>.
   `Callout tone="math"`: "Mean = sum ÷ count. Spread: for each reading, take its distance from the mean and square it; average those squares; take the square root. This is the standard deviation."
5. **Code it: the mean.** "Collect 50 readings into a list and compute their mean."
   Interactive: `CodeLab` task 1 (see Code). A list is introduced in one sentence: "A list holds many values in order; `append` adds one to the end, `len` counts them, `sum` adds them up."
6. **Read the histogram.** "From the hump in step 3 at the starting noise, about how big is the spread?"
   Interactive: `NumericAnswer` answer 0.01, unit m, tolerance 0.003. Explain: "About two thirds of readings fall within one spread of the mean: here, between 0.99 and 1.01 m."
7. **Code it: the spread.** "Now compute the spread with a loop."
   Interactive: `CodeLab` task 2 (see Code).
8. **Twist: one bad reading.** "Four rovers run your 1.5 stop loop at half speed toward a wall. Three have ordinary noise. One also has glitches."
   Interactive: `BatchRunner` (`scene="outlier-corridor"`, program `{ type: "python", code: <the 1.5 stop loop> }`, four lanes: "Noise" with seeds 1 to 3 and glitches off, "Noise and glitches" with seed 1 and glitches on). The three noisy lanes stop between 0.28 and 0.30 m; the glitchy lane stops 1.34 m from the wall, at the moment one reading said 0.12 m. A reading far from all the others, often caused by a glitch, is an <Term>outlier</Term>. Text: "Wobble moves the stop a little. One wild reading moves it a lot. Next lesson deals with both."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `blind-spots`).
11. **Recall question 3** (brings back `counting-turns`).

### Code

**Task 1 (step 5): the mean of 50 readings.**

World `wall-1m`: a 2.0 × 1.0 m room, walled. Start (−0.6, 0, 0). A wall across the room (rect, 0.1 m thick) whose near face is 1.00 m from the rover's front. Range noise 0.01 m, 20 readings a second. Variants: seeds 1 to 3.

Starter:

```python
readings = []                      # an empty list
for i in range(50):
    readings.append(robot.range())
    sleep(0.05)                    # the sensor makes a new reading every 0.05 s

average = ___
print("mean:", round(average, 3), "m, from", len(readings), "readings")
```

Reference solution: `average = sum(readings) / len(readings)`.

- **Pass criteria.** In each variant: `expr` `len(readings) == 50`; `expr` `abs(average - sum(readings) / len(readings)) < 1e-9` (label "`average` is the mean of your readings"); `expr` `abs(average - 1.0) < 0.005`; finishes within 5 s.
- **Hints.** (1) "The mean is the total divided by how many there are. Which two list tools give you those?" (2) "`sum(readings)` adds them all; `len(readings)` counts them." (3) "`average = sum(readings) / len(readings)`"
- **Likely wrong programs and what the learner sees.**
  - `average = sum(readings) / 50`: passes; a note says "`len(readings)` keeps working if you change the count."
  - `average = readings / 50`: Python's error, rewritten: "A list cannot be divided by a number. Add the readings up first with `sum(readings)`."
  - `sleep` removed from the loop: all 50 readings are identical, because they were taken in the same instant; the console note says "All 50 readings are the same: no time passed between them. The sensor makes a new reading every 0.05 s."

**Task 2 (step 7): the spread.**
"Add up the squared distances from the mean, then finish the spread."

Starter (appended to task 1's code):

```python
total = 0
for r in readings:
    total = total + ___
spread = (total / len(readings)) ** 0.5
print("spread:", round(spread, 4), "m")
```

Reference solution: the blank is `(r - average) ** 2`.

- **Pass criteria.** In each variant: `expr` `abs(spread - (sum((r - average) ** 2 for r in readings) / len(readings)) ** 0.5) < 1e-6` (label "`spread` is the standard deviation of your readings"); `expr` `0.005 < spread < 0.02`.
- **Hints.** (1) "For each reading, how far is it from the mean?" (2) "Square that distance, so readings below the mean count as much as readings above it." (3) "`total = total + (r - average) ** 2`"
- **Likely wrong programs.** `(r - average)` without squaring: the ups and downs cancel, the spread comes out near 0; the note says "Your differences cancelled out. Square each one so every wobble counts." `r ** 2`: the spread comes out about 1.0 m; the note says "That is the size of the readings, not their wobble. Subtract the mean first."

### Questions

1. (This lesson) "Five readings: 0.98, 1.02, 1.00, 0.99, 1.01. What is their mean?" `NumericAnswer` answer 1.00, unit m, tolerance 0.001.
2. (Brings back `blind-spots`) "A reading of exactly 2.00 m appears in the middle of readings near 0.60 m. What is the most likely cause?"
   - "A missed echo: the sensor heard nothing and reported its maximum" (correct)
   - "The wall moved 1.4 m away and back in 0.1 s" — feedback: "Walls do not move like that. The sensor's maximum is 2.00 m."
   - "Noise" — feedback: "Noise here is about a centimetre. A jump of 1.4 m is a glitch."
3. (Brings back `counting-turns`) "Encoders are sensors too. What is the smallest change in distance the rover's encoders can notice?"
   - "One tick: about 0.58 mm" (correct)
   - "One wheel turn: about 21 cm" — feedback: "Each slot in the disc counts, 360 per turn."
   - "Nothing: encoders are exact" — feedback: "They count in steps of one tick, and they miss slip entirely."

### Recap

- Readings wobble around the truth; a histogram of many readings is a hump centred near it.
- The mean says where the hump is; the spread says how wide it is.
- Lists collect readings: `append`, `len`, `sum`.
- Ordinary noise nudges a decision; a single outlier can wreck it.

### Media

- None beyond the interactives.

### Optional hardware

Any robot with a distance sensor (tier 1). Put the robot 1 m from a flat wall. Switch the code lab to "Robot" and run tasks 1 and 2 on it, with `range(200)` instead of `range(50)`. Compare your spread with the simulator's 1 cm: most ultrasonic sensors give 2 to 10 mm against a hard wall and much more against a sofa. Look for outliers: a cheap sensor usually gives a few in 200.

---

## 4.3 `smoothing`: Smoothing costs time

- **Kind** lab. **Minutes** 15. **Hardware** no.
- **Summary** Compare an average and a median on a noisy signal, and measure the delay each one adds.
- **Objective.** The learner can compute a moving average and a median over a window, explain why a median ignores a single outlier while an average is dragged by it, estimate a window's lag as (N − 1) ÷ 2 readings, and write `median_of()` and use it in a stop loop.
- **Prerequisites.** `noise`, `same-command`.
- **Python introduced.** `sorted`, integer division `//`, indexing `s[i]`, slicing `readings[-5:]`.

### Steps

1. **Watch it fail.** "Last lesson ended here. With glitches, the stop loop stops early most of the time."
   Interactive: `BatchRunner` (`scene="outlier-corridor"`, glitches on, the 1.5 stop loop, four lanes, seeds 1 to 4). Three lanes stop 1.2 to 1.5 m from the wall; one stops at 0.29 m.
2. **Predict.** "The last five readings were 1.00, 1.01, 0.12, 0.99, 1.00. Which summary ignores the glitch?"
   Interactive: `PredictPanel` (stands alone, shows the five readings as dots). Options: (a) "Their average" — feedback: "The average is 0.82 m: the glitch drags it 18 cm." (b) "The middle one, once they are sorted" (correct) (c) "Both ignore it equally" — feedback: "Work them out: 0.82 m against 1.00 m." Explain: "Sorted: 0.12, 0.99, 1.00, 1.00, 1.01. The middle one is 1.00. One wild reading lands at an end of the sorted list and cannot move the middle."
   Then a second set, shown at once: "Near the wall: 0.31, 0.30, 2.00, 0.29, 0.30. The average is 0.64 m, so a rover stopping at 0.30 would drive on; the middle one is 0.30."
3. **Play.** "A box slides in front of the rover at 2 s. Try both filters and different windows."
   Interactive: `FilterScope` (`signal: "step"`, `filters: ["none", "average", "median"]`, `window: [1, 15]`, `outliers: 0.05`, `sliders: ["window"]`). Gate: `tried` both "average" and "median" with a window of at least 5. Surprise: the median ignores the spikes that the average flinches at, and both reach the new distance later as the window grows.
4. **Name it.** A calculation that turns raw readings into a cleaner signal is a <Term>filter</Term>. The mean of the last few readings, recomputed each time a new one arrives, is a <Term>moving average</Term>. The middle value once the readings are sorted is the <Term>median</Term>. How far behind the real signal a filtered signal runs is its <Term>lag</Term>.
   `Callout tone="math"`: "A window of N readings lags by about (N − 1) ÷ 2 readings. A median of 5 at 20 readings a second lags 2 readings: 0.1 s."
5. **Numbers.**
   Interactive: `NumericAnswer` "A median of 9 readings, at 20 readings a second. How long after a sudden change does it catch up?" answer 0.2, unit s, tolerance 0.01. Explain: "(9 − 1) ÷ 2 = 4 readings, and 4 × 0.05 s = 0.2 s."
6. **Code it: `median_of()`.** "Write a function that returns the median of a list with an odd number of values."
   Interactive: `CodeLab` task 1 (see Code), `saves: ["median_of"]`.
7. **Code it: a stop loop that ignores glitches.** "Keep every reading in a list, and stop when the median of the last five is below 0.30 m."
   Interactive: `CodeLab` task 2 (see Code), five variants with glitches on. Slicing is introduced in one sentence: "`readings[-5:]` is the last five items of the list (or all of them, if there are fewer)."
8. **Break it: smoother still.** "Use the last 15 readings instead of 5. What happens?"
   Interactive: `PredictPanel` wrapping task 2 with `[-15:]`. Options: "Stops at 0.30 m as before"; "Stops later, closer to the wall" (correct); "Stops earlier". Run: the rovers stop between 0.19 and 0.23 m, outside the 0.25 to 0.35 m band. Explain: "15 readings lag 7 readings, 0.35 s. At 0.25 m/s that is 9 cm more before the rover knows. Smoothing costs time."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `noise`).
11. **Recall question 3** (brings back `same-command`).

### Code

**Task 1 (step 6): `median_of()`.**

Kind rover, world `open-floor` (the rover does not need to move). Checks call the function directly.

Starter:

```python
def median_of(values):
    s = sorted(values)       # a new list, smallest first
    return ___

print(median_of([3, 1, 2]))
```

Reference solution: `return s[len(s) // 2]`.

- **Pass criteria.** `expr` checks: `median_of([3, 1, 2]) == 2`; `median_of([1.0, 1.01, 0.12, 0.99, 1.0]) == 1.0`; `median_of([0.31, 0.30, 2.0, 0.29, 0.30]) == 0.30`; `median_of([5]) == 5`. Each check's label states the call and the expected answer.
- **Hints.** (1) "After sorting, where is the middle value? Count from 0." (2) "For 5 values the middle is index 2; for 3 values, index 1. `len(s) // 2` gives that: `//` divides and drops the remainder." (3) "`return s[len(s) // 2]`"
- **Likely wrong programs.** `return s[len(s) / 2]`: Python's error, rewritten: "A list position must be a whole number. Use `//` to divide without a remainder." `return s[2]`: works for 5 values, fails `median_of([3, 1, 2])` and `median_of([5])`; the failed check names the call. `return values[len(values) // 2]` (unsorted): fails the glitch case with 0.12; the check shows "`median_of([1.0, 1.01, 0.12, 0.99, 1.0])` gave 0.12, expected 1.0. Did you sort?"

**Task 2 (step 7): stop at 0.30 m, glitches and all.**

World `outlier-corridor`: as `wall-corridor` (4.0 × 1.0 m, start (−1.6, 0, 0)) with the wall's near face 1.5 m from the rover's front. Range noise 0.01 m, 20 readings a second, glitches on. Variants: seeds 1 to 5. `toolbox: ["median_of"]`.

Starter:

```python
from toolbox import median_of

readings = [robot.range()]
robot.wheels(0.5, 0.5)
while ___ > 0.3:
    sleep(0.05)
    readings.append(robot.range())
robot.stop()
```

Reference solution: the blank is `median_of(readings[-5:])`.

- **Pass criteria.** In all 5 variants: final `range` (true distance from the front to the wall, from the simulator) between 0.25 and 0.35 m (`trace` on signal `range`, stat `final`, measured without noise); `no-collisions`; finishes within 15 s. The reference stops between 0.25 and 0.28 m in every variant.
- **Hints.** (1) "The loop should keep driving while the filtered distance is large. Which function filters?" (2) "Give `median_of` the most recent readings, not all of them: the last five are `readings[-5:]`." (3) "`while median_of(readings[-5:]) > 0.3:`"
- **Likely wrong programs and what the learner sees.**
  - `median_of(readings)` (every reading since the start): the median of the whole trip lags more and more; the rover stops at about 0.0 m and touches the wall in some variants; the note says "Your median used all 30 readings since the start."
  - `robot.range() > 0.3` (no filter): stops early in 4 of 5 variants, as in step 1.
  - `readings[:5]` (the first five): the median of the first five readings never changes, so the rover never stops and hits the wall.

### Questions

1. (This lesson) "Readings: 0.52, 0.50, 0.05, 0.51, 0.49. What is their median?" `NumericAnswer` answer 0.50, unit m, tolerance 0.001. Explain: "Sorted: 0.05, 0.49, 0.50, 0.51, 0.52; the middle is 0.50. Their average is 0.414, dragged down by the glitch."
2. (Brings back `noise`) "In 4.2, a loop with no `sleep()` collected 50 identical readings. Why?"
   - "The sensor makes 20 new readings a second; with no time passing, the loop read the same one 50 times" (correct)
   - "Noise switches off when you read quickly" — feedback: "The noise is in each new reading. There was only one reading."
   - "Python rounds the readings" — feedback: "Python keeps every digit. The readings really were the same one."
3. (Brings back `same-command`) "Filter lag and motor lag both delay things. Which is right?"
   - "Filter lag delays what the robot knows; motor lag delays what it does; both make it stop later" (correct)
   - "They cancel each other out" — feedback: "Both delays add up. Neither speeds anything up."
   - "Only motor lag matters" — feedback: "At 0.25 m/s, a 0.35 s filter lag is 9 cm, far more than the motors' 0.01 s of braking."

### Recap

- A moving average calms noise but is dragged by outliers; a median ignores single outliers.
- Every window costs time: about (N − 1) ÷ 2 readings of lag.
- `median_of()` is in your toolbox; `readings[-5:]` is the last five readings.

### Media

- None beyond the interactives.

---

## 4.4 `scans`: A ring of distances

- **Kind** lesson. **Minutes** 13. **Hardware** no (no supported kit has a 360° scanner).
- **Summary** Read a 360-degree scan, find the nearest thing and the open gaps, and spot the wall it cannot see.
- **Objective.** The learner can say which direction any reading of a scan points (index × 360° ÷ count, counter-clockwise from straight ahead, in the robot's frame), find the nearest reading and its direction with `min` and `.index`, list every close reading with `enumerate`, and explain why a scanner and the front sensor can disagree.
- **Prerequisites.** `blind-spots`, `whose-left`, `counting-turns` (the toolbox `turn()` and `forward()`).
- **Python introduced.** `min`, `max`, `list.index`, `enumerate` in a `for` loop.

### Steps

1. **Watch it fail.** "In 3.5 the encoder rover scraped the corridor wall, and its front sensor never noticed: it only looks ahead. Here is the same run with a sensor that looks all the way round."
   Interactive: `ScanView` (`scene="encoder-corridor"`, `poses`: three moments of the 3.5 run, labelled "1.0 m along" at (−1.00, 0.04, 0.07), "2.0 m along" at (−0.01, 0.14, 0.14), "2.5 m along" at (0.49, 0.22, 0.18); `views: ["rays"]`; `draggableRover: false`; `view: { x: [-1.5, 1.0], y: [-0.45, 0.45] }`; `readouts: ["front", "left"]`). The stage's strip shows "Front sensor" and "Reading to the left". The learner steps through the three moments: the front sensor reads 2.00 m at all three, while the reading to the left shrinks from 0.37 to 0.26 to 0.18 m. Gate: `moved` (all three moments seen).
2. **Predict.** "The scanner hands your program a list of 36 numbers. Which one points at the left wall?"
   Interactive: `PredictPanel` (stands alone; shows the rover at the third moment with the list hidden). Options: (a) "`scan[0]`" — feedback: "`scan[0]` points straight ahead, like the front sensor." (b) "`scan[9]`" (correct) (c) "`scan[18]`" — feedback: "`scan[18]` points straight behind." (d) "`scan[27]`" — feedback: "`scan[27]` points to the right. The list goes counter-clockwise, so it reaches the left first." Explain: "Reading i points i × 10° counter-clockwise from straight ahead. Left is 90°, so it is reading 9."
3. **Play.** "Drag and turn the rover. Tap any ray, bar or list entry to light up the same reading in all three views."
   Interactive: `ScanView` (`scene="scan-room"`, all three views, `ask: { prompt: "Tap the reading that points at the doorway", angle: 270, within: 15 }`). The rover starts facing up the screen with the doorway to its right. Gate: `tapped` angle 270 within 15° (in the rover's frame). Surprise: a doorway is not a thing the scanner sees; it is a run of long readings between short ones. A gap is where the numbers jump.
4. **Name it.** A sensor that measures distances in many directions around the robot is a <Term>scanner</Term>. One full ring of its readings, as a list, is a <Term>scan</Term>.
   `Callout tone="math"`: "Reading i points at i × 360° ÷ (number of readings), counter-clockwise from straight ahead. With 36 readings they are 10° apart. The angles are in the robot's frame: `scan[9]` is always the robot's left, wherever it faces."
   One line under it: "The scanner measures from the centre of the rover; the front sensor measures from the front of the body, 9 cm further on. Facing a wall, `scan[0]` reads about 0.09 m more than `robot.range()`."
5. **Numbers.**
   Interactive: `NumericAnswer` "With 36 readings, which index points 30° to the right of straight ahead?" answer 33, tolerance 0. Explain: "Right is clockwise, so 30° to the right is 330° counter-clockwise. 330 ÷ 10 = 33."
6. **Code it: turn your back on the nearest thing.** "Find the nearest reading, work out which way it points, turn away from it and drive 0.5 m."
   Two sentences introduce the tools: "`min(scan)` is the smallest number in the list. `scan.index(x)` is the position of `x` in the list."
   Interactive: `CodeLab` task 1 (see Code), four variants.
7. **Code it: every close direction.** "A box is not one reading wide. Print every direction where something is closer than 0.6 m."
   One sentence introduces `enumerate`: "`for i, d in enumerate(scan):` walks the list and hands you each position `i` with its reading `d`."
   Interactive: `CodeLab` task 2 (see Code). After it passes: "The box fills three readings, 30° to 50°. A wider gap between close readings is somewhere the rover might fit through."
8. **Twist: the door that is not there.** "Same room, but someone has put a glass door in the doorway. The rover faces it."
   Interactive: `PredictPanel` wrapping `ScanView` (`scene="glass-door"`, the rover facing the doorway, `views: ["rays", "list"]`, `readouts: ["front"]`, the strip showing "Front sensor: 0.80 m" beside the list's "`scan[0]`: 1.50 m"). Question: "The scan says the way ahead is open for 1.5 m. The front sensor says something is 0.80 m away. Which is right?" Options: (a) "The scan: it has 36 readings and the front sensor has one" — feedback: "Number of readings does not decide this. Each sensor has its own blind spots." (b) "The front sensor: there is something the scan cannot see" (correct) (c) "Neither: they should agree, so the robot is broken" — feedback: "Both work. They measure in different ways." Run: the glass panel appears, drawn cyan. Explain: "The scanner times light, which passes through glass. The front sensor times sound, which bounces off it. In 4.1 you met their blind spots one at a time; here they disagree about the same doorway. Robots that must not bump glass carry both kinds."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `blind-spots`).
11. **Recall question 3** (brings back `whose-left`).

### Code

**Task 1 (step 6): turn your back on the nearest thing.**

World `one-box`: 2.0 × 2.0 m, walled. Start (0, 0, 0). A box 0.3 × 0.3 m whose centre is 0.6 m from the rover's centre, turned so one face is square to the rover (its near face 0.45 m from the centre). Goal "safe" (radius 0.15) 0.5 m from the start on the side away from the box. Scanner 36, range noise 0.01. Variants: "Box at 40°" (box centre (0.46, 0.39), safe (−0.38, −0.32)); "Box at 160°" (box (−0.56, 0.21), safe (0.47, −0.17)); "Box at 290°" (box (0.21, −0.56), safe (−0.17, 0.47)); "Box at 290°, 72-reading scanner" (as the third, `scanner: 72`). `toolbox: ["turn", "forward"]`.

Starter:

```python
from toolbox import turn, forward

scan = robot.scan()
nearest = min(scan)
i = scan.index(nearest)
angle = ___              # which way reading i points, in degrees
print("nearest:", round(nearest, 2), "m at", angle, "degrees")
turn(angle - 180)        # turn your back on it
forward(0.5)
```

Reference solution: the blank is `i * 360 / len(scan)`.

- **Pass criteria.** In all four variants: `stopped-in` goal "safe"; `no-collisions`; finishes within 15 s. The reference prints `nearest: 0.45 m at 40.0 degrees` (or 30 or 50 when noise makes a neighbouring reading the smallest; the safe circle allows for that: a 10° error lands 9 cm from its centre).
- **Hints.** (1) "Reading 0 points straight ahead, and the readings go round counter-clockwise. How many degrees apart are they?" (2) "360° shared between `len(scan)` readings. Reading i is i of those steps round." (3) "`angle = i * 360 / len(scan)`"
- **Likely wrong programs and what the learner sees.**
  - `angle = i * 10`: passes the three 36-reading variants and fails the 72-reading one, where the rover turns 400° and drives off the wrong way; the chip says "Box at 290°, 72-reading scanner: reading 58 points at 290°, not 580°." This is why the variant exists: "Use `len(scan)` so the code works with any scanner."
  - `angle = i`: turns almost all the way round every time and misses the safe circle; the note says "Reading 4 points at 40°, not 4°."
  - `turn(angle)`: faces the box and drives into it (contact).
  - `max(scan)` instead of `min(scan)`: turns its back on the farthest corner of the room and ends near the box.

**Task 2 (step 7): every close direction.**

World `one-box`, variant "Box at 40°" only. Noise 0.01.

Starter:

```python
scan = robot.scan()
for i, d in enumerate(scan):
    if ___:
        print(i * 360 / len(scan), round(d, 2))
```

Reference solution: the blank is `d < 0.6`.

- **Pass criteria.** `console` contains "40.0"; `expr` `len(sim.output) == 3`, label "Prints exactly the three directions that see the box" (30°, 40° and 50°; the walls are at least 1 m from the centre).
- **Hints.** (1) "Which readings do you want to keep: the small ones or the large ones?" (2) "`d` is the distance. Compare it with 0.6." (3) "`if d < 0.6:`"
- **Likely wrong programs.** `if d > 0.6:` prints the 33 other directions; the check says "Printed 33 lines; expected 3." `if i < 0.6:` prints only direction 0 (the index, not the distance); the check names the difference between `i` and `d`.

### Questions

1. (This lesson) "A scanner gives 72 readings per ring. Which index points straight to the robot's left?" `NumericAnswer` answer 18, tolerance 0. Explain: "72 readings are 5° apart. Left is 90°, and 90 ÷ 5 = 18."
2. (Brings back `blind-spots`) "A flat wall 1 m from the rover is turned 40° from square-on. The front sonar reads 2.00 m. What does the scan reading that points at the wall say?"
   - "About 1 m: light scatters back from a matte wall at almost any angle" (correct)
   - "2.00 m, the same as the sonar" — feedback: "The sonar's echo bounces away like a ball. A laser spot on a matte wall scatters in all directions, so some light comes back."
   - "About 1.3 m, because the wall is at an angle" — feedback: "The beam still meets the wall 1 m away. The angle changes whether the echo returns, not how far the wall is."
3. (Brings back `whose-left`) "The rover faces the left side of your screen. Which way on your screen does `scan[9]` point?"
   - "Down the screen" (correct)
   - "Up the screen" — feedback: "That would be its left if it faced the right side of your screen."
   - "To the left of the screen" — feedback: "That is straight ahead for this rover: `scan[0]`."
   Explain: "`scan[9]` is the rover's own left. Facing your left, its left is down your screen."

### Recap

- A scan is a list: reading i points i × 360° ÷ `len(scan)` counter-clockwise from straight ahead, in the robot's frame.
- `min` and `.index` find the nearest thing and its direction; `enumerate` walks every reading with its position.
- The scanner (light) sees through glass that the front sensor (sound) hears. Different sensors, different blind spots.

### Media

- Video idea (later): a spinning lidar from above, its ring of points filling in one sweep, then the same ring drawn as a list of 36 numbers.

---

## 4.5 `too-late`: Seeing the wall is not stopping

- **Kind** lab. **Minutes** 14. **Hardware** yes.
- **Summary** Work out how far the rover travels between seeing a wall and standing still.
- **Objective.** The learner can list what makes up a robot's reaction time (waiting for a reading, the filter's lag, waiting for the loop, braking), compute a stopping distance as speed × (reaction time + braking time), and move the stop point with speed so the rover stops in the same place at any speed and load.
- **Prerequisites.** `smoothing` (the toolbox `median_of()`), `same-command`, `turning` (functions with parameters).
- **Python introduced.** None new: a function with a parameter (3.2) called with different values.

### Steps

1. **Watch it fail.** "The dock wants the rover's front between 0.25 and 0.35 m from the wall. Here is your stop loop from 4.3 at three speeds."
   Interactive: `BatchRunner` (`scene="dock-wall"`, program: the 4.3 reference loop with `robot.drive(speed, 0)`, three lanes "0.1 m/s", "0.25 m/s", "0.5 m/s"; `show: { distances: true }`). Typical stops: 0.29 m, 0.27 m, 0.23 m. The fast lane's badge reads "Outside the dock". The slow lane stops on the line; the fast one goes 7 cm past it, with no glitch anywhere.
2. **Predict.** "At full speed, how far past the 0.30 m line does the rover get before it stands still? Give your guess in centimetres."
   Interactive: `PredictPanel` (`guess: { answer: "measured", unit: "cm", tolerance: 3 }`, wrapping one lane at 0.5 m/s with a ruler from the 0.30 m line). The run measures it: about 7 cm (author: quote the seed's value). Explain: "No reading was wrong. Between the wall crossing 0.30 m and the wheels standing still, time passes, and at 0.5 m/s every tenth of a second is 5 cm."
3. **Play: where the time goes.** "Move the sliders and watch which part of the delay grows."
   Interactive: `StopTimeline` (lesson-local; see section 7 of widgets.md). A strip of floor seen from above with the rover sliding along it, and a timeline under it that starts when the wall crosses 0.30 m and ends when the rover stands still, in four coloured segments: "waiting for the next reading" (0 to 0.05 s, shown as its average 0.025 s), "the median catching up" (2 readings, 0.10 s), "waiting for the loop's next check" (0 to 0.05 s, average 0.025 s), "braking" (0.01 s; 0.02 s loaded). Sliders: speed (0.1 to 0.5 m/s), readings per second (5 to 50), median window (1 to 15), and a "Package on" switch. Readout: "Travelled after the line: 7.9 cm". Gate: the speed and window sliders have both moved. Surprise: the braking segment, the motors' part, is the smallest; the waiting and the filter are most of it.
4. **Name it.** The time from something happening to the robot's command changing is its <Term>reaction time</Term>. The distance it covers from the moment it should stop until it stands still is its <Term>stopping distance</Term>.
   `Callout tone="math"`: "Stopping distance ≈ speed × (reaction time + braking time). For this rover with a median of 5: reaction about 0.15 s, braking 0.01 s, so about speed × 0.16. At 0.5 m/s that is 8 cm; at 0.1 m/s, under 2 cm."
5. **Numbers.**
   Interactive: `NumericAnswer` "The rover drives at 0.4 m/s. Its reaction time is 0.15 s and braking takes 0.01 s. How far does it travel after the wall crosses 0.30 m?" answer 0.064, unit m, tolerance 0.002. Explain: "0.4 × (0.15 + 0.01) = 0.064 m, about 6 cm. It stops about 0.24 m from the wall."
6. **Code it: stop on the line at any speed.** "Start braking early by the stopping distance, so the rover stops at 0.30 m whatever its speed."
   Interactive: `CodeLab` (see Code), four variants, `saves: ["stop_distance"]`.
7. **Break it: a smoother filter.** "Change the median window from 5 to 15 and run it again."
   Interactive: `PredictPanel` wrapping the lab with `readings[-15:]`. Options: "Still stops in the dock"; "Stops closer to the wall" (correct); "Stops further from the wall". Run: at 0.5 m/s it stops about 0.19 m from the wall, outside the dock. Explain: "A median of 15 lags 7 readings, 0.35 s, so the reaction time is now about 0.40 s. The number in `stop_distance` was measured for one filter. Change the filter and you must measure again." The learner sets `REACTION = 0.40` and the stop returns to the dock (0.31 to 0.33 m).
8. **The failure that leads on: a box that moves.** "The rover stops 0.30 m from a box. A few seconds later someone pushes the box toward it."
   Interactive: `PredictPanel` wrapping a read-only `CodeLab` (`scene="moving-box"`, the reference program with `approach(0.25)`, `recorder: ["wheels", "range"]`, `maxTime: 12`). Options: (a) "The rover backs away to keep 0.30 m" — feedback: "Look at the program: once the loop ends it calls `robot.stop()` and finishes. Nothing is left running to back away." (b) "The box runs into the rover" (correct) (c) "The rover stops the box" — feedback: "The rover weighs less than the box and is not pushing. The box shoves it back." Run: the rover stops 0.31 m from the box at about 3 s; the box starts moving at 4 s and touches the rover at about 6 s, then shoves it back 0.3 m. Explain: "The program stopped once and finished. Holding a distance means measuring and correcting for as long as the job lasts. That is the next chapter."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `smoothing`).
11. **Recall question 3** (brings back `same-command`).
12. **Optional hardware** (callout; see below).

### Code

World `dock-wall`: 2.4 × 1.0 m, walled. Start (−0.8, 0, 0). A wall across the room (rect 0.1 × 1.0 m centred at (0.65, 0)), so its near face is 1.31 m from the rover's front. Goal "dock" at (0.21, 0), radius 0.05: the rover's centre is inside it exactly when its front is 0.25 to 0.35 m from the wall. Range noise 0.01, 20 readings a second. `toolbox: ["median_of"]`. Variants, using the `call` field (widgets.md C3): "0.1 m/s" (`approach(0.1)`), "0.25 m/s" (`approach(0.25)`), "0.5 m/s" (`approach(0.5)`), "0.5 m/s, package on" (`approach(0.5)`, `payload: true`), seeds 1 to 4.

Starter:

```python
from toolbox import median_of

REACTION = 0.15   # seconds from the wall crossing the line to the stop (measured)
BRAKING = 0.01    # seconds the wheels take to stop after robot.stop()

def stop_distance(speed):
    return ___

def approach(speed):
    readings = [robot.range()]
    robot.drive(speed, 0)
    while median_of(readings[-5:]) > 0.30 + stop_distance(speed):
        sleep(0.05)
        readings.append(robot.range())
    robot.stop()
    sleep(0.2)

# Try it (each check run replaces the lines below with its own test):
approach(0.5)
```

Reference solution: the blank is `speed * (REACTION + BRAKING)`.

- **Pass criteria.** In all four variants: `stopped-in` goal "dock"; `no-collisions`; finishes within 15 s. The reference stops 0.30 to 0.34 m from the wall at every speed, loaded or not. With the blank as `0` (the 4.3 loop), the 0.5 m/s variants stop at 0.22 to 0.25 m and fail.
- **Hints.** (1) "How far does the rover travel during the reaction time and the braking time, at this speed?" (2) "Distance = speed × time. The time is `REACTION + BRAKING`." (3) "`return speed * (REACTION + BRAKING)`"
- **Likely wrong programs and what the learner sees.**
  - `return REACTION + BRAKING` (a time, not a distance): the stop line moves 0.16 m at every speed, so the slow variants stop about 0.45 m from the wall; the chip says "0.1 m/s: stopped 0.10 m before the dock."
  - `return speed * REACTION` (no braking): passes empty; the loaded variant stops at about 0.31 m, still inside the dock. The braking part is small, which the lesson says in step 3.
  - `0.30 - stop_distance(speed)` in the loop (subtracting): the rover brakes later, not earlier, and the fast variant touches the wall.
  - Editing `approach(0.5)` to `approach(0.1)` to make it pass: each check run replaces those lines with its own test, so the 0.5 m/s chips still fail.

### Questions

1. (This lesson) "A delivery rover drives at 1.2 m/s with a reaction time of 0.25 s and a braking time of 0.15 s. What is its stopping distance?" `NumericAnswer` answer 0.48, unit m, tolerance 0.01. Explain: "1.2 × (0.25 + 0.15) = 0.48 m. A rover that wants to stop 0.5 m from a person has to start stopping when it is about a metre away."
2. (Brings back `smoothing`) "Which change shortens this rover's stopping distance the most at 0.5 m/s?"
   - "Taking the median of 3 readings instead of 5" (correct)
   - "Brakes that stop the wheels in 0.005 s instead of 0.01 s" — feedback: "That saves 0.005 s × 0.5 m/s = 2.5 mm. The filter is a far bigger part of the delay."
   - "A sensor with less noise" — feedback: "Less noise alone does not shorten the delay; it would let you use a shorter window, which does."
   Explain: "A median of 3 lags 1 reading instead of 2: 0.05 s less, which is 2.5 cm at 0.5 m/s."
3. (Brings back `same-command`) "The package makes the rover slower to stop (braking 0.02 s instead of 0.01 s). Why does the loaded rover still stop in the dock?"
   - "The extra braking time at 0.46 m/s is under 5 mm, and the dock is 10 cm wide" (correct)
   - "The package makes the sensor react faster" — feedback: "The sensor does not know about the package."
   - "Loaded rovers do not need braking" — feedback: "They need a little more, as 2.1 showed. Here it is too little to matter."

### Recap

- Reaction time is waiting for a reading, plus the filter's lag, plus waiting for the loop. Braking comes after it.
- Stopping distance ≈ speed × (reaction time + braking time); for this rover with a median of 5, about speed × 0.16.
- Start stopping earlier when going faster. Measure again whenever the filter, the loop or the sensor changes.
- `stop_distance()` is in your toolbox.

### Media

- Video idea (later): the stop at 0.5 m/s in slow motion, with the four parts of the delay lighting up on a timeline under it.

### Optional hardware

Any robot with a distance sensor (tier 1). Switch the code lab to "Robot", put a box 1.5 m ahead and run `approach()` with `stop_distance` returning 0, at three speeds. Measure the gap with a tape measure each time. Then put your `stop_distance()` back and repeat. Real reaction times are longer than the simulator's (a cheap ultrasonic sensor often makes 10 to 15 readings a second, and the radio link adds a little), so you may need a larger `REACTION`: measure it from your three runs as (0.30 − gap) ÷ speed.

---

## 4.6 `checkpoint`: Checkpoint: what went wrong?

- **Kind** checkpoint. **Minutes** 12. **Hardware** no.
- **Summary** Watch short runs that fail and name the cause: motors, driving, or sensing.
- **Objective.** Given a short replay of a failing run, the learner can say which part of the robot failed (the motors, the way it drives, or what it sensed) and name the specific cause, practising course outcome 1.
- **Prerequisites.** Chapters 2 to 4.
- **No pass mark.** Every answer shows its replay again with the cause marked; wrong answers link to the lesson to revisit. Nothing is gated.

### Steps

1. **Intro.** "Eight short runs from chapters 2 to 4. Each one fails. Watch it, then say what went wrong. You can scrub back and forth as often as you like. The categories are always the same three: the motors (chapter 2), the way it drives (chapter 3), and what it sensed (chapter 4)."
2. to 9. **One `ClipQuiz` per step**, in this order (mixed chapters, so neighbouring clips never test the same lesson). Every clip: `lanes: ["wheels", "range"]` unless stated, autoplay once, then scrub. Options are always one per category, worded for the clip; the correct one's feedback confirms the cause, and each wrong one's feedback names the lesson that explains it (`lesson` slug). Authors set `cause.t` from the replay.

   - **Clip 1 (`same-command`).** Scene `pad-strip`, `payload: true`, code `robot.wheels(0.5, 0.5)`, `sleep(2)`, `robot.stop()`. The rover stops 10 cm short of pad A. Question: "The program parks on pad A when the rover is empty. Today it stops short. Why?" Options: "The package slows the wheels, and the program only counts seconds" (correct, `same-command`); "The rover drives at an angle" (`whose-left`); "The distance sensor misjudged the pad" (`blind-spots`). Cause: t = 2.0, ring at the stop, label "0.40 m, not 0.50 m: the package slowed the wheels, and a timed program cannot notice."
   - **Clip 2 (`blind-spots`).** Scene `angled-wall` (a wall slanting across the room about 50° to the rover's path, `rangeModel: "sonar"`), code: the 1.5 stop loop at half speed. The range lane stays at 2.00 m until contact. Question: "The loop stops 0.30 m from walls. Why did it hit this one?" Options: "The echo bounced away from the slanted wall, so the sensor heard nothing" (correct, `blind-spots`); "The motors could not stop in time" (`same-command`); "The rover curved into it" (`arcs`). Cause: at contact, label "Range 2.00 m right up to the touch: no echo means 'heard nothing', not 'nothing there'."
   - **Clip 3 (`arcs`).** Scene `doorway`, code `robot.wheels(1, 1)`, `sleep(6.2)`, `robot.stop()`. The rover curves left and clips the frame. Question: "Both wheels got the same command. Why did it miss the doorway?" Options: "One wheel covers slightly more ground, so the path is an arc" (correct, `arcs`); "The sensor steered it left" (`scans`); "The command was too weak to drive straight" (`strong-or-fast`). Cause: at the touch, label "32 cm left over 3 m: the right wheel covers 1% more ground."
   - **Clip 4 (`pulses`).** Scene `open-floor`, code: `for i in range(8):` `robot.wheels(1, 1)`, `sleep(0.25)`, `robot.stop()`, `sleep(0.25)`. The rover lurches forward in jerks. Question: "This program was meant to drive smoothly at half speed using pulses. Why does it lurch?" Options: "The pulses are so slow that the wheels speed up and stop inside each one" (correct, `pulses`); "The rover is turning on the spot" (`turning`); "The loop is waiting for the sensor" (`too-late`). Lanes: `["wheels"]` with commanded and actual speed. Cause: t = 0.3, label "Each pulse lasts 0.25 s, eight times the motors' 0.03 s lag. A motor only averages pulses that are much shorter than its lag."
   - **Clip 5 (`smoothing`).** Scene `outlier-corridor`, glitches on, the 1.5 stop loop, the seed that stops 1.34 m from the wall. Question: "Nothing is in front of the rover. Why did it stop?" Options: "One wild reading said 0.12 m, and the loop believed it" (correct, `smoothing`); "The motors stalled" (`strong-or-fast`); "It finished its turn early" (`counting-turns`). Cause: the glitch's time, label "One reading of 0.12 m. A median of the last five would have ignored it."
   - **Clip 6 (`whose-left`).** Scene `facing-down` (a 2 × 2 m room, rover at (0, 0.5) facing down the screen, a pad at (−0.6, 0.5)), code: the timed `turn(90)` from 3.2 then `forward(0.6)`. The rover goes to the right of the screen. Question: "The pad is to the left on your screen. The program turned left and drove. Why did it miss?" Options: "It turned to its own left, which is your right while it faces down the screen" (correct, `whose-left`); "The left motor is weaker" (`same-command`); "The sensor lost the pad" (`blind-spots`). Cause: at the end of the turn, label "Left means the robot's left. Facing down your screen, that is your right."
   - **Clip 7 (`strong-or-fast`).** Scene `pad-strip`, `payload: true`, code `robot.wheels(0.06, 0.06)`, `sleep(5)`, `robot.stop()`. Nothing moves; the wheel lane shows a command and zero speed. Question: "Empty, this program creeps 15 cm. With the package on, the rover does not move. Why?" Options: "At this small command the motors push less than the load resists, so they stall" (correct, `strong-or-fast`); "The rover is facing a wall" (`whose-left`); "The distance sensor sees something too close to start" (`blind-spots`). Cause: t = 1.0, label "Command 0.06, wheel speed 0. Loaded, the wheels need a command above about 0.08 before they turn at all."
   - **Clip 8 (`turning`).** Scene `l-route`, `payload: true`, code: the timed turn from 3.2 (`robot.wheels(-0.5, 0.5)`, `sleep(0.46)`, `robot.stop()`) between two forward moves. The rover turns about 66° and misses the pad. Question: "This route lands on the pad when the rover is empty. Why does the corner come out short today?" Options: "The package slows the wheels, so a turn timed for an empty rover turns less" (correct, `turning`); "The scanner misread the corner" (`scans`); "The motors were pulsed too slowly" (`pulses`). Cause: at the end of the turn, label "66°, not 90°: the timed turn assumed the empty rover's speed."

   Note: clips 7 and 8 both have the package on; they are separated from clip 1 on purpose, and their causes differ (a stall against a short timed turn).
10. **Your answers by chapter.** A summary card: how many of the eight the learner named, grouped as motors (clips 1, 4, 7), driving (3, 6, 8) and sensing (2, 5), each with a link to its lesson. Text: "This is the question the rest of the course keeps asking: which part failed? From chapter 5 on, the answer is often 'the controller' or 'the decision'."

### Questions

None: the checkpoint is all review.

### Recap

- Motors: a command is a request; load and lag change what you get.
- Driving: small wheel differences become arcs; left is the robot's left.
- Sensing: a reading has blind spots, wobble, outliers and delay.

### Media

- None beyond the clips.
