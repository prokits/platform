# Chapter 9: Arms and hands

Chapter slug `arms`. Six items (four lessons, one lab, one project), 105 minutes.

## Arc

- **Opening failure.** 8.5's last run: the rover parks beside the bookshelf in 15 s, with the package on the shelf 12 cm from its side. It has wheels, a scanner, a map and a plan, and nothing to pick the package up with.
- **Through-line.** An arm is a chain. Add up its links and the joint angles say where the hand is; work backwards and a place says which angles. One motion has two pictures, the joint angles and the hand's path, and the program chooses which of the two is straight. Arms struggle near full stretch, where the joints must spin fast and the motors strain. A hand holds by friction, and whether friction is enough depends on where the fingers touch.
- **True at the end.** (1) With links of 0.15 m and 0.20 m, shoulder 90° and elbow −90° put the hand at (0.20, 0.15), and (60°, −60°) puts it at (0.275, 0.130). The hand reaches from 0.105 m to 0.35 m from the shoulder. (2) The point (0.20, 0.15) is 0.25 m from the shoulder: a 3-4-5 triangle, so the elbow turns exactly 90°, one way or the other: (90°, −90°) elbow up, or (−16.3°, 90°) elbow down. (0.40, 0) has no answer. (3) A joint move from above a small box down onto it swings the hand 2.2 cm sideways and hits the tall box beside it at 0.11 s; a straight line, stepping 2 mm every 0.02 s, gets there in 1.9 s without a touch. (4) Moving the hand straight out at 0.10 m/s, the elbow turns at 0.72 rad/s with the hand 0.20 m out, reaches its 2 rad/s limit at 0.335 m, and would need 7.6 rad/s at 0.349 m. Holding a 2 N package, the shoulder's 0.6 N·m lasts out to 0.30 m; further out, the arm sinks until the package rests on the table. (5) Two fingers squeezing 5 N each hold a 2 N bottle lying on its side, gripped through its middle. Gripped 1 cm above the table, 1 cm below its middle, the surface under each fingertip is tilted 30°, outside the friction cone of 16.7° for μ = 0.3, and the bottle squirts out. (6) The sorting arm puts ten boxes and cans into three bins in about 61 s, with no touch and no drop, in each of three feeds.
- **Misconceptions defused.** "The arm knows where its hand is" (it knows its joint angles; where the hand is gets worked out, 9.1). "There is one right set of angles" (most points have two, some none, 9.2). "If each joint moves smoothly, the hand moves in a straight line" (9.3). "More reach is always better" (full stretch is where the joints spin fastest and the motors strain hardest, 9.4). "Squeeze harder and anything holds" (where the fingers touch matters more, 9.5). "A program that sorts ten items will sort the eleventh" (9.6's bottle).
- **Scope fences.** One arm with two joints, moving in one upright plane, seen from the side. The gripper keeps itself level, so the hand's angle is never a third unknown. No dynamics beyond holding a weight: the links weigh nothing, the joints turn at up to 2 rad/s and stop where they are told, and torque is weight × horizontal distance, with no accelerations. A grasp is two fingertips in the plane, judged by friction cones; force closure, grasp planning from shapes and suction are not covered. The program is told what is on the pad and where. Arms with six joints, three dimensions and the Jacobian get a `Reveal` and a sentence. The arm is simulator-only (course-plan.md, hardware).
- **Failure that leads on.** A bottle lying on its side arrives on the pad. Gripped 1 cm above the table like every box and can before it, it squirts out of the fingers and rolls off the table. A rule for bottles fixes it, until the next object nobody wrote a rule for.

## Shared setup

- **The bench.** `arm-bench` (widgets.md section 6, S27): the arm seen from the side, x to the right and y up, in metres, from the shoulder. The shoulder sits on a pedestal 0.10 m tall, so the table top is y = −0.10. The upper arm (shoulder to elbow) is 0.15 m and the forearm (elbow to wrist) 0.20 m: `arm.LINKS` is [0.15, 0.20]. Fully stretched, the wrist is 0.35 m from the shoulder. The built top-down arm scenes (`reach-targets`, `pick-and-place`) are not used in this chapter.
- **Angles.** The shoulder angle q1 is measured from straight out to the right, counter-clockwise; the elbow angle q2 from straight on along the upper arm, counter-clockwise. So (90°, 0°) points the arm straight up, and (90°, −90°) has the upper arm straight up and the forearm straight out to the right. Programs use radians; widgets and questions use degrees. Limits (`arm.LIMITS`): shoulder −20° to 200° (−0.35 to 3.49 rad), elbow −149° to 149° (±2.6 rad). Each joint turns at up to 2 rad/s, and in a joint move both joints arrive together (S27). Every scene starts with the arm pointing straight up unless it says otherwise.
- **Forward kinematics, as the course writes it.** Elbow = (L1 cos q1, L1 sin q1); wrist = elbow + (L2 cos(q1 + q2), L2 sin(q1 + q2)). `arm.tip()` is the wrist.
- **Elbow up and elbow down.** `ik(x, y, elbow)` takes elbow = −1 or 1, the sign of the elbow angle. To the right of the shoulder, −1 is elbow up (the elbow above the line from shoulder to hand); to the left, 1 is. Work on the table to the right uses −1; the bins on the left use 1.
- **The gripper.** It hangs straight down from the wrist whatever the joints do, like the head of a desk lamp. Two fingers reach from 1 cm to 5.5 cm below the wrist, 8 mm thick, opening to 5 cm between them; their rounded tips meet at the grasp point, 5 cm below the wrist. `arm.grip(True)` closes them in 0.2 s, squeezing 5 N each. An item is held if, when the fingers have closed, the grasp point is inside it (above its bottom and at least 5 mm below its top) and the grasp holds (S28). To grip an item 1 cm above the table, the wrist goes to y = −0.10 + 0.01 + 0.05 = −0.04.
- **Items.** Boxes 3 cm square (0.5 N, μ = 0.5); cans standing, 3 cm wide and 4 cm tall (1 N, μ = 0.4); in 9.5 and 9.6's last step, a bottle lying on its side, 4 cm across (2 N, μ = 0.3). 9.4's package is a 4 cm box weighing 2 N.
- **Touching.** If the arm, the gripper or a held item would pass into the table, a bin's lip or an item it is not holding, the arm stops there and the console says what touched, as the rover does at a wall; `no-collisions` fails. The pedestal is the arm's own base and does not count.
- **Effort.** The links weigh nothing. Holding a weight W with the hand x metres out from the shoulder, measured across, takes a shoulder torque of W × x. The shoulder can give 0.6 N·m and the elbow 0.5 N·m; a joint asked for more gives way (S27).
- **The sorting bench** (9.6). `sorting-bench`: the bench with a pad on the table from x = 0.18 m to 0.28 m and three bins on the left, red, blue and yellow, centred at x = −0.12, −0.21 and −0.30. Each bin is a 7 cm opening in the table with a lip 1 cm thick and 6 cm tall on each side, tops at y = −0.04. An item let go over an opening drops through and is counted. A feeder puts one item at a time on the pad, its middle somewhere from 0.20 m to 0.26 m, and the next one 1 s after the last has landed. `arm.look()` says what is on the pad, `(colour, kind, x)`, or `None` (api-requests.md A13); `task.bins` gives each bin's middle and the height of its lips (A8).
- **Numbers used all chapter.** Hand at (90°, −90°): (0.20, 0.15); (60°, −60°): (0.275, 0.130); (0°, 90°): (0.15, 0.20); (45°, −45°): (0.306, 0.106); (30°, 60°): (0.130, 0.275); (−16.3°, 90°): (0.20, 0.15) again. Reach: 0.35 m at full stretch; nearest 0.105 m, set by the elbow's 149° limit (folded right back it would be 0.05 m). Backwards: (0.20, 0.15) gives (90°, −90°) or (−16.3°, 90°); (0.30, 0) gives cos q2 = 0.458 and (36.3°, −62.7°); (−0.25, 0) with elbow 1 gives (126.9°, 90°); (0.25, −0.04) elbow up gives (43.1°, −88.5°), while elbow down would need the shoulder at −61.2°, past its limit, with the elbow under the table. The tall-box move, from (0.20, 0.15) down to (0.20, −0.04): as a joint move, (90°, −90°) to (55.5°, −110.4°) in 0.3 s, bulging 2.2 cm to the right, first touch at 0.11 s; as a straight line at 0.10 m/s, 1.90 s. Joint speeds with the hand moving straight out at shoulder height at 0.10 m/s: 0.20 m out, shoulder 0.52 and elbow 0.72 rad/s; 0.30 m, 0.67 and 1.13; 0.34 m, 1.40 and 2.43; 0.349 m, 4.37 and 7.64; the elbow passes 2 rad/s at 0.335 m. 2 N package: 0.6 N·m at 0.30 m. Friction cone half-angles: μ = 0.3, 16.7°; 0.5, 26.6°; 1.0, 45°. Bottle: held for grasp points from 1.43 cm to 2.57 cm above the table (μ = 0.3); a squeeze of 3.33 N per finger carries its weight. Sorting: about 61 s for ten items with straight moves at 0.10 m/s, 53 s at 0.20 m/s.
- **Colours.** As before: the arm blue, pads and targets yellow, joint speeds and efforts orange, the other answer (elbow up or down) a pale blue ghost, the hand's path a thin blue line. Friction cones are grey wedges at each fingertip, the finger's push an orange arrow; a cone turns green when the push lies inside it and red when it does not.
- **Widgets.** `CodeLab` (kind arm), `PredictPanel`, `OrderAndRun`, `Quiz`, `NumericAnswer`, `Figure`, `Reveal`, `ClipQuiz`, `ExplainMoment`. New in this chapter: `ArmExplorer` (W25: the arm with joint sliders, a hand to drag, the workspace, the joint-space square, joint speeds and efforts); `GripLab` (W26: two fingertips on an item, friction cones and a lift test); the side-view arm with its gripper, contacts and effort (S27); the grasp model (S28); `arm.look()` (A13) and `task.bins` (A8).
- **Worlds** (widgets.md section 6): `arm-bench`, `sorting-bench`.

---

## 9.1 `two-joints`: Two joints, one hand

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** Set two joint angles and work out where the hand ends up.
- **Objective.** The learner can name an arm's joints and links and the two angles that describe this arm's pose; work out where the hand is from the angles by adding each link's across and up, with the forearm pointing at the sum of the two angles (forward kinematics); write `hand_at(q1, q2)`; and describe the workspace, every point the hand can reach: a ring from 0.105 m to 0.35 m around the shoulder, above the table, its inside set by the elbow's limit.
- **Prerequisites.** `follow-the-plan`, `whose-left`.
- **Python introduced.** `arm.LINKS`; `arm.move_joints([q1, q2])`, which waits until the arm arrives; `arm.tip()` and `arm.joints()`; `math.radians` and `math.degrees` to move between the widgets' degrees and the radians `math.cos` expects.

### Steps

1. **Twelve centimetres.** The last moment of 8.5, replayed: the rover parked beside the shelf, the package 12 cm from its side.
   Interactive: `Quiz` "What does the rover need now?" Options: (a) "Something that reaches out and holds" (correct) (b) "To drive nearer the shelf" — feedback: "A few centimetres nearer and its side touches the shelf. The package is on the shelf, so something has to reach in." (c) "A finer map" — feedback: "The map brought it here. Maps don't lift things." Explain: "The rover needs an arm. This chapter builds one on a bench first, where it is easier to watch, and chapter 11 puts it on the rover."
2. **Joints and links.** Interactive: `ArmExplorer` (W25) in `sliders` mode: the bench arm seen from the side, a shoulder slider and an elbow slider (degrees, steps of 1°), readouts for both angles and for the hand's (x, y). Gate: `moved` (both sliders).
   Text: "A <Term>joint</Term> is where an arm bends; a <Term>link</Term> is the rigid piece between two joints. This arm has two of each: the upper arm, 0.15 m from the shoulder to the elbow, and the forearm, 0.20 m from the elbow to the wrist. The gripper hangs from the wrist and keeps itself level, like the head of a desk lamp, so two angles say where the hand is. The shoulder angle is measured from straight out to the right, counter-clockwise; the elbow angle from straight on along the upper arm."
3. **One pose by eye.** `Figure`: the arm at shoulder 90°, elbow −90°, over a grid of 5 cm squares. Interactive: `NumericAnswer` "Shoulder 90°, elbow −90°. How far to the right of the shoulder is the hand?" answer 0.20, unit m, tolerance 0.005. Explain: "The upper arm points straight up, so the elbow is at (0, 0.15). The elbow turns 90° clockwise from straight on, so the forearm points straight out to the right, 0.20 m further across. The hand is at (0.20, 0.15)."
4. **Across and up.** Text: "Each link is a step like the moves in 3.3: across = length × cos(direction), up = length × sin(direction). The upper arm points at the shoulder angle. The forearm points at the shoulder angle plus the elbow angle, because the elbow angle is measured from the upper arm: along the chain, angles add. Working out where the hand is from the joint angles is <Term>forward kinematics</Term>." `Figure`: the arm at (60°, −60°), each link an arrow with its across and up pieces dashed. Interactive: `NumericAnswer` "Shoulder 60°, elbow −60°. How far across is the hand?" answer 0.275, unit m, tolerance 0.003. Explain: "Upper arm: 0.15 × cos 60° = 0.075 across and 0.15 × sin 60° = 0.130 up. The forearm points at 60° − 60° = 0°, so it adds 0.20 across and nothing up. Hand: (0.075 + 0.20, 0.130) = (0.275, 0.130)."
5. **Code it.** "Write `hand_at`, then check it against the arm." (Code, below.)
6. **Where can it reach?** Interactive: `ArmExplorer` with `workspace` on: a "Sweep" button runs both joints through their ranges and paints every place the wrist can be without the fingers touching the table. Readout: the hand's distance from the shoulder. Gate: `swept`. Text: "Every point the hand can reach is the arm's <Term>workspace</Term>. Here it is a ring around the shoulder, 0.35 m at the outside, where the arm is straight, and cut off a little above the table, where the fingers would touch it."
   Interactive: `Quiz` "The forearm is 0.05 m longer than the upper arm, so folded right back, the hand would be 0.05 m from the shoulder. Why is the ring's inside at 0.105 m?" Options: (a) "The elbow turns at most 149° either way, so the arm can't fold right back" (correct) (b) "The table is in the way" — feedback: "Fold the arm above the table, at (90°, −149°): the hand is still 0.105 m from the shoulder." (c) "The shoulder's limits" — feedback: "Turning the shoulder swings the folded arm round in a circle. Its distance from the shoulder stays the same." Explain: "At the elbow's limit of 149° the hand is 0.105 m from the shoulder. A point nearer than that needs a tighter fold than the elbow allows."
7. **Same hand, other arm.** "Before you run the third chip, (−16.3°, 90°): where will the hand be?" Interactive: `PredictPanel` locking the lab's next run (C12). Options: (a) "At (0.20, 0.15), where (90°, −90°) put it" (correct) (b) "Below the table" — feedback: "The upper arm points down a little, 16°, but the forearm points up, at −16.3° + 90° = 73.7°." (c) "Nowhere: the arm can't take that pose" — feedback: "Both angles are inside the limits, and every pose puts the hand somewhere." Run: the arm swings round with its elbow low, at (0.144, −0.042), and the hand arrives at (0.20, 0.15). Explain: "One pose gives one hand position. One hand position can come from two poses, elbow up and elbow down, so working backwards from a place to the angles has to choose. That is the next lesson."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `follow-the-plan`).
10. **Recall question 3** (brings back `whose-left`).

### Code

World `arm-bench`. Lab id `two-joints`. Kind arm; the arm starts straight up, (90°, 0°). Variants: "60°, −60°" (`call: "check(60, -60)"`), "90°, −90°" (`call: "check(90, -90)"`), "−16.3°, 90°" (`call: "check(-16.3, 90)"`). `saves: ["hand_at"]`. `maxTime: 5`.

Starter:

```python
import math

def hand_at(q1, q2):
    # Where the wrist is when the shoulder is at q1 and the elbow at q2 (radians)
    L1, L2 = arm.LINKS                  # 0.15 and 0.20
    elbow_x = L1 * math.cos(q1)
    elbow_y = L1 * math.sin(q1)
    x = elbow_x + ___
    y = elbow_y + ___
    return (x, y)

def check(shoulder, elbow):
    # Angles in degrees: work out where the hand is, then move the arm and ask it
    q1 = math.radians(shoulder)
    q2 = math.radians(elbow)
    x, y = hand_at(q1, q2)
    print("hand_at:  ", round(x, 3), round(y, 3))
    arm.move_joints([q1, q2])
    tx, ty = arm.tip()
    print("arm.tip():", round(tx, 3), round(ty, 3))

# Try it
check(60, -60)
```

Reference solution: `x = elbow_x + L2 * math.cos(q1 + q2)` and `y = elbow_y + L2 * math.sin(q1 + q2)`.

- **Pass criteria.** In every variant: `expr` `math.dist(hand_at(*arm.joints()), arm.tip()) < 0.001` (label "hand_at agrees with where the arm's hand is"), and `expr` `math.dist(hand_at(math.radians(30), math.radians(60)), (0.130, 0.275)) < 0.002` (label "hand_at(30°, 60°) is (0.130, 0.275)").
- **Hints.** (1) "The forearm points at the shoulder angle plus the elbow angle: q1 + q2." (2) "Across uses cos and up uses sin, as in 3.3." (3) The two lines of the reference.
- **Likely wrong programs and what the learner sees.**
  - `L2 * math.cos(q2)` and `L2 * math.sin(q2)`: the forearm's direction taken from the room instead of from the upper arm. For (60°, −60°) `hand_at` says (0.175, −0.043) while the arm reports (0.275, 0.13); for (90°, −90°), (0.0, −0.05): "The elbow angle is measured from the upper arm, so in the room the forearm points at q1 + q2."
  - cos and sin swapped for the forearm: (0.075, 0.33) for (60°, −60°): "Across is cos, up is sin."
  - `L1` for the forearm: (0.225, 0.13): "The forearm is the second link, L2, 0.20 m."

### Questions

1. (This lesson) "Shoulder 0°, elbow 90°. Where is the hand?"
   - "(0.15, 0.20)" (correct)
   - "(0.20, 0.15)" — feedback: "That is (90°, −90°). Here the upper arm points straight out to the right, so the elbow is at (0.15, 0), and the forearm points at 0° + 90°: straight up."
   - "(0.35, 0)" — feedback: "That is the arm straight out to the right, with the elbow at 0°."
2. (Brings back `follow-the-plan`) "In 8.5 the rover aimed at the first route cell more than 0.15 m ahead. What happened with a lookahead of 0.40 m?"
   - "It cut the first corner and touched a table leg at 2.2 s" (correct)
   - "It docked sooner" — feedback: "Aiming far ahead cuts corners, and the corners on this route pass table legs."
   - "It turned sharply at every corner" — feedback: "That was 0.05 m: aiming at the next cell, it turned hard at each one and docked in 18.7 s."
3. (Brings back `whose-left`) "A rover facing 30°, counter-clockwise from the room's x axis, drives 0.20 m. How far up the room does it go?"
   - "0.10 m" (correct)
   - "0.17 m" — feedback: "That is across: 0.20 × cos 30° = 0.17. Up uses sin: 0.20 × sin 30° = 0.10."
   - "0.20 m" — feedback: "Only if it faced straight up the room, at 90°."

### Recap

- An arm is joints and links. This one has two joints, links of 0.15 m and 0.20 m, and a gripper that stays level.
- Forward kinematics: add the links' across and up. The forearm points at q1 + q2; along the chain, angles add.
- One pose gives one hand position; one hand position can come from two poses.
- The workspace is every point the hand can reach: here a ring from 0.105 m to 0.35 m around the shoulder, above the table.

### Media

- None beyond the interactives.
- Video idea (later): the arm sweeping through every pose while the places its hand visits fill in as a ring.

---

## 9.2 `working-backwards`: Working backwards

- **Kind** lab. **Minutes** 15. **Hardware** no.
- **Summary** Find the joint angles that put the hand on a point, and meet the two answers most points have.
- **Objective.** The learner can find the elbow angle for a point from its distance to the shoulder with the law of cosines; find the shoulder angle as the direction to the point minus the opening the bent elbow makes between the upper arm and that direction, with `math.atan2` twice; explain why most points have two answers (elbow up and elbow down), points at full reach one, and points too far or too near none; write `ik(x, y, elbow)`, returning `None` when there is no answer; and choose the answer that keeps the shoulder within its limits and the elbow above the table.
- **Prerequisites.** `two-joints`, `frames`.
- **Python introduced.** `math.acos`, and what its answers from 0° to 180° mean for an elbow that turns both ways; returning `None` and testing `if q is None:`; printing a tuple.

### Steps

1. **Drag the hand.** Interactive: `ArmExplorer` in `drag` mode: drag the hand anywhere in the workspace and the arm follows, elbow up; a switch flips it to elbow down, with the other pose drawn as a ghost. A yellow pad at (0.20, 0.15). Readouts: both angles. Gate: `dragged` (the hand on the pad with both elbow settings).
   Text: "The widget is working backwards, from where the hand should be to the angles that put it there. That is <Term>inverse kinematics</Term>. On the pad: (90°, −90°) with the elbow up, or (−16.3°, 90°) with it down."
2. **A right angle.** `Figure`: the shoulder, the elbow and the hand on the pad, a triangle with sides 0.15 and 0.20 and a dashed side from shoulder to hand. Interactive: `NumericAnswer` "How far is the pad, (0.20, 0.15), from the shoulder?" answer 0.25, unit m, tolerance 0.002. Explain: "√(0.20² + 0.15²) = √0.0625 = 0.25 m."
   Text: "Sides 0.15, 0.20 and 0.25 are 3, 4 and 5 times 0.05: the 3-4-5 triangle, with a right angle between the two short sides. So on the pad the forearm is square to the upper arm, and the elbow turns 90°, one way or the other."
3. **The rule for any point.** Text: "For a point at distance d from the shoulder, the law of cosines gives the elbow's turn: cos q2 = (d² − L1² − L2²) ÷ (2 × L1 × L2). On the pad, d² = 0.0625 = 0.0225 + 0.04, so the top is 0, and q2 = ±90°." Interactive: `NumericAnswer` "The hand at (0.30, 0). What is cos q2?" answer 0.458, tolerance 0.005. Explain: "d² = 0.09, and (0.09 − 0.0225 − 0.04) ÷ 0.06 = 0.0275 ÷ 0.06 = 0.458. So q2 = 62.7°, one way or the other."
   Interactive: `Quiz` "`math.acos` gives an angle from 0° to 180°. What does that mean for the elbow?" Options: (a) "It gives the size of the turn; the program chooses the direction" (correct) (b) "The elbow only bends one way" — feedback: "The elbow turns from −149° to 149°. acos can't know which way you want." (c) "Nothing: acos gives the whole answer" — feedback: "cos 62.7° = cos(−62.7°). Two angles share every cosine, and both poses reach the point."
4. **Then the shoulder.** `Figure`: the direction from the shoulder to the hand, atan2(y, x), and the opening between it and the upper arm that the bent elbow makes, atan2(L2 sin q2, L1 + L2 cos q2). Text: "The shoulder angle is the direction to the point minus that opening: q1 = atan2(y, x) − atan2(L2 sin q2, L1 + L2 cos q2). Both are `math.atan2(up, across)`, from 7.3." Interactive: `NumericAnswer` "On the pad with the elbow at −90°: atan2(0.15, 0.20) is 36.9°, and atan2(0.20 × sin(−90°), 0.15 + 0.20 × cos(−90°)) = atan2(−0.20, 0.15) is −53.1°. What is the shoulder angle?" answer 90, unit °, tolerance 0.5. Explain: "36.9° − (−53.1°) = 90°. With the elbow at +90° the opening is +53.1°, and the shoulder is 36.9° − 53.1° = −16.3°: elbow down."
5. **Code it.** "Write `ik`, then send the hand to three pads and one point it can't reach." (Code, below.)
6. **Which answer?** Interactive: `PredictPanel` wrapping `ArmExplorer` at the point (0.25, −0.04), where the wrist goes to take an item off the table. "Elbow down here?" Options: (a) "Works as well as elbow up" — feedback: "Look at where the elbow would go." (b) "The shoulder would have to turn to −61°, past its limit, with the elbow under the table" (correct) (c) "No answer at all" — feedback: "The point is 0.253 m from the shoulder, well inside the ring. On paper both answers exist." Reveal: the elbow-down ghost, its upper arm through the table top. Explain: "Every reachable point has its answers on paper, but the arm can use only those inside its limits and clear of everything. For work on the table to the right, elbow up (−1) is the one; over the bins on the left, 1."
7. **Out of reach.** Interactive: `Quiz` "What does `ik(0.40, 0, -1)` do?" Options: (a) "Returns None: cos q2 would be 1.625, and no angle has that cosine" (correct) (b) "Stretches the arm as far as it goes" — feedback: "That is a choice for the program that called it. ik reports that no angles reach the point." (c) "Stops the program with an error" — feedback: "`math.acos(1.625)` would, with 'math domain error'. That is why `ik` checks first." Explain: "Points beyond 0.35 m give a cosine above 1 and points nearer than 0.05 m one below −1. Between 0.05 m and 0.105 m, `ik` does answer, but the elbow can't fold that far: the arm stops at its limit and the console says so (S27)."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `two-joints`).
10. **Recall question 3** (brings back `frames`).

### Code

World `arm-bench`, with a yellow pad at each variant's point (S27). Lab id `working-backwards`. Kind arm; the arm starts straight up. Variants: "Pad 1" (`scene: { pad: [0.20, 0.15] }`, `call: "reach(0.20, 0.15, -1)"`), "Pad 2" (`scene: { pad: [0.30, 0.00] }`, `call: "reach(0.30, 0.00, -1)"`), "Pad 3, left" (`scene: { pad: [-0.25, 0.00] }`, `call: "reach(-0.25, 0.00, 1)"`), "Too far" (`scene: { pad: [0.40, 0.00] }`, `call: "reach(0.40, 0.00, -1)"`). `toolbox: ["hand_at"]`. `saves: ["ik"]`. `maxTime: 5`.

Starter:

```python
import math
from toolbox import hand_at

def ik(x, y, elbow):
    # Shoulder and elbow angles (radians) that put the hand at (x, y), or None.
    # elbow is -1 or 1: the sign of the elbow angle (on the right, -1 is elbow up).
    L1, L2 = arm.LINKS
    d2 = x * x + y * y
    c = ___                                   # cos of the elbow angle: the law of cosines
    if c < -1 or c > 1:
        return None                           # too far, or too near
    q2 = elbow * math.acos(c)
    q1 = math.atan2(y, x) - ___
    return (q1, q2)

def reach(x, y, elbow):
    q = ik(x, y, elbow)
    if q is None:
        print((x, y), "is out of reach")
        return
    print("shoulder", round(math.degrees(q[0]), 1), "elbow", round(math.degrees(q[1]), 1))
    arm.move_joints([q[0], q[1]])
    hx, hy = hand_at(q[0], q[1])
    print("hand_at says", round(hx, 3), round(hy, 3))

# Try it
reach(0.20, 0.15, -1)
```

Reference solution: `c = (d2 - L1 * L1 - L2 * L2) / (2 * L1 * L2)` and `q1 = math.atan2(y, x) - math.atan2(L2 * math.sin(q2), L1 + L2 * math.cos(q2))`.

- **Pass criteria.** "Pad 1", "Pad 2" and "Pad 3, left": `tip-at` the pad, tolerance 0.002; `no-collisions`. "Pad 1" and "Pad 2" also `expr` `arm.joints()[1] < 0` (label "Elbow up"). "Too far": `console` contains "(0.4, 0.0) is out of reach". In every variant, `expr` `[round(math.degrees(a), 1) for a in ik(0.30, 0.0, -1)] == [36.3, -62.7]` (label "ik(0.30, 0, -1) is (36.3°, −62.7°)").
- **Hints.** (1) "`d2` is already d². The law of cosines needs L1² and L2² as well: `L1 * L1`." (2) "The opening between the upper arm and the direction to the point is atan2(L2 × sin q2, L1 + L2 × cos q2)." (3) The two lines of the reference.
- **Likely wrong programs and what the learner sees.**
  - `(d2 - L1 - L2) / (2 * L1 * L2)`, the lengths not squared: c is −4.79 for Pad 1, and every pad prints "out of reach": "Every point came out of reach. The law of cosines uses the squares of the lengths: `L1 * L1`."
  - `math.atan2(x, y)`: Pad 1's hand goes to (0.15, 0.20), the pad mirrored across the diagonal, and Pad 2's to (0, 0.30): "`math.atan2` takes up first, then across: `atan2(y, x)`."
  - `+` instead of `−` before the second `atan2`: Pad 1 asks for (−16.3°, −90°), with the hand under the table, and the arm touches the table on its way down: "The arm headed under the table. q1 is the direction to the point minus the opening."
  - `q2 = math.acos(c)`, the elbow argument ignored: Pad 1 still reaches its pad, elbow down at (−16.3°, 90°), and fails "Elbow up"; for Pad 2 the shoulder would need −36.3°, stops at its −20° limit, and the hand ends at (0.288, 0.084), 8.5 cm from the pad: "Multiply by `elbow`: the program that calls `ik` chooses which way the elbow turns."

### Questions

1. (This lesson) "A point exactly 0.35 m from the shoulder. How many answers does `ik` have?"
   - "One: the arm straight, elbow 0°" (correct)
   - "Two" — feedback: "cos q2 = (0.1225 − 0.0625) ÷ 0.06 = 1, so q2 = 0°, and +0° and −0° are the same pose."
   - "None" — feedback: "0.35 m is L1 + L2: the arm reaches it fully stretched."
2. (Brings back `two-joints`) "Shoulder 45°, elbow −45°. Where is the hand?"
   - "(0.306, 0.106)" (correct)
   - "(0.106, 0.306)" — feedback: "The forearm points at 45° − 45° = 0°, straight across, so it adds 0.20 to x."
   - "(0.247, 0.247)" — feedback: "That is the whole arm straight at 45°, with the elbow at 0°."
3. (Brings back `frames`) "In the room, the dock is 0.3 m to the left of the rover and 0.3 m below it. What direction does `math.atan2(-0.3, -0.3)` give?"
   - "−135°" (correct)
   - "45°" — feedback: "atan(1) is 45°, but atan2 sees that both are negative: down and to the left."
   - "225°" — feedback: "The same direction, but atan2 answers between −180° and 180°."

### Recap

- Inverse kinematics goes from a place to the angles: the elbow first, from the distance (the law of cosines), then the shoulder, the direction to the point minus the opening the elbow makes.
- Most points have two answers, elbow up and elbow down; full reach has one; too far or too near, none.
- Not every answer on paper is usable: limits and the table rule some out.
- `ik` returns `None` when there is no answer, and the program that called it decides what to do.

### Media

- None beyond the interactives.
- Video idea (later): the hand dragged across the bench while the triangle of upper arm, forearm and shoulder-to-hand line stretches and folds, the elbow angle read off it.

---

## 9.3 `two-views`: Two views of one motion

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** See one motion as joint angles and as a path in the room, and move the hand in a straight line.
- **Objective.** The learner can show a pose as a point in joint space (a square with the shoulder angle across and the elbow angle up); explain that a joint move is a straight line in joint space and usually a curve in the room, while a straight line in the room is a curve in joint space; move the hand along a straight line by stepping evenly between two points and solving `ik` at each step (interpolation); and choose between the two: joint moves for quick swings through open space, straight lines near things.
- **Prerequisites.** `working-backwards`, `robot-size`.
- **Python introduced.** Stepping evenly between two points: `t = i / steps`, then `x0 + (x - x0) * t`; `arm.set_joints`, which starts a move and returns at once, with `sleep` to give it time; `round` to count steps.

### Steps

1. **Straight down?** The tall-box bench: a small box (3 cm square) at x = 0.20 m and, 3 cm to its right, a tall box (4 cm wide, 12 cm tall) at x = 0.265 m; the hand above the small box at (0.20, 0.15), elbow up, fingers open, 1.2 cm clear of the tall box. Interactive: `PredictPanel` wrapping a read-only `CodeLab`: `q = ik(0.20, -0.04, -1)` and `arm.move_joints([q[0], q[1]])`, a joint move down to where the fingers would close on the small box. "What does the hand do on the way down?" Options: (a) "Goes straight down" — feedback: "Each joint turns steadily from where it starts to where it ends. Watch the hand, not the joints." (b) "Bows out to the right" (correct) (c) "Bows out to the left" — feedback: "Run it and watch which way the hand bows." Run: the hand bows to the right, and at 0.11 s the right finger touches the tall box, with the wrist 2.1 cm right of the line and still 12 cm above where it was going. Explain: "Both joints turned evenly, and both would have arrived together after 0.3 s. Joints turning evenly don't move the hand evenly along a line: its path is a curve, here bowing up to 2.2 cm to the right."
2. **Joint space.** Interactive: `ArmExplorer` with the joint-space square beside the side view: the shoulder angle across (−20° to 200°), the elbow angle up (−149° to 149°), and a dot for the pose. Dragging the dot moves the arm and moving the arm moves the dot. With `obstacles` on, every pose in which the arm, the fingers or a held item would touch the table or a box is shaded grey. Step 1's move plays in both views: a straight line in the square that runs into the tall box's grey shape, a curve in the room. Gate: `moved` (the dot in the square).
   Text: "Every pose of this arm is one point in a square: the shoulder angle across, the elbow angle up. That square is the arm's <Term>joint space</Term>. A joint move is a straight line in it, and usually a curve in the room. It is the arm's configuration space, as the floor with every obstacle grown was the rover's in 8.4: the tall box becomes a grey shape there, and the joint move's line crosses it."
3. **Straight in the room.** Text: "To move the hand along a line, walk along the line: point i of n is start + (end − start) × i ÷ n. Solve `ik` at each point and move the joints there, one small step at a time. Working out points evenly spaced between two others is <Term>interpolation</Term>." Interactive: `NumericAnswer` "From (0.20, 0.15) to (0.20, −0.04) in 10 equal steps. What is y after step 3?" answer 0.093, unit m, tolerance 0.001. Explain: "0.15 + (−0.04 − 0.15) × 3 ÷ 10 = 0.15 − 0.057 = 0.093 m."
4. **Code it.** "Write the line inside `move_straight`." (Code, below.)
5. **Two views of your line.** Interactive: `ArmExplorer` replaying the lab's last run in both views (`replay: { lab: "two-views" }`). Text: "In the room, a straight line. In joint space, a curve that bows up to 12° away from the joint move's line and passes beside the tall box's grey shape instead of through it. The straight line took 1.9 s at 10 cm/s; the joint move would have taken 0.3 s. Straight lines are slower, and they put the hand exactly where you expect it."
6. **Which move when?** Interactive: `Quiz` "The hand must swing from above the pad, (0.23, 0.05), to above a bin on the left, (−0.21, 0.05), high over everything. Joint move or straight line?" Options: (a) "Joint move: quick, and nothing is near" (correct) (b) "Straight line: always safer" — feedback: "Halfway along that line the hand would be 5 cm above the shoulder, inside the ring it can't reach. Some straight lines can't be done at all." (c) "Either: the hand ends in the same place" — feedback: "It does, but on the way the two moves take very different paths, and only one of them exists." Explain: "Joint moves are quick and never ask a joint for more speed than it has, but the hand's path is a curve you have to check. Straight lines put the hand where you can predict it, so use them near things. In 9.6 the hand goes down to an item and back up on straight lines, and swings to the bins with a joint move."
7. **Over the top.** Interactive: `PredictPanel` wrapping `ArmExplorer` playing a joint move from above the pad, (0.23, 0.05) with the elbow up, (69.8°, −96.8°), to above the red bin, (−0.12, 0.05) with elbow 1, (66.5°, 139.5°). "The elbow goes from −96.8° to +139.5°. What does the arm do on the way?" Options: (a) "Swings up and over, nearly straight up in the middle" (correct) (b) "Sweeps low across the table" — feedback: "The elbow passes through 0° on the way, and at that moment the arm is straight. Which way is it pointing then?" (c) "Nothing: the elbow can't change sides" — feedback: "The elbow turns from −149° to 149°, so it can pass through 0°." Run: 2.1 s; at 0.8 s the arm is straight, pointing up at 68°, and halfway the hand is 0.34 m up, 0.29 m above where it started, before it comes down over the bin. Explain: "In joint space this is a straight line across the elbow's 0° line; in the room, a high arch. A joint move passes full stretch without trouble. 9.4 shows why a straight line near full stretch is another matter."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `working-backwards`).
10. **Recall question 3** (brings back `robot-size`).

### Code

World `arm-bench` with the tall-box items (S27: `items: [{ kind: "box", x: 0.20 }, { kind: "tall box", x: 0.265 }]`), fingers open. Lab id `two-views`. Kind arm. Variants: "From (0.20, 0.15)" (`start: [1.571, -1.571]`, the hand at (0.20, 0.15)), "From (0.20, 0.20)" (`start: [1.529, -1.274]`, the hand at (0.20, 0.20)). `toolbox: ["ik"]`. `saves: ["move_straight"]`. `maxTime: 5`.

Starter:

```python
import math
from toolbox import ik

def move_straight(x, y, elbow, speed):
    # Move the hand along a straight line from where it is to (x, y), at speed m/s
    x0, y0 = arm.tip()
    distance = math.hypot(x - x0, y - y0)
    steps = max(1, round(distance / (speed * 0.02)))    # one small step every 0.02 s
    for i in range(1, steps + 1):
        t = i / steps
        q = ik(___, ___, elbow)
        arm.set_joints([q[0], q[1]])
        sleep(0.02)

move_straight(0.20, -0.04, -1, 0.10)
print("down at", round(clock(), 2), "s")
```

Reference solution: `q = ik(x0 + (x - x0) * t, y0 + (y - y0) * t, elbow)`.

- **Pass criteria.** In both variants: `tip-at` x 0.20, y −0.04, tolerance 0.003; `no-collisions`; `finish-within` 3 s. The straight line takes 1.90 s from (0.20, 0.15) and 2.40 s from (0.20, 0.20); each step moves the hand 2 mm, which the joints cover in well under 0.02 s.
- **Hints.** (1) "At step i the hand should be a fraction t of the way from (x0, y0) to (x, y)." (2) "x0 + (x − x0) × t is x0 when t is 0 and x when t is 1." (3) The line of the reference.
- **Likely wrong programs and what the learner sees.**
  - `ik(x, y, elbow)` at every step: every step asks for the end point, so the arm makes a joint move and touches the tall box at 0.11 s (0.16 s from the higher start): "Every step asked for the end, so the arm took the joint path. Step from (x0, y0) toward (x, y): x0 + (x − x0) × t."
  - `x + (x0 - x) * t`: the first step asks for a point next to the end, the arm swings there in one joint move and touches the tall box: "Your line runs from the end back to the start. At t = 0 you want (x0, y0)."
  - `sleep(0.02)` deleted: no time passes inside the loop, the program ends at 0 s, and the arm never moves: "The loop ran without `sleep()`, so no time passed and the arm didn't move. Each step needs its 0.02 s."

### Questions

1. (This lesson) "A joint move takes the arm from pose A to pose B. What shape is it in joint space, and in the room?"
   - "A straight line in joint space, usually a curve in the room" (correct)
   - "A straight line in both" — feedback: "In step 1 the hand bowed 2.2 cm off the line while both joints turned evenly."
   - "A curve in joint space, a straight line in the room" — feedback: "That is `move_straight`, the other way round."
2. (Brings back `working-backwards`) "Why do programs pass elbow = −1 to `ik` for points on the table to the right?"
   - "Elbow down there would need the shoulder past its limit, with the elbow under the table" (correct)
   - "−1 means the right-hand side" — feedback: "`elbow` is the sign of the elbow angle. On the right, −1 happens to be elbow up."
   - "`ik` only works with −1" — feedback: "`ik` answers for either sign. Here one of the answers is no use."
3. (Brings back `robot-size`) "In 8.4 the planner grew every obstacle by the rover's radius. Why?"
   - "So it could plan for the rover's middle as a point" (correct)
   - "To leave room for errors in the map" — feedback: "Growth by the radius keeps the body clear. Any margin for errors comes on top."
   - "To make the search faster" — feedback: "Growing does close cells, but the reason is the rover's body."

### Recap

- Joint space is a square of shoulder angle against elbow angle; every pose is a point in it.
- A joint move is a straight line in joint space and usually a curve in the room; a straight line in the room is a curve in joint space.
- To move the hand straight, interpolate: step evenly along the line and solve `ik` at every step.
- Joint moves for quick swings through open space; straight lines near things.

### Media

- None beyond the interactives.
- Video idea (later): the same move made both ways, the room and the joint-space square side by side, the tall box a grey shape in the square.

---

## 9.4 `awkward-poses`: Where arms struggle

- **Kind** lesson. **Minutes** 13. **Hardware** no.
- **Summary** Stretch the arm toward full reach and watch joint speeds and motor effort climb.
- **Objective.** The learner can explain why moving the hand steadily toward full stretch needs faster and faster joints, and why at full stretch it can't move outward at all (a singularity); read joint speeds against the 2 rad/s limit and say what the arm does when one is reached; work out the shoulder torque needed to hold a weight as weight × distance across, and how far out a motor can hold it; and choose poses away from full stretch, with heavy loads near the body.
- **Prerequisites.** `two-views`, `strong-or-fast`.
- **Python introduced.** A speed from two nearby values, `(after - before) / DT`; `abs` for its size.

### Steps

1. **Reach out steadily.** Interactive: `ArmExplorer` in `stretch` mode: the hand moves straight out at shoulder height, at 0.10 m/s, from 0.20 m to 0.349 m (play, pause, scrub), with two orange bars for the shoulder's and the elbow's speed and the 2 rad/s limit marked on each. Gate: `ran`. Text: "The hand moves at the same speed all the way. Watch the elbow: 0.72 rad/s with the hand 0.20 m out, 1.13 at 0.30 m, past its limit at 0.335 m, and 7.6 at 0.349 m."
   Interactive: `Quiz` "Why does the elbow have to turn faster and faster?" Options: (a) "Near full stretch, turning the elbow moves the hand mostly up or down, hardly outward" (correct) (b) "The motor is tiring" — feedback: "These speeds are worked out from the pose alone. A fresh motor would need the same." (c) "The arm is heavier when stretched" — feedback: "The arm in this widget carries nothing; weight doesn't come into these speeds."
2. **Full stretch.** `Figure`: the arm straight, with the direction each joint moves the hand drawn at the wrist: both square to the arm. Text: "With the arm straight, turning either joint moves the hand round a circle, at right angles to the arm. No joint motion moves it outward along the arm, however fast. A pose where the hand can't move in some direction is a <Term>singularity</Term>. Near one, small hand motions need large joint speeds."
   `Reveal` "Arms with more joints": "Arms with six joints have singularities inside their reach as well as at its edge. Robot programmers find them with a table of how much each joint's speed moves the hand, the Jacobian. This course stops at the picture."
3. **What the arm does.** Interactive: `PredictPanel` wrapping a read-only `CodeLab`: the learner's `move_straight` from (0.20, 0) out to (0.348, 0) at 0.10 m/s. "The elbow can't turn faster than 2 rad/s. What happens near the end?" Options: (a) "Both joints slow down together; the hand stays on the line and falls a little behind" (correct) (b) "The hand leaves the line" — feedback: "The arm slows both joints by the same factor (S27), so the hand keeps to the line." (c) "Nothing" — feedback: "Watch the elbow's bar from 0.335 m on." Run: the elbow's bar reaches its limit at 0.335 m; the hand stays within 0.1 mm of the line, falls up to 2 mm behind, and arrives at 1.53 s instead of 1.48 s. Explain: "Only a small delay, because the line ends 2 mm short of full stretch. Programs keep the hand's work away from the edge of the workspace, where a small error in the target asks for impossible speeds: 9.6's pad is 0.20 m to 0.26 m out."
4. **Effort.** Text: "Holding something out costs effort too. In 2.3, torque was force × distance from the axis. Holding a weight W with the hand x out from the shoulder, the shoulder must give W × x, where x is measured across: whether the hand is high or low doesn't matter." `Figure`: the arm holding a package, its weight an arrow straight down, the distance across from the shoulder marked. Interactive: `NumericAnswer` "A 2 N package held with the hand 0.25 m out. What torque must the shoulder give?" answer 0.5, unit N·m, tolerance 0.01. Explain: "2 × 0.25 = 0.5 N·m." Then `NumericAnswer` "This shoulder can give at most 0.6 N·m. How far out can it hold the package?" answer 0.30, unit m, tolerance 0.005. Explain: "0.6 ÷ 2 = 0.30 m. A heavier load means less reach."
5. **Past the limit.** Interactive: `PredictPanel` wrapping a read-only `CodeLab`: holding the 2 N package with the hand at (0.20, 0.05), `move_straight(0.34, 0.05, -1, 0.10)` and then `sleep(1)`; the shoulder's effort bar beside the stage. Options: (a) "It holds the package out at 0.34 m" — feedback: "2 × 0.34 = 0.68 N·m, and the shoulder gives 0.6." (b) "The arm sinks until the package rests on the table" (correct) (c) "The elbow gives way" — feedback: "The package hangs at most 0.20 m across from the elbow: 0.40 N·m, inside the elbow's 0.5." Run: at 1.0 s, with the hand 0.30 m out, the shoulder's bar reaches its limit and the console says the shoulder gave way; from there the arm sinks as it moves, and at about 1.7 s the package lands on the table, 0.34 m out (S27). Explain: "Near full stretch an arm is at its weakest for holding as well as its slowest for moving outward. Robots carry heavy things close to their bodies for the same reason people do."
6. **Keep it close.** Interactive: `Quiz` "On the rover, in chapter 11, a 2 N package sits 0.33 m from the arm's shoulder. What should the program do?" Options: (a) "Drive closer first, so the hand works 0.20 to 0.25 m out" (correct) (b) "Lift it with the elbow down" — feedback: "The shoulder's torque depends only on the distance across, whichever way the elbow bends." (c) "Lift it quickly, before the arm sinks" — feedback: "Holding takes the torque, however fast the lift: 2 × 0.33 = 0.66 N·m is too much at any speed."
7. **Code it.** "Work out the joint speeds yourself." (Code, below.)
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `two-views`).
10. **Recall question 3** (brings back `strong-or-fast`).

### Code

World `arm-bench`; the program doesn't move the arm. Lab id `awkward-poses`. Kind arm. `toolbox: ["ik"]`. `maxTime: 5`.

Starter:

```python
from toolbox import ik

SPEED = 0.10        # m/s: the hand moving straight out at shoulder height
DT = 0.001          # s: a very short time

x = 0.20
while x < 0.349:
    before = ik(x, 0, -1)
    after = ik(x + SPEED * DT, 0, -1)      # where the joints must be DT later
    shoulder = ___
    elbow = ___
    print("x", round(x, 3), "shoulder", round(shoulder, 2), "elbow", round(elbow, 2), "rad/s")
    x = x + 0.01
```

Reference solution: `shoulder = abs(after[0] - before[0]) / DT` and `elbow = abs(after[1] - before[1]) / DT`. It prints fifteen lines, from "x 0.2 shoulder 0.52 elbow 0.72 rad/s" to "x 0.34 shoulder 1.4 elbow 2.44 rad/s" (the widget's 2.43 is the speed at exactly 0.34 m; this measures it over the next 0.1 mm, where it is still climbing).

- **Pass criteria.** `console` contains "x 0.2 shoulder 0.52 elbow 0.72 rad/s"; `console` contains "x 0.3 shoulder 0.67 elbow 1.13 rad/s"; `console` contains "x 0.34 shoulder 1.4 elbow 2.44 rad/s".
- **Hints.** (1) "A speed is how far something turned divided by how long it took: (after − before) ÷ DT." (2) "`before[1]` is the elbow's angle; `abs` keeps the speed positive." (3) The two lines of the reference.
- **Likely wrong programs and what the learner sees.**
  - No `/ DT`: every speed prints as 0.0: "Those are the turns in 0.001 s. Divide by DT for radians per second."
  - `[0]` in both lines: the elbow column repeats the shoulder's: "Both columns are the same. The elbow is `[1]`."
  - No `abs`: the shoulder's column is negative, "x 0.2 shoulder -0.52 ...": "The shoulder turns clockwise as the hand goes out, so its change is negative. A speed is its size: `abs()`."

### Questions

1. (This lesson) "A 1 N can held with the hand 0.30 m out, then 0.15 m out. How do the shoulder torques compare?"
   - "0.30 N·m, then 0.15 N·m: half the distance, half the torque" (correct)
   - "The same: the can weighs the same" — feedback: "Torque is weight × distance across. The same weight further out takes more."
   - "0.30 N·m, then 0.60 N·m" — feedback: "Nearer the shoulder takes less: 1 × 0.15 = 0.15 N·m."
2. (Brings back `two-views`) "Why does 9.6 swing to the bins with a joint move, not a straight line?"
   - "A straight line from the pad to a bin passes close over the shoulder, where the hand can't go" (correct)
   - "Joint moves are always safer" — feedback: "9.3's first joint move hit the tall box. They are safe where nothing is near the hand's curve."
   - "A straight line would be too slow" — feedback: "Slower, yes, but it can't be done at all: halfway along, the hand would be 5 cm from the shoulder."
3. (Brings back `strong-or-fast`) "2.3's motor turned at 15 rad/s with no load and stalled at 0.10 N·m. A 5 N pull on a spool of radius 0.01 m: how fast does it turn?"
   - "7.5 rad/s" (correct)
   - "It stalls" — feedback: "5 N × 0.01 m = 0.05 N·m, half the stall torque."
   - "15 rad/s" — feedback: "Any load costs speed. Half the stall torque costs half the speed."

### Recap

- Moving the hand steadily toward full stretch needs faster and faster joints: for the elbow, 0.72 rad/s 0.20 m out, 2.43 at 0.34 m, 7.6 at 0.349 m.
- At full stretch the hand can't move outward at all: a singularity.
- Holding weight W with the hand x out takes a shoulder torque of W × x; 0.6 N·m holds 2 N out to 0.30 m.
- Work away from the edge of the workspace, and keep heavy things close.

### Media

- None beyond the interactives.
- Video idea (later): a full kettle held at arm's length, beside the arm sinking with its package.

---

## 9.5 `holding-on`: Holding on

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** Place two fingers on odd shapes and change the friction to see what holds and what slips.
- **Objective.** The learner can explain that two fingers hold an item by friction; work out whether friction can carry an item's weight (2 × μ × squeeze against the weight); draw a friction cone at a contact, half-angle tan⁻¹ μ, and say that a contact holds only if the finger's push lies inside it; predict whether a grasp on a box, a standing can or a lying bottle holds at a given height; choose where to grip a round item (through its middle); and write the pick sequence: open, above, straight down, close, wait, straight up, check.
- **Prerequisites.** `awkward-poses`, `state-machines`.
- **Python introduced.** `arm.grip(True)` and `arm.grip(False)`; `arm.holding()`, which names the held item ("red box") or returns `None`; a function that returns what happened, for the caller to check.

### Steps

1. **Pinch.** Text: "Pick up a pen between finger and thumb. Nothing hooks under it: your fingers press its sides, and friction at the two contacts carries its weight. A robot's two-fingered <Term>gripper</Term> holds the same way, and where and how its fingers hold an item is the <Term>grasp</Term>." Interactive: `GripLab` (W26) with a box between two fingertips: sliders for the squeeze (0 to 8 N per finger) and the friction coefficient μ (0.1 to 1.0), and a "Lift" button. Readouts: the weight, and the most friction can carry, 2 × μ × squeeze. Gate: `lifted` (once held, once slipped). Text: "Each contact can resist a slide along the surface up to μ times the push into it, so two contacts carry up to 2 × μ × squeeze."
   Interactive: `NumericAnswer` "A bottle weighs 2 N, and its plastic gives μ = 0.3. How hard must each finger squeeze for friction to carry it?" answer 3.33, unit N, tolerance 0.05. Explain: "2 × 0.3 × squeeze ≥ 2, so squeeze ≥ 2 ÷ 0.6 = 3.33 N. This gripper squeezes 5 N: enough."
2. **Push at a slant.** Text: "A push straight into a surface can't slide along it. A push at a slant can, if the slant is too much. The <Term>friction cone</Term> is the range of push directions a contact can take without slipping: a wedge around the line square to the surface, with half-angle tan⁻¹ μ." `Figure`: a fingertip on a surface with its cone, one push inside (holds) and one outside (slides). Interactive: `NumericAnswer` "What is the half-angle of the friction cone for μ = 0.3?" answer 16.7, unit °, tolerance 0.3. Explain: "tan⁻¹ 0.3 = 16.7°. μ = 1.0, about what rubber fingertips give on many surfaces, makes a cone of 45°."
3. **A round item.** Interactive: `GripLab` with the bottle lying on its side (4 cm across, 2 N, μ = 0.3) and a slider for the grasp height, 0 to 4 cm above the table; the cones drawn at both fingertips, the pushes straight across. Gate: `lifted` at three heights. Text: "The fingers push straight across. On a flat, upright side, that is square to the surface at any height. On a round side, the surface under a fingertip is tilted, more the further the fingertip is from the middle height."
   Interactive: `PredictPanel` (the slider at 1 cm): "Gripped 1 cm above the table, 1 cm below the bottle's middle. Will it hold?" Options: (a) "Yes: 5 N is more than the 3.33 N it needs" — feedback: "That is about carrying its weight. Look at the cones first." (b) "No: the surface is tilted 30°, outside the 16.7° cone, and the fingers squeeze it out" (correct) (c) "Only if the fingers squeeze harder" — feedback: "A harder squeeze pushes it out harder. The push lies outside the cone whatever its size." Run: the fingers close, and the bottle squirts up out of them and rolls off the table. Explain: "The tilt under each fingertip is the angle whose sine is 1 cm ÷ 2 cm: 30°. Outside the cone the contacts slide, and the squeeze itself pushes the bottle out, like a wet bar of soap. Through the middle the surface is upright and the pushes are square to it. With μ = 0.3 the fingertips must be within 5.7 mm of the middle height, from 1.43 cm to 2.57 cm above the table."
4. **Change the friction.** Interactive: `Quiz` "Rubber on the fingertips raises μ to 1.0, a cone of 45°. Gripped 1 cm above the table now?" Options: (a) "It holds: 30° is inside 45°" (correct) (b) "It still slips" — feedback: "tan⁻¹ 1.0 = 45°, wider than the 30° tilt." (c) "Can't tell without the weight" — feedback: "Whether the squeeze pushes it out depends only on the tilt and the cone. Then the weight: 2 × 1.0 × 5 = 10 N carries 2 N." Explain: "Grippy fingertips widen the cone, which is why many robot fingers have rubber tips. Gripping through the middle works whatever μ is."
5. **The pick, in order.** Interactive: `OrderAndRun` (W6) on the bench with a red box on the table at x = 0.23 m. `before`: `from toolbox import ik, move_straight`. `lines`: `arm.grip(False)` / `q = ik(0.23, 0.04, -1)` / `arm.move_joints([q[0], q[1]])` / `move_straight(0.23, -0.04, -1, 0.10)` / `arm.grip(True)` / `sleep(0.2)` / `move_straight(0.23, 0.05, -1, 0.10)` / `print(arm.holding())`. Checks: `console` contains "red box"; `no-collisions`. Text: "Seven steps and a check, in an order that matters." Explain, after a pass: "Open before you go down, close only once the fingertips are 1 cm above the table, and give the fingers their 0.2 s before you lift: lift at once and they finish closing 2 cm higher, at the box's top edge, holding nothing."
6. **Code it.** "Turn the sequence into `pick(x, y)`, for any item on any surface." (Code, below.)
7. **When it misses.** Interactive: `Quiz` "Your `pick` returns `None`. What should the program do next?" Options: (a) "Say so, and look again before trying anything else" (correct) (b) "Carry on to the bin" — feedback: "With nothing in the fingers the bin gets nothing, and the item is still out there, or on the floor." (c) "Try the same grasp again at once" — feedback: "The same grasp in the same place may fail the same way. 6.3's escape did something different from last time." Explain: "Check, then decide. The sorting project's program looks again after a miss."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `awkward-poses`).
10. **Recall question 3** (brings back `state-machines`).

### Code

World `arm-bench` with one item on the table. Lab id `holding-on`. Kind arm. Variants: "Box" (`scene: { items: [{ kind: "box", colour: "red", x: 0.23 }] }`, `call: "test(0.23)"`), "Can" (`scene: { items: [{ kind: "can", colour: "blue", x: 0.21 }] }`, `call: "test(0.21)"`), "Box further out" (`scene: { items: [{ kind: "box", colour: "yellow", x: 0.26 }] }`, `call: "test(0.26)"`). `toolbox: ["ik", "move_straight"]`. `saves: ["pick"]`. `maxTime: 10`.

Starter:

```python
from toolbox import ik, move_straight

TABLE = -0.10                    # the table top, m

def pick(x, y):
    # Pick up the item standing at x on a surface at height y.
    # Returns the name of what the fingers hold, or None.
    if x > 0:
        elbow = -1               # on the right, -1 is elbow up
    else:
        elbow = 1
    arm.grip(False)
    q = ik(x, y + 0.14, elbow)
    arm.move_joints([q[0], q[1]])               # 8 cm above the grip
    move_straight(x, ___, elbow, 0.10)          # down: fingertips 1 cm above the surface
    arm.grip(True)
    sleep(0.2)                                  # the fingers take 0.2 s to close
    move_straight(x, y + 0.15, elbow, 0.10)     # up: the item's bottom 3 cm above the bins' lips
    return ___

def test(x):
    name = pick(x, TABLE)
    print("Holding:", name)
    sleep(1)
    print("Still holding:", arm.holding())

# Try it
test(0.23)
```

Reference solution: `move_straight(x, y + 0.06, elbow, 0.10)` (the grasp point is 5 cm below the wrist, and 1 cm above the surface) and `return arm.holding()`.

- **Pass criteria.** "Box": `console` contains "Holding: red box" and "Still holding: red box". "Can": `console` contains "Holding: blue can" and "Still holding: blue can". "Box further out": `console` contains "Holding: yellow box" and "Still holding: yellow box". Every variant: `no-collisions`. In our model each run takes 3.6 to 3.8 s, and the fingertips pass 5 mm above the table at the grip.
- **Hints.** (1) "The fingertips meet 5 cm below the wrist. For them to be 1 cm above the surface at height y, where must the wrist be?" (2) "`pick` should hand back what the fingers hold: `arm.holding()`." (3) The two lines of the reference.
- **Likely wrong programs and what the learner sees.**
  - `y + 0.05`: the grasp point at the table top, and the rounded fingertips, which reach 5 mm lower, touch the table: "The fingertips touched the table. They meet 5 cm below the wrist, so for a grip 1 cm up the wrist goes to y + 0.06."
  - `y + 0.10`: the grasp point 5 cm above the table, above both the box and the can: "Holding: None": "The fingers closed above the item. A box is 3 cm tall and a can 4 cm; grip 1 cm above the table."
  - `sleep(0.2)` deleted: the arm starts up while the fingers close, and they finish 2 cm higher. The can, 4 cm tall, is still held 1 cm below its top; the boxes are not: "The fingers take 0.2 s to close. Wait for them before you lift."
  - `return arm.holding`, without brackets: "Holding: <bound method ...>": "`arm.holding` without brackets is the function itself. Call it: `arm.holding()`."

### Questions

1. (This lesson) "A can (μ = 0.4) weighs 1 N, and each finger squeezes 5 N. Can friction carry it?"
   - "Yes: up to 2 × 0.4 × 5 = 4 N" (correct)
   - "No: friction carries only μ × the weight, 0.4 N" — feedback: "Friction depends on the push into the surface, the squeeze, not on the weight."
   - "Only if it is gripped through its middle" — feedback: "A standing can's side is upright at any height, so the pushes are square to it wherever the fingers close."
2. (Brings back `awkward-poses`) "The shoulder gives 0.6 N·m. How far out can it hold the 1 N can?"
   - "0.60 m: further than the arm reaches, so anywhere it can reach" (correct)
   - "0.30 m" — feedback: "That was the 2 N package. Half the weight, twice the distance: 0.6 ÷ 1 = 0.60 m."
   - "0.06 m" — feedback: "0.6 ÷ 1 = 0.6 m, not 0.06."
3. (Brings back `state-machines`) "In 6.1, what happened when a state's transition was already true as the state began?"
   - "It fired at once, and the state lasted no time" (correct)
   - "It waited one pass first" — feedback: "The test runs on the state's first pass, and it is already true."
   - "The program stopped with an error" — feedback: "As far as Python is concerned nothing is wrong; the state is skipped."

### Recap

- Two fingers hold by friction, carrying up to 2 × μ × squeeze.
- A contact holds only if the finger's push lies inside its friction cone, half-angle tan⁻¹ μ.
- Upright sides take a straight push at any height; round sides only near their middle height.
- The pick: open, above, straight down, close, wait 0.2 s, straight up, then check `arm.holding()`.

### Media

- None beyond the interactives.
- Video idea (later): a wet bar of soap squirting out of a hand, then the bottle squirting out of the fingers, both slowed down.

---

## 9.6 `sorting-arm`: Project: sorting arm

- **Kind** project. **Minutes** 35. **Hardware** no.
- **Summary** Sort ten items into bins without dropping one.
- **Objective.** The learner can combine `ik` (9.2), `move_straight` (9.3) and `pick` (9.5) with a joint move over the bins in one program; wait for each item and read what it is with `arm.look()`; choose the elbow for each side; label each phase of the work on the recorder; recover from a missed grasp; test on one feed before three; and explain why a program with a rule for every object can't keep up with new objects.
- **Prerequisites.** `holding-on`, `getting-unstuck`.
- **Python introduced.** `arm.look()` (api-requests.md A13) and unpacking its three values; `task.bins[colour]` (A8).

### Steps

1. **The brief.** "A feeder puts items on the pad one at a time: 3 cm boxes and 4 cm cans, red, blue or yellow. Put each in the bin of its colour, on the left. Ten items, all ten in the right bins, nothing dropped and nothing touched, within 180 s. Three feeds, each with its own items in its own order at its own places on the pad: pass all three."
   `Figure`: the sorting bench from the side: the pad, the three bins with their lips, the arm.
2. **Plan one item.** Interactive: `Order`: "Wait until `arm.look()` sees an item" / "Pick it up" / "If the fingers are empty, say so and go back to waiting" / "Swing over the bin of its colour" / "Open the fingers". Explain: "Look before you reach: the feeder brings the next item 1 s after the last one lands, so the pad is often empty when the arm comes back."
3. **Build it.** "Test on 'Feed 1' first: choose its chip before you press Run." (Code, below; C9.)
4. **Run all three.** The lab's own run (C9): the three feeds in the background, then a tick or a cross on each chip. In our runs the reference sorts ten of ten in 62.4 s, 61.0 s and 61.3 s, without a touch. Text: "Faster? Straight moves at 0.20 m/s took our runs to 53 s, still without a touch. Near things, slower is safer; 0.10 m/s is the course's choice."
5. **Elbow over the bins.** "Change `place` to use elbow −1 everywhere and predict what happens." Interactive: `PredictPanel` locking the lab's next run (C12). Options: (a) "The same as before" — feedback: "On the left, −1 is elbow down." (b) "The shoulder runs out of turn, and some items are let go short of their bins" (correct) (c) "`ik` returns None" — feedback: "The bins are in reach, and `ik` answers for either elbow." Run: elbow down over the bins asks for the shoulder at 248° (red), 230° (blue) and 205° (yellow); it stops at its 200° limit. Red items are let go beside the pedestal, blue ones over the red bin's lip, and only the yellow ones reach their bin: 4 or 5 of ten in our model, which also has the arm touching a lip in every feed. Explain: "On each side, use the elbow that is up there: −1 on the right, 1 on the left. The joint move between them flips the elbow, up and over."
6. **Find a failure.** Interactive: `ClipQuiz` (W19) on a run whose `place` uses `arm.set_joints` instead of `arm.move_joints` (recorded at `/dev`): the arm starts its swing, the fingers open at once, and the box falls back onto the pad. "Why did the box land back on the pad?" Options: (a) "`set_joints` starts the swing and returns at once, so the fingers opened before the arm had gone anywhere" (correct, lesson `two-views`) (b) "The grip was too weak" — feedback: "It held the box all the way up. Look at when the fingers opened." (lesson `holding-on`) (c) "The bin was in the wrong place" — feedback: "The arm never got there." (lesson `working-backwards`). Cause: the moment the fingers open, label "Fingers open: the swing has only begun". Explain: "In that run every item lands back on the pad and is picked up again, and after ten tries nothing is sorted."
7. **Explain a moment.** Interactive: `ExplainMoment` (W20) on the learner's own "Feed 1" run, `minWords: 15`. Example answer: "Here the arm is nearly straight, pointing up. The swing to the yellow bin turns the elbow from about −90° to +60° in one joint move, so it passes 0°, straight, on the way. A straight line across would pass over the shoulder, where the hand can't go."
8. **Share it.** A replay link to the learner's best run (C11).
9. **The failure that leads on: a new object.** "One more feed: the same as Feed 1, except that the fourth item is a bottle lying on its side." Interactive: `PredictPanel` locking the lab's run of the "Bottle" chip (`checks: []`). Options: (a) "It is sorted like the rest" — feedback: "Where does your `pick` put the fingertips, and where is the bottle's middle?" (b) "It squirts out of the fingers, and the program carries on with the next item" (correct) (c) "The program stops" — feedback: "Your program checks what `pick` returns and looks again after a miss." Run: the fingertips close 1 cm above the table, 1 cm below the bottle's middle; it squirts up and rolls off the end of the table; the console says "Missed the blue bottle"; the other nine are sorted by 57.6 s. Explain: "You know the fix from 9.5: grip a lying bottle through its middle, 2 cm up. Add `if kind == "bottle":` to your program if you like. Now picture a real sorting line: mugs on their sides, bananas, bags of rice, a thousand kinds of thing, each needing its own rule. A rule for every object can't keep up. The next chapter asks whether a robot can learn what to do from examples instead."

### Code

World `sorting-bench` (widgets.md section 6). Lab id `sorting-arm`. Kind arm. Variants: "Feed 1" to "Feed 3" (seeds 1 to 3: ten items each, boxes and standing cans, colours and places on the pad drawn from the seed); "Bottle" (seed 1, with the fourth item a blue bottle lying on its side at x = 0.24 m; `checks: []`). `require: 3`. `toolbox: ["ik", "move_straight", "pick"]`. `saves: ["place"]`. `maxTime: 180`. The state lane (C10) shows the program's `plot("state", ...)` labels.

Starter:

```python
from toolbox import ik, move_straight, pick

TABLE = -0.10

def place(x, y):
    # Swing the hand over (x, y) with a joint move and let go,
    # with the bottom of the held item 3 cm above y
    if x > 0:
        elbow = -1
    else:
        elbow = 1
    q = ik(x, y + 0.09, elbow)
    ___                                    # the joint move
    arm.grip(False)
    sleep(0.2)

for k in range(10):
    plot("state", "wait")
    # Wait until arm.look() sees an item: it returns None while the pad is empty
    ___
    colour, kind, x = seen
    plot("state", "pick")
    name = pick(x, TABLE)
    if name is None:
        plot("state", "missed")
        print("Missed the", colour, kind)
    else:
        plot("state", "carry")
        # Find this colour's bin in task.bins and place the item over it
        ___
print("Done at", round(clock(), 1), "s")
```

Reference solution: in `place`, `arm.move_joints([q[0], q[1]])`; the wait,

```python
    seen = arm.look()
    while seen is None:
        sleep(0.05)
        seen = arm.look()
```

and the carry,

```python
        bin_x, lip_y = task.bins[colour]
        place(bin_x, lip_y)
```

- **Pass criteria.** In each feed: `expr` `sim.sorted == 10` (label "All ten items in the right bins"); `expr` `sim.dropped == 0` (label "Nothing dropped"); `no-collisions`; `finish-within` 180 s (S27 gives `sim.sorted`, `sim.wrong` and `sim.dropped` on the sorting bench). Project: all three (`require: 3`). In our model: the reference, 62.4 s, 61.0 s and 61.3 s; with straight moves at 0.20 m/s, 53.8 s, 52.4 s and 52.7 s; with the descent as a joint move instead of a straight line, 56.3 s, 54.7 s and 55.2 s, also without a touch, because nothing else stands on the pad.
- **Hints** (staged; each opens after a failed run). (1) "Run 'Feed 1' and watch the first item: down on a line, up on a line, a swing, and the fingers open over the bin of its colour?" (2) "`arm.look()` returns None until an item is on the pad. Keep asking, with `sleep(0.05)` between, until it doesn't." (3) "`task.bins[colour]` is that bin's (x, lip height): pass both to `place`." (4) "`place` must let the swing finish before the fingers open: `arm.move_joints` waits, `arm.set_joints` doesn't."
- **Likely wrong programs and what the learner sees.**
  - `arm.set_joints` in `place`: every item drops back onto the pad (step 6): "Your items fell back onto the pad. `set_joints` starts a move and returns at once; `move_joints` waits until the arm arrives."
  - Elbow −1 everywhere: step 5's run: "On the left, elbow up is 1."
  - `seen = arm.look()` once, with no waiting: the first item is sorted, then the pad is empty and Python stops with "cannot unpack non-iterable NoneType object": "`arm.look()` returned None because the pad was empty. Wait for the next item: keep looking, with `sleep(0.05)` between."
  - `task.bins[name]`: a KeyError for 'yellow box': "`task.bins` has one bin per colour. Use `colour`, not the item's full name."

### Questions

1. (This lesson) "Over the pad the program uses elbow −1, over the bins elbow 1. Why?"
   - "Each is elbow up on its side; elbow down over the bins would need the shoulder past its 200° limit" (correct)
   - "The bins are lower" — feedback: "The lips' tops and the pad are both near table height. The side of the shoulder decides."
   - "To swing faster" — feedback: "The elbow choice decides whether the arm can reach at all, not how fast."
2. (Brings back `holding-on`) "What is the half-angle of the friction cone for μ = 0.5?"
   - "26.6°" (correct)
   - "30°" — feedback: "That is the tilt under a fingertip 1 cm below the middle of a bottle 4 cm across."
   - "45°" — feedback: "That is μ = 1.0: tan⁻¹ 1 = 45°."
3. (Brings back `getting-unstuck`) "In 6.3 the robot could move all the time and get nowhere. What noticed?"
   - "A timeout on progress" (correct)
   - "The bumper" — feedback: "The bumper started each back-off. A loop of backing off and turning that leads nowhere needs a timer on progress."
   - "The range sensor" — feedback: "Its readings looked fine all along. That was the trouble."
   Explain: "After a missed grasp your program does something different too: it looks again instead of carrying empty fingers to a bin."

### Recap

- One item: wait, look, pick, check, carry, let go. Down and up on straight lines, a joint move to the bin, elbow up on each side.
- Check the fingers before carrying: a miss costs little when the program notices it.
- A rule for every object works until the next new object.

### Media

- None beyond the interactives.
- Video idea (later): ten items sorted at four times speed, the arm's arches over the bins left as fading lines.
