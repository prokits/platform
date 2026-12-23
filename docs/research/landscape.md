# Robotics education landscape

Research for a web-based, interactive "Introduction to Robotics" course.
All web checks were made on 2026-12-23.

This is the evidence file. The opinionated brief built on it is [course-recommendation.md](course-recommendation.md). Pictures and video leads are in [image-and-media-leads.md](image-and-media-leads.md).

## How to read this file

- **A claim with a link was read on that page on 2026-12-23.** For research papers I read the abstract, not the full paper, unless I say otherwise.
- **"Judgement"** marks my own opinion. All strengths and weaknesses in the course profiles are judgements, unless a quote or link follows.
- **"Not verified"** marks something I could not confirm live. Section 6 collects these in one place.
- General web search was not available during this work. I found sources through Hacker News, GitHub, Stack Exchange, YouTube search, OpenAlex, npm, curated lists and direct page reads. A brand-new product could have been missed.
- Reddit could not be read at all, so there is no Reddit evidence here.

## The ten findings that matter most

1. **There is a real gap.** No course I found combines Brilliant-style steps, simulated robots programmed in the browser, and browser-to-hardware connection for adults. Brilliant itself lists only math and coding ([about page](https://brilliant.org/about/)).
2. **The nearest models each miss one part.** Michigan's ROB 102 has the right syllabus but needs a campus. XRP has the right hardware and browser editor but is aimed at classrooms. Coasted Code has browser sims but is for ages 6–17.
3. **Beginner courses start with a mobile robot and early feedback. Expert-designed theory courses start with rigid-body motion and arms.** Learner complaints cluster around the second kind.
4. **The most common complaint is theory without examples.** Reviewers of the highly rated Modern Robotics course call it "very heavy on theory with little to no example problems" ([reviews](https://www.coursera.org/learn/modernrobotics-course1/reviews)).
5. **Setup is a drop-off point.** One robotics lab instructor says students lose "about a week each semester to workspace and sourcing problems before they write any robot code" ([ROS forum](https://discourse.openrobotics.org/t/what-is-the-hardest-part-of-learning-ros-2-as-a-beginner/57917)). A browser course removes this problem.
6. **Tuning is a skill of its own, and courses rarely teach it.** The PID tuning question is among the most viewed on Robotics Stack Exchange, at about 358,000 views ([link](https://robotics.stackexchange.com/q/167)).
7. **Prediction is what makes a demo teach.** Students who only watched a demonstration understood no more than students who never saw it. Students who predicted first understood significantly more ([Crouch et al. 2004](https://doi.org/10.1119/1.1707018)).
8. **Robot learning has moved into intro courses.** Princeton's Fall 2026 intro course ends with imitation learning and vision-language-action models ([course page](https://irom-lab.princeton.edu/intro-to-robotics/)). A 2026 beginner course needs one honest chapter on it.
9. **The browser stack is ready.** MuJoCo has an official WebAssembly package, Pyodide is mature, and Web Serial reached Firefox 151 on desktop and Chrome 148 on Android this year. Safari and iPad still have no route to USB hardware.
10. **The best hardware match is the XRP kit, at about $120.** It has encoders, a rangefinder, line sensors and a servo arm. Its open-source web editor already uses both Web Serial and Web Bluetooth ([USB code](https://github.com/Open-STEM/XRPWeb/blob/main/src/connections/usbconnection.ts), [Bluetooth code](https://github.com/Open-STEM/XRPWeb/blob/main/src/connections/bluetoothconnection.ts)).

---

# 1. Existing courses and products

## 1.1 Comparison table

"Fit" is my judgement of how useful each one is as a model for this product.

| # | Course | Level and prerequisites | Format | Starts with | Hands-on part | Fit |
|---|---|---|---|---|---|---|
| 1 | [Michigan ROB 102 / Hello Robot](https://hellorob.org/) | First-year, none | Campus course, public pages | Coding, then feedback control | Omni-wheel robot | Very high |
| 2 | [XRP Introduction to Robotics](https://introduction-to-robotics.readthedocs.io/en/latest/) | Beginner, none | Text lessons plus web editor | Build, then drive | $120 kit | Very high |
| 3 | [CU Boulder Robotics with Webots](https://www.coursera.org/specializations/introduction-robotics-webots) | Beginner, Python | Video, 3 courses | Reactive behaviour and odometry | Simulator only | High |
| 4 | [Georgia Tech, Intro to Robotics and Perception](https://www.roboticsbook.org/intro.html) | Undergraduate, Python | Executable notebooks | A trash-sorting robot | Notebook sims | High |
| 5 | [Stanford CS123](https://cs123-stanford.readthedocs.io/en/latest/) | CS106A, CS107, MATH51 | Campus, public labs | ROS and PD control | Quadruped | High |
| 6 | [Princeton Intro to Robotics](https://irom-lab.princeton.edu/intro-to-robotics/) | Juniors and seniors, calculus, linear algebra, probability | Public video, notes, labs | Motion planning | Crazyflie drone | High |
| 7 | [Cornell Fast Robots](https://fastrobotscornell.github.io/FastRobots-2026/) | Upper undergraduate | Campus, public labs | Transforms, sensors, Bluetooth | Fast RC car | Medium |
| 8 | [CMU 16-281 General Robotics](https://www.cs.cmu.edu/~16281-s27/) | Sophomore and up | Campus | Vision, planning, kinematics | Team-built LEGO robots | Medium |
| 9 | [Brown CS1951R](https://cs.brown.edu/courses/cs1951r/) | Undergraduate | Video, discussion, oral checks | PID for flight | Duckiedrone | Medium |
| 10 | [Modern Robotics](https://www.coursera.org/specializations/modernrobotics) | Intermediate, linear algebra, calculus | Video, book, 6 courses | Configuration space, screw theory | CoppeliaSim | Low as model, high as reference |
| 11 | [MIT Robotic Manipulation](https://manipulation.csail.mit.edu/) | Advanced | Interactive notes | Pick and place | Drake sim | Low as model |
| 12 | [MIT Underactuated Robotics](https://underactuated.mit.edu/) | Graduate | Interactive notes | Nonlinear dynamics | Drake sim | Low |
| 13 | [MIT 2.12 on OCW (2005)](https://ocw.mit.edu/courses/2-12-introduction-to-robotics-fall-2005/) | 2.003, 2.004 | Lecture notes | Actuators, mechanisms | Two lab projects | Low |
| 14 | [Stanford CS223A](https://see.stanford.edu/Course/CS223A) | Matrix algebra | Lecture video | Spatial description, kinematics | None online | Low |
| 15 | [Georgia Tech AI for Robotics (OMSCS)](https://www.omscentral.com/courses/artificial-intelligence-techniques-for-robotics/reviews) | Programming, some probability | Video, autograded Python | Localization | Python sims | High for projects |
| 16 | [Duckietown MOOC](https://duckietown.com/self-driving-cars-with-duckietown-mooc/) | Linux, Python, Git, linear algebra | Video on edX | Robot operations, vision | Real or virtual Duckiebot | Medium |
| 17 | [Hugging Face Robotics Course](https://huggingface.co/learn/robotics-course/unit0/1) | Basic Python | Text and code | Classical robotics | LeRobot | Medium, unfinished |
| 18 | [NVIDIA Physical AI Learning](https://docs.nvidia.com/learning/physical-ai/) | Python, a GPU | Self-paced modules | Isaac Sim | SO-101, cloud GPU | Low for beginners |
| 19 | [The Construct](https://www.theconstruct.ai/) | Beginner to professional | Cloud ROS workspaces | Linux and ROS | Sim and remote robots | Medium |
| 20 | [Leet Robotics](https://www.leetrobotics.com/courses) | Beginner in ROS 2 | Cloud VS Code and Gazebo | ROS 2 | Sim | Medium |
| 21 | [Udacity Robotics Software Engineer](https://www.udacity.com/course/robotics-software-engineer--nd209) | C++, linear algebra, calculus | Video and projects | Gazebo worlds | Sim | Low |
| 22 | [Henki Robotics & ROS 2 Essentials](https://github.com/henki-robotics/robotics_essentials_ros2) | Basic programming | GitHub exercises | Docker and ROS 2 | Gazebo, Andino | Medium |
| 23 | [RoboGrok](https://www.robogrok.com/) | College junior | Video plus kit | Kinematic diagrams | 3-joint pick and place | Medium |
| 24 | [QUT Robot Academy](https://robotacademy.net.au/) | University level | Short videos | Pick a topic | None | High for explanations |
| 25 | [Articulated Robotics](https://articulatedrobotics.xyz/tutorials/) | Hobbyist | Blog and video | Setup, transforms | Self-built ROS robot | Medium |
| 26 | [RoboRacer / F1TENTH course kit](https://f1tenth-coursekit.readthedocs.io/en/latest/) | Upper undergraduate | Slides and labs | ROS, reactive driving | 1/10 race car | Medium |
| 27 | [JdeRobot Robotics Academy](https://jderobot.github.io/RoboticsAcademy/exercises/) | Undergraduate | 30 or so browser-UI exercises | Pick an exercise | Docker and Gazebo | High for exercises |
| 28 | [WPILib controls tutorials](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/introduction/index.html) | FRC teams | Docs with in-page sims | Feedforward and feedback | Live tuning sims | Very high for PID |
| 29 | [Coasted Code Lab](https://www.coastedcode.com/lab) | Ages 6–17 | Browser sims | Rover | Sim only | Medium |
| 30 | [CMU Robotics Academy](https://www.cmu.edu/roboticsacademy/) | School, teachers | Curricula | Movement | VEX, LEGO, virtual robots | Low for adults |
| 31 | [iRobot Python Playground](https://python.irobot.com/) | Beginner Python | Browser editor | Event code | Root and Create 3 robots | High for architecture |
| 32 | [Python for Robotics](https://github.com/marfo-jo/Python-for-robotics) | Beginner | Browser, Pyodide | Python | 2D sim | High for architecture |
| 33 | [ROS 2 From Zero](https://mahmudlawal.is-a.dev/ros2-from-zero/) | Beginner | Browser, fake terminal | ROS 2 | Simulated turtlesim | Medium |

## 1.2 Closest models, in detail

### Michigan ROB 102 / Hello Robot
- **Audience:** first-year students. No prerequisites. Also taught at Howard, Morehouse and Berea ([site](https://hellorob.org/)).
- **Sequence** ([Fall 2025 schedule](https://robotics102.org/um-f25/schedule.html)): first programs → drive a square → feedback control and "Follow Me 1D" with bang-bang → laser rangefinding → omnidrive geometry and "drive star" → vectors for wall following → state machines → odometry → coordinate transforms → mapping and localization → bug navigation → BFS and A* → machine learning.
- **Projects:** pocket calculator, wall following, bug navigation, path planning, machine learning ([project list](https://hellorob.org/)).
- **Strengths:** each algorithm has a robot behaviour with a memorable name. Learners use a navigation web app while they write the search code behind it. Pre-class exercises run on an online practice platform.
- **Weaknesses:** much of the term goes to C++ syntax. It depends on staff, labs and a robot. No arm.
- **Take from it:** the order, and the "Follow Me 1D" idea. Control in one dimension comes before control in two.

### XRP Introduction to Robotics
- **Audience:** beginners with a kit. Made by WPI, DEKA, FIRST and SparkFun ([project site](https://www.experiential.bot/)).
- **Sequence** ([course](https://introduction-to-robotics.readthedocs.io/en/latest/)): what a robot is → build → first program → effort against speed, wheel turns, steering → distance sensing → on/off control → proportional control → wall following → line following, first with one sensor then with two → sumo → arm → delivery challenge.
- **Strengths:** it reaches proportional control early, through a need the learner has already felt. It ends in one integrated challenge. The editor runs in a browser ([XRPCode](https://xrpcode.wpi.edu/), [source](https://github.com/Open-STEM/XRPWeb)).
- **Weaknesses:** static text with little checking of understanding. No localization, mapping, planning or learning.
- **Take from it:** the control progression and the delivery capstone.

### CU Boulder Introduction to Robotics with Webots
- **Audience:** beginners who know some Python. 7,160 enrolled, 4.5 stars from 91 reviews, three courses of about 30, 29 and 46 hours ([page](https://www.coursera.org/specializations/introduction-robotics-webots)).
- **Sequence:** reactive behaviour and odometry → mapping and trajectories → mobile manipulation.
- **Strengths:** a complete arc from line following to a mobile arm in simulation. The companion textbook is open ([repository](https://github.com/Introduction-to-Autonomous-Robots/Introduction-to-Autonomous-Robots)).
- **Weaknesses:** a desktop install, peer grading, and over 100 hours in total.
- **Take from it:** this is the strongest evidence that one arc can hold both wheels and an arm for beginners.

### Georgia Tech, Introduction to Robotics and Perception
- **Audience:** undergraduates. The book is a set of executable notebooks ([intro](https://www.roboticsbook.org/intro.html)).
- **Sequence:** one robot per chapter. Trash sorter (sensing, decisions) → vacuum (probability over time, reinforcement learning) → warehouse robots in 2D (localization) → differential drive (cameras, planning) → autonomous vehicles (SLAM) → drones.
- **Strengths:** every chapter repeats the same spine of state, actions, sensing, perception, planning and learning, on a harder robot. This is excellent spiral design.
- **Weaknesses:** probability arrives in chapter one, and the text is dense for self-learners.
- **Take from it:** repeat the same loop on a harder problem. Let the learner notice the pattern.

### Stanford CS123
- **Sequence** ([schedule](https://cs123-stanford.readthedocs.io/en/latest/)): ROS and PD control → forward kinematics → inverse kinematics and walking → reinforcement learning for locomotion → on-board vision → foundation models and human interaction → open final project.
- **Strengths:** modern topics arrive by week four because each lab gives working scaffolding. Enrolment is 24 students in groups of three.
- **AI policy:** coding agents are welcome in most of the course and discouraged in specific labs. Students must be able to explain what they submit.
- **Weaknesses for our use:** three course prerequisites and a quadruped per team.
- **Take from it:** the explain-what-you-submit rule. The open designs are at [Hands-On Robotics](https://handsonrobotics.org/).

### Princeton Introduction to Robotics
- **Sequence** ([page](https://irom-lab.princeton.edu/intro-to-robotics/)): planning → dynamics and control → state estimation → SLAM → imitation learning, flow matching, vision-language-action models and RL → law, ethics and economics.
- **Strengths:** the most current full undergraduate syllabus I found. Videos, slides and [notebooks](https://github.com/Princeton-Introduction-to-Robotics/F2026) are public. The first Fall 2026 lecture had about 105,000 views in December ([video](https://www.youtube.com/watch?v=cMhFAq53v1c)), so public demand is clear.
- **Weaknesses:** needs calculus, linear algebra, probability and differential equations.
- **Take from it:** the end point. Also the decision to include ethics and economics.

### WPILib controls tutorials
- **What it is:** documentation for FIRST teams with live simulations inside the page. Learners tune a flywheel, a turret and a vertical arm ([introduction](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/introduction/index.html), [turret](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/introduction/tuning-turret.html), [arm](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/introduction/tuning-vertical-arm.html)).
- **Strengths:** each page asks for feedforward alone, then feedback alone, then both. The solution sits behind a closed panel.
- **Weaknesses:** no scoring and no code. It assumes the reader has a team robot.
- **Take from it:** the best public example of teaching tuning by tuning. Three different machines need three different answers, which is the real lesson.

## 1.3 Other university and MOOC courses

- **Modern Robotics (Northwestern).** Six courses, 52,734 enrolled, 4.7 stars ([page](https://www.coursera.org/specializations/modernrobotics)). It calls itself serious preparation, "not a sampler". The [book and software](https://hades.mech.northwestern.edu/index.php/Modern_Robotics) are free. *Judgement:* the best theory reference, and the wrong first course. It covers no perception.
- **MIT Robotic Manipulation.** Interactive notes, updated through Fall 2026. The opening chapters go from choosing a robot to a basic pick and place, then pose estimation and bin picking ([notes](https://manipulation.csail.mit.edu/)). *Judgement:* the "simplest complete system first" idea is worth copying at beginner level.
- **MIT 2.12 (2005).** Actuators, mechanisms, planar kinematics, differential motion, statics, dynamics, force control ([OCW](https://ocw.mit.edu/courses/2-12-introduction-to-robotics-fall-2005/)). *Judgement:* a clear example of the older mechanical tradition.
- **Stanford CS223A.** Kinematics for five lectures, Jacobians for three, then vision, trajectories, dynamics and control ([lectures](https://see.stanford.edu/Course/CS223A)). *Judgement:* control arrives in lecture 13, far too late for a beginner.
- **Cornell Fast Robots.** Labs move from board and Bluetooth, through IMU, distance sensors and motor drivers, to PID, Kalman filtering, stunts, mapping, localization and planning ([Spring 2026](https://fastrobotscornell.github.io/FastRobots-2026/)). *Judgement:* the stunt lab is a great motivator. Public student build pages are a good portfolio model.
- **CMU 16-281 General Robotics** (formerly 16-311). Vision, planning, mobile mechanisms, kinematics and sensors, with team-built robots. Labs are 45% of the grade ([Spring 2027](https://www.cs.cmu.edu/~16281-s27/)).
- **Brown CS1951R.** PID, camera localization, mapping and planning on a small drone. It uses online video plus in-person discussion and oral checkoffs ([Fall 2026](https://cs.brown.edu/courses/cs1951r/)). *Judgement:* oral checks are a response to AI-written code.
- **OMSCS AI for Robotics.** Localization, Kalman filter, particle filter, search, PID and SLAM in Python. Reviews give 3.98/5 with 12.87 hours a week ([reviews](https://www.omscentral.com/courses/artificial-intelligence-techniques-for-robotics/reviews)). *Judgement:* small Python sims with unlimited submissions work. Reviewers praise exactly that.
- **Duckietown MOOC.** Vision, robot operations, modelling, PID, localization, planning and RL. Virtual robots since 2025 ([page](https://duckietown.com/self-driving-cars-with-duckietown-mooc/)). It wants native Ubuntu, Git and Python. *Judgement:* a charming world and heavy setup.
- **Michigan ROB 101.** Linear algebra taught through code and robots, before calculus ([repository](https://github.com/michiganrobotics/rob101)). *Judgement:* the best precedent for teaching maths because a robot needs it.
- **RoboRacer / F1TENTH.** Reactive driving, localization, planning and racing on a small car ([course kit](https://f1tenth-coursekit.readthedocs.io/en/latest/)). *Judgement:* racing gives a number to beat, which drives practice.
- **ColumbiaX Robotics.** Archived, advanced, ROS-based ([edX](https://www.edx.org/learn/robotics/columbia-university-robotics)).

## 1.4 Industry, ROS and robot-learning courses

- **The Construct.** Browser-streamed ROS workspaces, 60+ courses and remote access to real robots ([site](https://www.theconstruct.ai/)). Its masterclass starts in January 2027 and runs 240 hours ([page](https://www.theconstruct.ai/robotics-developer/)). *Judgement:* strong for ROS jobs, weak as a gentle introduction.
- **Leet Robotics.** Launched July 2026. A cloud workspace with VS Code, Gazebo, Foxglove and MuJoCo, free for one hour a day ([pricing](https://www.leetrobotics.com/pricing)). One ROS 2 course with 45 lessons in under seven hours ([courses](https://www.leetrobotics.com/courses)). *Judgement:* the short lessons are right. Server cost per learner is the weak point, and running the sim in the learner's browser avoids it.
- **Udacity Robotics Software Engineer.** 81 hours, advanced, C++ and ROS ([page](https://www.udacity.com/course/robotics-software-engineer--nd209)). *Judgement:* a good project ladder, from ball chaser to home service robot.
- **Henki Robotics & ROS 2 Essentials.** Free and well made, with Docker setup first ([repository](https://github.com/henki-robotics/robotics_essentials_ros2)). *Judgement:* the best place to send graduates who want ROS.
- **Hugging Face Robotics Course.** The introduction and classical units are out. The RL, imitation learning and foundation model units were still "Coming Soon" ([course](https://huggingface.co/learn/robotics-course/unit0/1)). It builds on the open tutorial [Robot Learning](https://arxiv.org/abs/2510.12403).
- **NVIDIA Physical AI Learning.** Isaac Sim, Isaac Lab, SO-101 sim-to-real and GR00T ([docs](https://docs.nvidia.com/learning/physical-ai/)). *Judgement:* teaches a toolchain more than ideas.
- **SO-101 video courses.** One 2.5-hour beginner build-and-train video has about 125,000 views ([video](https://www.youtube.com/watch?v=p6YIkDhPNyo)). *Judgement:* low-cost arms with learned policies are what many newcomers now want first.

## 1.5 Products that are really interactive in the browser

| Product | What runs in the browser | Lesson for us |
|---|---|---|
| [WPILib tuning pages](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/introduction/index.html) | Mechanism sims with live plots | Tuning can be taught in a page |
| [iRobot Python Playground](https://python.irobot.com/) | Python by Pyodide, Monaco editor, Bluetooth to a robot | Proof of the full architecture |
| [XRPCode](https://xrpcode.wpi.edu/) | Blocks and Python editor, USB and Bluetooth | Proof with a current low-cost kit |
| [Pybricks](https://pybricks.com/learn/getting-started/what-do-you-need/) | MicroPython editor for LEGO hubs by Bluetooth | Clear browser-support messaging |
| [Python for Robotics](https://github.com/marfo-jo/Python-for-robotics) | Pyodide, hidden tests, predict-the-output, 80% mastery quiz | Closest twin in design, with almost no users |
| [ROS 2 From Zero](https://mahmudlawal.is-a.dev/ros2-from-zero/) | A simulated ROS 2 terminal, labs, "do it for real" boxes | Fake the tool, teach the idea |
| [Coasted Code Lab](https://www.coastedcode.com/lab) | Rover, arm, robot dog and drone sims | Offline-capable sims for children |
| [GearsBot](https://gears.aposteriori.com.sg/) | Blocks and Python with a 3D robot | School competition sim |
| [Open Roberta Lab](https://lab.open-roberta.org/) | Blocks and sim for many real robots | One editor, many kits |
| [Petoi Bittle X simulator](https://bittlex-sim.petoi.com/) | Robot dog sim | Vendor sim beside hardware |
| [JdeRobot Unibotics](https://unibotics.org/) | Browser UI, server-side Gazebo | Strong exercise ideas |

GearsBot, Unibotics, XRPCode and the Petoi sim need JavaScript, so I read their documentation or source, not the running app.

## 1.6 Gone, moved or unsafe to link

- Penn's Robotics Specialization now returns 404 on Coursera (`coursera.org/specializations/robotics`).
- Georgia Tech's Control of Mobile Robots redirects to a generic category (`coursera.org/learn/mobile-robot`). Treat older course lists with care.
- `robotics-explained.com`, formerly a visual explainer, **now serves gambling spam. Do not link to it.**
- The hardware brand behind iRobot's Root robot has moved to [SAM Labs](https://root.samlabs.com). The playground still loads.

**Lesson:** external links decay quickly in this field. The course must stand on its own and use links only as extras.

---

# 2. Syllabus synthesis

## 2.1 What nearly everyone teaches

| Topic | Usual place | Beginner depth |
|---|---|---|
| What a robot is, sense–think–act | First lesson | Idea only |
| Motors, gears, PWM | Early in build-first courses, absent in theory courses | Torque against speed, command against result |
| Sensors and noise | Early | Range, noise, blind spots, sample rate |
| Feedback control | Early in beginner courses, late in theory courses | On/off → P → PD → PID, with tuning |
| Differential drive | First third | Arcs, turning, odometry |
| State machines | After first behaviours | 3–5 states |
| Localization | Middle | Discrete Bayes filter or particle filter |
| Mapping | Middle to late | Occupancy grid. SLAM as an idea |
| Path planning | Middle to late | BFS → Dijkstra → A*. RRT as a look |
| Arm kinematics | First in theory courses, last in mobile courses | Two joints in a plane |
| Robot learning | Final third, since about 2024 | Behaviour cloning, reward, limits |

This pattern comes from the syllabi linked in section 1.

## 2.2 Where they disagree

### Mobile robot first, or arm first?
- **Mobile first:** ROB 102, XRP, Webots, Fast Robots, Duckietown and the Georgia Tech book.
- **Arm first:** Modern Robotics, CS223A, MIT 2.12, RoboGrok and MIT Manipulation.
- **Judgement: mobile first.** A two-wheel robot has two inputs and moves in a plane, so results show immediately. An arm needs trigonometry before anything useful happens. The courses with no prerequisites almost all chose wheels.

### Maths first, or build first?
- Theory courses define frames and rotations before any behaviour. Beginner courses add each idea when a task needs it.
- One commenter recalls a course that "spent so much time on inverse kinematics and other complex math" that it "gave me the perception that robotics was pretty difficult" ([comment](https://news.ycombinator.com/item?id=44161716)).
- Michigan's ROB 101 shows a third way: real maths, learned through code and robot problems ([repository](https://github.com/michiganrobotics/rob101)).
- **Judgement: need first, then the idea, then the maths.** Do not avoid the maths. Give it a job.

### ROS early, late or never?
- **Early:** CS123 in week one, Duckietown, The Construct, Leet and Henki.
- **Never:** ROB 102, XRP, Webots and the Georgia Tech book.
- Practitioners split too. One says that when people advise "start with learning ROS", "one questions whether you are trying to help them or sabotage them" ([comment](https://news.ycombinator.com/item?id=47017701)). Another: "When you need ROS, you'll know it" ([comment](https://news.ycombinator.com/item?id=47016540)).
- On the other side, a hiring manager recommends ROS experience ([comment](https://news.ycombinator.com/item?id=42759068)). Someone who runs a robotics tools company estimates that about half the industry uses ROS ([comment](https://news.ycombinator.com/item?id=42762895)).
- An instructor on the ROS forum describes hiding all the tooling: students "never create a new file" and only fill in marked gaps. They add, "I was long opposing this approach, but in the end I agree" ([thread](https://discourse.openrobotics.org/t/what-is-the-hardest-part-of-learning-ros-2-as-a-beginner/57917)).
- **Judgement: no ROS in the first course.** Teach the idea behind it (separate parts passing messages) and name ROS 2 in the final lesson as the next step.

### Classical methods, or robot learning?
- Princeton and CS123 now teach both, in that order. ROB 102 ends with basic machine learning.
- New hobbyists often start from a learning arm kit. One 2026 write-up of that route notes serial drop-outs from an undersized power supply and poor calibration ([blog](https://thisismypersonalblog.com/posts/2026-09-25-getting-out-of-the-way/)). A commenter adds that when "you're just prompting an agent to do things it's hard to feel that you're really 'learning robotics'" ([comment](https://news.ycombinator.com/item?id=49910790)).
- **Judgement: classical first, with one real learning chapter near the end.** Noise, feedback, frames and drift explain why learned policies fail.

## 2.3 What a 2026 beginner course should say about robot learning

Six ideas are enough. Each can be shown, not only told.

1. **A policy is a function from observations to actions.** The learner has already written several by hand.
2. **Imitation learning copies demonstrations.** The learner drives, and a small network learns to drive the same way.
3. **Small errors compound.** A copied policy drifts into states it never saw. This is a known problem in imitation learning ([DAgger paper](https://arxiv.org/abs/1011.0686), [ACT paper](https://arxiv.org/abs/2304.13705)).
4. **Data variety beats data volume.** If the cup was always on the left, the robot learns "reach left".
5. **Vision-language-action models are the same idea at scale.** They start from internet-trained vision and language models, then train on robot demonstrations. OpenVLA used 970,000 of them ([paper](https://arxiv.org/abs/2406.09246)). Newcomers find such models exciting until they have to record hundreds of demonstrations ([thread](https://news.ycombinator.com/item?id=49879346)).
6. **Demo videos mislead.** A polished clip says little about reliability. "[14 Reasons Robotics is Hard](https://secondthoughts.ai/p/14-reasons-robotics-is-hard)" is a readable source.

**Leave out:** transformer internals, policy gradient maths, diffusion and flow matching, GPU setup, and benchmark tables. Princeton covers these for seniors.

---

# 3. Where beginners struggle

**Evidence quality:** these are self-selected posts and reviews, so they show what goes wrong but not how often. I found no strong published research on misconceptions specific to robotics.

## 3.1 Drop-off points

| Point | Evidence | Design response |
|---|---|---|
| **Choosing where to start** | A 2026 forum beginner was "stuck on where to start" ([thread](https://discourse.openrobotics.org/t/54513/1)). Another described a relative overwhelmed by "tutorial hell" ([comment](https://news.ycombinator.com/item?id=42760917)). | One path. No menu before the first win. |
| **Setup** | About a week lost per semester ([thread](https://discourse.openrobotics.org/t/what-is-the-hardest-part-of-learning-ros-2-as-a-beginner/57917)). "Cannot install" and calibration issues are among the longest LeRobot threads ([#923](https://github.com/huggingface/lerobot/issues/923), [#1296](https://github.com/huggingface/lerobot/issues/1296)). | Robot moves within a minute of page load. |
| **First heavy maths** | "Chapter 3… went deep too fast before showing more examples" ([reviews](https://www.coursera.org/learn/modernrobotics-course1/reviews)). A learner found a course "ok at the start, but got hard for me early on" ([comment](https://news.ycombinator.com/item?id=41630312)). | Example first, symbol second. |
| **Stuck with no help** | One reviewer left because there was "no tutor, no professor, no student to help, give a hint" ([reviews](https://www.coursera.org/learn/modernrobotics-course1/reviews)). | Tiered hints on every task. |
| **Tuning** | "Implementing the algorithm correctly is not sufficient… tuning… often entails more time and effort than the implementation" ([OMSCentral](https://www.omscentral.com/courses/artificial-intelligence-techniques-for-robotics/reviews)). | Teach tuning as a method, with sweeps and overlays. |
| **The jump to a project** | "How to Draw an Owl": the next step after basics is "just create a self navigating robot from scratch" ([comment](https://news.ycombinator.com/item?id=44163970)). | Chapter projects that reuse earlier code. |
| **Hardware failure** | Wrong voltage releases "the magical smoke", then "another 30$ for a board" ([comment](https://news.ycombinator.com/item?id=44161898)). | Hardware optional, pre-wired, with a connection check. |
| **Losing the point** | Without context it is "hard to care" ([comment](https://news.ycombinator.com/item?id=44159441)). Boards end up "collecting dust" ([comment](https://news.ycombinator.com/item?id=44161134)). | Every lesson starts with a robot that fails. |

**Course length matters.** A study of 221 MOOCs found a median completion rate of 12.6%. Longer courses had lower completion, and courses with only automatic grading had higher completion. The first two weeks were critical for engagement ([Jordan 2015](https://doi.org/10.19173/irrodl.v16i3.2112)). These are associations, not proof of cause.

## 3.2 Misconceptions, with evidence

Views and votes are from Robotics Stack Exchange on the day of reading.

| Misconception | Evidence | What is true |
|---|---|---|
| Equal motor commands give straight motion | "Robot never goes straight" ([9k views](https://robotics.stackexchange.com/q/9001)), and two more on driving straight ([22k](https://robotics.stackexchange.com/q/1232), [another](https://robotics.stackexchange.com/q/1711)) | No two motors match. You need feedback. |
| A command is a result | The hardest part is "knowing the hardware is actually going to do what you tell it to do" ([comment](https://news.ycombinator.com/item?id=44160488)) | Commands are requests. Measure what happened. |
| PID gains can be calculated once and copied | Tuning strategies ([358k views](https://robotics.stackexchange.com/q/167)) | Gains fit one machine at one speed. |
| The integral term is mysterious | "I don't understand the integral part of PID" ([16k](https://robotics.stackexchange.com/q/499)) | It adds up leftover error until the error is gone. |
| Position, velocity and torque control are the same | [34k views](https://robotics.stackexchange.com/q/10052) | They control different things and feel different. |
| An accelerometer gives position | One metre read as anything from 7.68 m to 100 m ([21k](https://robotics.stackexchange.com/q/16757)) | Double integration turns small errors into huge ones. |
| An accelerometer can give heading | [53k views](https://robotics.stackexchange.com/q/4677) | Gravity does not change when you turn on the spot. |
| A filter is an optional extra | "Why do I need a Kalman filter?" ([13k](https://robotics.stackexchange.com/q/277)) | Combining two poor sources can beat either one. |
| Rotation signs and order are arbitrary | Sign confusion ([24k](https://robotics.stackexchange.com/q/10702)), multiply before or after ([9k](https://robotics.stackexchange.com/q/16542)) | It depends which frame you are speaking in. |
| Joint space and workspace are the same | [10k views](https://robotics.stackexchange.com/q/2422) | A straight line in one is a curve in the other. |
| Inverse kinematics has one answer | Solving inverse kinematics ([15k](https://robotics.stackexchange.com/q/299)) | It can have none, one, two or many. |
| Two motors always double the torque | [9k views](https://robotics.stackexchange.com/q/939) | Only if they share the load. |
| A simulation is a robot | "A simulation is not a robot" ([comment](https://news.ycombinator.com/item?id=44168143)) | A sim is a model, and its errors are where you learn. |

## 3.3 Maths: what is needed and how to teach it

**What a first course really needs:** ratios, angles and circumference, sine and cosine as components, averages and spread, rate of change, 2D vectors, simple probability, and the triangle rules. No calculus notation, no eigenvalues.

**What good sources do:**
- **Start from a failing robot.** ROB 102 teaches vectors during the wall follower, when 1D control stops being enough ([schedule](https://robotics102.org/um-f25/schedule.html)).
- **Let learners try before telling them.** A meta-analysis of 53 studies found a moderate benefit when problem solving came before instruction (g = 0.36). It was stronger when done carefully, and did not hold for young children ([Sinha & Kapur 2021](https://doi.org/10.3102/00346543211019105)).
- **But give guidance.** Inquiry learning works when it is supported ([Lazonder & Harmsen 2016](https://doi.org/10.3102/0034654315627366)).
- **Show uncertainty as a shape.** [Ciechanowski's GPS article](https://ciechanow.ski/gps/) draws it as an area that grows and shrinks. Learners can read that with no statistics.
- **Keep the symbols fixed.** One learner said of slides that students "couldn't even keep track of what letter stood for what" ([comment](https://news.ycombinator.com/item?id=11011709)).
- **Use code as notation.** `x += v * cos(heading) * dt` is easier to test than an integral.

---

# 4. How the best interactive products teach

## 4.1 Mechanics worth copying

| Product | Specific mechanic | Use for robotics |
|---|---|---|
| **Brilliant** | Learners fail through a visible consequence, not a text box. The team compares this to a Mario level ([design post](https://blog.brilliant.org/hand-crafted-machine-made/)). Each lesson has a practice set with hints and visuals removed step by step. Review sets mix topics. The tutor "asks instead of tells" ([about](https://brilliant.org/about/)). | The robot crashing is the feedback. |
| **Execute Program** | Limits new lessons per day, then reviews before new material ([founder's comment](https://news.ycombinator.com/item?id=26349754)). A course is hundreds of small code examples ([comment](https://news.ycombinator.com/item?id=38295705)). | Two or three recall questions from old chapters at each lesson start. |
| **Nicky Case** | Hook, build up, then sandbox. Teach A, then B, then A+B. Withhold parts of the sandbox until they are earned ([essay](https://blog.ncase.me/explorable-explanations/)). | Unlock sensors one at a time. |
| **Bret Victor** | Scrub time, overlay many runs, sweep a parameter. His worked example is a [road-following car](https://worrydream.com/LadderOfAbstraction/). Show the program's state at every step ([essay](https://worrydream.com/LearnableProgramming/)). | This is the missing tuning tool. |
| **Ciechanowski** | Every figure can be dragged, and each adds one idea to the last ([GPS](https://ciechanow.ski/gps/), [gears](https://ciechanow.ski/gears/)). | The quality bar for figures. |
| **Mathigon** | The next section stays hidden until the learner acts ([about](https://mathigon.org/about)). | No scrolling past the question. |
| **WPILib** | Tune first, reveal the answer later ([turret](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/introduction/tuning-turret.html)). | Same for every control lesson. |
| **Exercism** | One concept per exercise, with declared prerequisites. Hints unblock without giving the solution ([authoring guide](https://exercism.org/docs/building/tracks/concept-exercises)). | A concept map with prerequisites. |
| **CS50** | Checks are small Python functions with clear messages ([check50](https://cs50.readthedocs.io/projects/check50/en/latest/)). | Check behaviour, such as "reached the goal without contact". |
| **Boot.dev** | A Socratic assistant, projects, and a warning about "vibe coding hell", where learners cannot work without AI ([essay](https://www.boot.dev/blog/education/vibe-coding-hell)). | AI helps you think, and does not write the graded answer. |
| **Duolingo** | Five minutes a day keeps a streak, with freezes for missed days ([post](https://blog.duolingo.com/how-duolingo-streak-builds-habit/)). Difficulty adapts to the learner ([Birdbrain](https://blog.duolingo.com/learning-how-to-help-you-learn-introducing-birdbrain/)). | A light weekly rhythm suits adults better. |
| **PhET** | The design of the controls guides exploration, with little text ([paper](https://arxiv.org/abs/1306.6544)). | Show only the slider that matters now. |
| **Red Blob Games** | One diagram grows from simple search to A* ([article](https://www.redblobgames.com/pathfinding/a-star/introduction.html)). | The model for the planning chapter. |
| **Distill** | A review of when interactive articles help ([article](https://distill.pub/2020/communicating-with-interactive-articles/)). | A checklist for each demo. |

## 4.2 What research supports

- **Predict, then watch.** Passive viewing of a demo gave no benefit over not seeing it. Prediction gave a clear benefit ([Crouch et al. 2004](https://doi.org/10.1119/1.1707018)).
- **Do, then read.** In one MOOC, extra practice activity was linked to more than six times the learning gain of extra reading or watching ([Koedinger et al. 2015](https://doi.org/10.1145/2724660.2724681)). The authors argue it is causal. A later study covers four courses and over 12,500 students ([2016](https://doi.org/10.1145/2883851.2883957)).
- **Order code before writing it.** Adaptive Parsons problems, where learners arrange mixed-up lines, were as effective as writing code and took less time ([Ericson et al. 2018](https://doi.org/10.1145/3230977.3231000)). Extra wrong lines made learning less efficient for young novices ([2016](https://doi.org/10.1145/2960310.2960314)).
- **Label the steps.** Subgoal labels helped learners on Parsons problems ([Morrison et al. 2016](https://doi.org/10.1145/2839509.2844617)).
- **Mix the review.** In a trial with 54 maths classes, mixed practice scored 61% on a surprise test one month later, against 38% for blocked practice ([Rohrer et al. 2020](https://doi.org/10.1037/edu0000367)).
- **Space it out.** A review of 317 experiments supports spaced practice. The best gap grows with how long you want to remember ([Cepeda et al. 2006](https://doi.org/10.1037/0033-2909.132.3.354)).
- **Simulation is normal in robotics teaching.** In a 2025 survey of instructors, almost all used simulation, and 24% did not regularly use real robots in labs ([survey](https://doi.org/10.1109/access.2025.3614055)).

## 4.3 Complaints about these products

- Brilliant lessons can feel "a little too thin" ([comment](https://news.ycombinator.com/item?id=16375592)), too linear to dig deeper ([comment](https://news.ycombinator.com/item?id=41907859)), or refer to ideas not yet taught ([comment](https://news.ycombinator.com/item?id=39050606)).
- Heavy gamification pushed away a learner with a 2,500-day Duolingo streak ([comment](https://news.ycombinator.com/item?id=38317495)).
- **Judgement:** offer optional "go deeper" panels, keep a strict concept order, and let progress mean new robot abilities instead of points.

---

# 5. Browser technology and hardware

## 5.1 Simulation

| Option | Status on 2026-12-23 | Judgement |
|---|---|---|
| **Own 2D simulator** | — | Best for most lessons: wheels, sensors, planning, 2-link arm. Fast, easy to make repeatable, works on phones. |
| **[Rapier](https://rapier.rs/docs/)** | 0.21.0, Apache-2.0, 2D and 3D, optional cross-platform determinism | Best when contact matters, such as pushing or gripping. |
| **[MuJoCo WASM](https://github.com/google-deepmind/mujoco/tree/main/wasm)** | Official npm package `@mujoco/mujoco` 4.2.0 ([npm](https://registry.npmjs.org/@mujoco/mujoco/latest)), first released March 2026, still marked work in progress. About 13 MB unpacked. The multi-threaded build needs cross-origin isolation headers. | Best for the arm and learning chapters. Load it only there. |
| **[URDF loaders](https://gkjohnson.github.io/urdf-loaders/javascript/example/bundle/)** | `urdf-loader` 0.13.1 for Three.js ([npm](https://registry.npmjs.org/urdf-loader/latest)) | For showing real robot models. |

Proof that it works in a page: [SO-101 Policy Lab](https://github.com/noah-wardlow/so101-policy-lab) runs MuJoCo and a learned policy of about 137 MB fully in the browser. [mujoco-react](https://github.com/noah-wardlow/mujoco-react) wraps MuJoCo for React. See also the [RoboPianist demo](https://kevinzakka.github.io/robopianist-demo/) and a [robot-dog sim](https://grgv.xyz/blog/simulator/) built on Three.js and Rapier.

## 5.2 Python in the browser

- **Pyodide 314.0.8** (November 2026) is full Python 3.14 with NumPy available ([changelog](https://pyodide.org/en/stable/project/changelog.html)). It has limits on threads and networking ([constraints](https://pyodide.org/en/stable/usage/wasm-constraints.html)). The core package is about 14 MB unpacked.
- **MicroPython for WebAssembly** (PyScript build 1.29.0) is about 2.4 MB unpacked ([npm](https://registry.npmjs.org/@micropython/micropython-webassembly-pyscript/latest)). *Judgement:* it loads faster, and it matches what XRP and micro:bit boards run.
- **Judgement:** run learner code in a Web Worker so an endless loop cannot freeze the page. Robot programs are full of `while True`, so this will happen on day one.
- **In-browser inference:** `onnxruntime-web` 1.31.1 ([npm](https://registry.npmjs.org/onnxruntime-web/latest)).
- **Circuit simulation, if ever needed:** [Wokwi](https://docs.wokwi.com/).

## 5.3 Connecting to real hardware

| Transport | Browser support | Used by |
|---|---|---|
| **Web Serial (USB cable)** | Chrome and Edge 89+, Opera, [Firefox 151+ on desktop](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/151), [Chrome 148+ on Android](https://developer.chrome.com/release-notes/148). Not Safari or iOS ([support table](https://caniuse.com/web-serial)). | [ESP Web Tools](https://esphome.github.io/esp-web-tools/), [XRPCode](https://github.com/Open-STEM/XRPWeb), [LeRobot.js](https://github.com/TimPietrusky/lerobot.js), [BamBot](https://bambot.org/) |
| **WebUSB** | Chromium browsers. Not Firefox or Safari ([support table](https://caniuse.com/webusb)). | [micro:bit connection library](https://github.com/microbit-foundation/microbit-connection) |
| **Web Bluetooth** | Chromium browsers, including Android. Not Firefox or Safari ([support table](https://caniuse.com/web-bluetooth)). | [Pybricks](https://pybricks.com/learn/getting-started/what-do-you-need/), iRobot Playground, XRPCode, micro:bit |
| **WebSocket (Wi-Fi)** | All browsers, with new permission prompts | [roslib and rosbridge](https://robotwebtools.github.io/), [CircuitPython web workflow](https://learn.adafruit.com/circuitpython-with-esp32-quick-start) |

Details that affect design:
- **Firefox** asks the user to install a small site-permission add-on for Web Serial ([release notes](https://www.firefox.com/en-US/firefox/151.0/releasenotes/)). The connection guide needs its own step for this.
- **Chrome now prompts before a public site reaches the local network.** This started in Chrome 142 ([post](https://developer.chrome.com/blog/local-network-access)). Since [Chrome 147](https://developer.chrome.com/release-notes/147) in April 2026 it also covers WebSockets. Explain the prompt before it appears.
- **iPad and iPhone users cannot connect by USB or Bluetooth from the browser.** Every lesson needs a full simulator path.
- **Judgement:** use USB through Web Serial as the default route and Bluetooth as the "cut the cable" upgrade. Leave Wi-Fi for later.

## 5.4 Hardware that beginners can buy

Prices in USD, read on the seller's page on 2026-12-23. Shipping and tax are extra.

| Kit | Price seen | What it gives | Browser route | Judgement |
|---|---|---|---|---|
| [micro:bit v2](https://www.adafruit.com/product/4834) | $17.95 board (out of stock), $19.95 Go bundle | Accelerometer, compass, light, sound, buttons | WebUSB and Web Bluetooth, official library | Cheapest useful tier. [Global resellers](https://microbit.org/buy/). |
| [Maqueen Lite](https://www.dfrobot.com/product-1783.html) for micro:bit | $32.00, board and batteries not included | Two motors, 2 line sensors, ultrasonic connector | Through micro:bit | Cheapest wheels, about $52 with a board. No encoders listed, so no odometry. |
| [Maqueen Plus V2](https://www.dfrobot.com/product-2026.html) | $49.90 | Rechargeable, line and ultrasonic sensors | Through micro:bit | Version 2 removed the wheel encoders, so no odometry. |
| **[XRP kit](https://www.sparkfun.com/experiential-robotics-platform-xrp-kit.html)** | **$119.95** | Encoders, ultrasonic rangefinder, line sensor, IMU, servo arm ([guide](https://xrpusersguide.readthedocs.io/en/latest/course/introduction.html)) | Web Serial and Web Bluetooth | **Best match to this course.** |
| [Pololu 3pi+ 2040](https://www.pololu.com/product/5001) | $194.95 assembled | Encoders, IMU, 5 line sensors, bump sensors, screen | USB serial | Best build quality. No arm. |
| [Waveshare WAVE ROVER](https://www.waveshare.com/wave-rover.htm) | $89.99 | Metal 4-wheel base, ESP32 | Wi-Fi, USB serial | For tinkerers. |
| [SO-ARM101 motor kit](https://www.seeedstudio.com/SO-ARM101-Low-Cost-AI-Arm-Kit-Pro-p-6427.html) | from $249.90, **3D-printed parts not included** | Arm servos and driver board | Web Serial, proven by LeRobot.js | Best for the arm and learning chapters. |
| SO-101, pre-assembled | about $415 delivered, one buyer's report ([blog](https://thisismypersonalblog.com/posts/2026-09-25-getting-out-of-the-way/)) | Ready to use | Web Serial | Avoids the hardest build steps. |
| [Reachy Mini](https://pollen-robotics.com/reachy-mini/) | $399 or $499 | Expressive head robot | — | Fun, but off this syllabus. |
| [Thymio 3](https://www.thymio.org/) | Not checked | Classroom mobile robot | — | On sale since September 2026. |

- SO-101 parts and sellers in the US, Europe, China, Korea and Japan are listed in the [official repository](https://github.com/TheRobotStudio/SO-ARM100). Setup is in the [LeRobot docs](https://huggingface.co/docs/lerobot/so101).
- **Known SO-101 trouble spots** from LeRobot issues: calibration out of range ([#1296](https://github.com/huggingface/lerobot/issues/1296)), motor communication errors ([#1010](https://github.com/huggingface/lerobot/issues/1010)), and a motor turning the wrong way ([#930](https://github.com/huggingface/lerobot/issues/930)). A guided browser setup that checks each motor would be a real advantage.

---

# 6. What I could not verify

**Whole sources missing**
- **General web search** failed throughout. Coverage of small or very new products is therefore incomplete.
- **Reddit** could not be read. The brief asked for r/robotics and similar evidence. Hacker News, Stack Exchange, Coursera reviews, OMSCentral, the ROS forum and GitHub issues stand in for it. These lean towards working engineers.
- **Class Central** reviews were blocked.

**Pages that were blocked or needed JavaScript**
- VEXcode VR, Khan Academy, Codecademy, Execute Program's own site, webots.cloud, Robonine Lab, and the running apps of XRPCode, GearsBot and Unibotics. I have not tested any simulator by hand.
- Khan Academy's mastery levels and Codecademy's lesson mechanics are left out for this reason.
- Execute Program's exact review intervals are not confirmed.

**Prices not confirmed**
- Arduino UNO and starter kits, Elegoo cars, Freenove and Yahboom ESP32 cars, Elecfreaks Cutebot, Petoi Bittle, Duckiebot and WowRobo SO-101 kits. Their shops refused automated reads.
- Stock levels change daily. Regional prices outside the US were not checked.

**Technical claims to test before building**
- WebSocket access from an HTTPS page to a robot on the local network, in current Chrome, Firefox and Safari.
- Load time and memory of MuJoCo plus Pyodide on a low-cost laptop and a phone. The sizes above are unpacked npm sizes, not download sizes.
- Web Serial on Android with an XRP or an SO-101.

**Limits of the evidence**
- Research claims come from abstracts.
- Course enrolment and ratings are as shown on the day.
- Forum quotes show that a problem exists, not how common it is.
