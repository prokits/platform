import type { MDXComponents } from "mdx/types";
import { Callout, Columns, Explain, Figure, Lesson, NumericAnswer, Option, Order, Quiz, Recap, Reveal, Sort, Step, Term, Try, Video, Wide } from "@/components/lesson";
import { ConnectButton, DevicePanel, LiveEncoders, LiveLine, LiveRange, UnsupportedNotice } from "@/components/hardware";
import { ArcPad, ArmExplorer, BeliefBars, DrawPrediction, DriveRoom, FilterScope, FrameExplorer, GainMap, GainSweep, GridSearch, GripLab, LineSensorZoom, MotorBench, NumbersOnlyDriver, OdometryView, ParticleView, PredictPanel, RangeProbe, ScanView, StateMachineView, TeachRecorder, TraceCompare, WiringBoard } from "@/components/robot";
import { CodeBlock } from "@/components/lesson/code-block";
import { InlineCode } from "@/components/lesson/inline-code";
import { LessonLab } from "@/components/codelab/lesson-lab";
import { RewardLab } from "@/components/codelab/reward-lab";
import { BatchRunner } from "@/components/codelab/batch-runner";
import { OrderAndRun } from "@/components/codelab/order-and-run";
import { FlightRecorder } from "@/components/codelab/flight-recorder";
import { ClipQuiz } from "@/components/codelab/clip-quiz";
import { ExplainMoment } from "@/components/codelab/explain-moment";
import { Article } from "@/components/lesson/article";
import { See } from "@/components/lesson/see";
import { Sources } from "@/components/lesson/sources";
import { CourseTimeline } from "@/components/linux/history/course-timeline";
import { KeyPath } from "@/components/linux/key-path";
import { InodeView } from "@/components/linux/inode-view";
import { FdTable } from "@/components/linux/fd-table";
import { RegexLab } from "@/components/linux/regex-lab";
import { PipelineView } from "@/components/linux/pipeline-view";
import { PermissionBits } from "@/components/linux/permission-bits";
import { ProcessTree } from "@/components/linux/process-tree";
import { UnitGraph } from "@/components/linux/unit-graph";
import { CgroupTree } from "@/components/linux/cgroup-tree";
import { DiskMap } from "@/components/linux/disk-map";
import { DeskBrowser } from "@/components/linux/desk-browser";
import { NetfilterPath } from "@/components/linux/netfilter-path";
import { RouteTable } from "@/components/linux/route-table";
import { TlsChain } from "@/components/linux/tls-chain";
import { WireView } from "@/components/linux/wire-view";
import { TraceView } from "@/components/linux/trace-view";
import { MemoryMap } from "@/components/linux/memory-map";
import { BootTimeline } from "@/components/linux/boot-timeline";
import { NamespaceView } from "@/components/linux/namespace-view";
import { UseChecklist } from "@/components/linux/use-checklist";
import { FlameGraph } from "@/components/linux/flame-graph";
import { ExpansionView } from "@/components/linux/expansion-view";
import { AnnotatedOutput } from "@/components/linux/annotated-output";
import { CommandParts } from "@/components/linux/command-parts";
import { Hint, Hints } from "@/components/linux/machine/hints";
import { MachineAnswer } from "@/components/linux/machine/machine-answer";
import { TaskCheck } from "@/components/linux/machine/task-check";
import { Terminal } from "@/components/linux/machine/terminal";

/** Everything a lesson file can use without importing it. */
const components: MDXComponents = {
  Lesson,
  Step,
  Quiz,
  Option,
  Explain,
  NumericAnswer,
  Order,
  Sort,
  PredictPanel,
  // A rover in a named room: driven by hand, by a ready-made behaviour, or by numbers alone.
  DriveRoom,
  NumbersOnlyDriver,
  // Two light sensors wired straight to two motors (Braitenberg vehicles).
  WiringBoard,
  // Two wheel speeds and the arc they give.
  ArcPad,
  // Draw the path you expect, then watch the real one drawn over it.
  DrawPrediction,
  // One point with two addresses (the room's and the rover's), and one drive split into across and up.
  FrameExplorer,
  RangeProbe,
  FilterScope,
  ScanView,
  ArmExplorer,
  LineSensorZoom,
  GainSweep,
  GainMap,
  TraceCompare,
  OdometryView,
  BeliefBars,
  ParticleView,
  StateMachineView,
  GridSearch,
  GripLab,
  // Teach a small network to steer by driving, test it, take over where it fails, improve it and report (chapter 10).
  TeachRecorder,
  // One of the rover's wheel motors on a test stand: speed, load or servo.
  MotorBench,
  // Write Python and run it on the simulated robot. Wide, and holds Continue until its checks pass.
  CodeLab: LessonLab,
  // Write reward(s) in Python, watch a search try 200 settings of a line follower, and see what the best one does (10.4).
  RewardLab,
  // Put the lines of a program in order, then run it on the robot. Holds Continue until a run works.
  OrderAndRun,
  // One program on several rovers or in several rooms at once: side by side, or drawn over each other.
  BatchRunner,
  // A finished run to scrub through: the world, the recorder's lanes and one timeline. Can ask for a moment.
  FlightRecorder,
  // "What went wrong?": a replay of a failing run, a question, then the replay again with the cause marked.
  ClipQuiz,
  // The written question a project ends with, tied to a moment in a run of a code lab on the page.
  ExplainMoment,
  Term,
  Callout,
  Try,
  Reveal,
  Recap,
  Wide,
  Columns,
  Figure,
  Video,
  // Articles: a page to read, in place of <Lesson> and its steps, the sources it rests on, and dated events on a line.
  Article,
  Sources,
  CourseTimeline,
  // The Linux course's machine. <Lesson machine> keeps its terminal beside every step; <Terminal /> opens it in an article.
  // A task checked by asking the machine, a question the machine answers, and hints opened one at a time.
  Terminal,
  TaskCheck,
  MachineAnswer,
  Hints,
  Hint,
  // One line from a terminal, taken apart and labelled.
  CommandParts,
  // Output with its columns coloured, arrows to their names, and what each one means.
  AnnotatedOutput,
  // A keypress model with live terminal settings.
  KeyPath,
  // Names and open descriptors tied to inodes in a live directory.
  InodeView,
  // Run a pipeline as learner and replay its system calls.
  PipelineView,
  // Step through a command’s redirections or inspect the descriptors of a running process.
  FdTable,
  // Try GNU grep on sample lines and count matches in the station’s daily files.
  RegexLab,
  // Edit a mode and see which three bits decide access for a user.
  PermissionBits,
  // Follow parentage and inspect a process on the learner's machine.
  ProcessTree,
  // Compare systemd dependencies with ordering and inspect the kernel's resource limits.
  UnitGraph,
  CgroupTree,
  // What a path stands on: volumes, partitions, disks.
  DiskMap,
  DeskBrowser,
  NetfilterPath,
  RouteTable,
  TlsChain,
  WireView,
  // The last level: a file of strace, the memory of a process, a start of gull, its namespaces, its resources, a profile.
  TraceView,
  MemoryMap,
  BootTimeline,
  NamespaceView,
  UseChecklist,
  FlameGraph,
  // Follow Bash expansions from the typed line to the program's arguments.
  ExpansionView,
  // Another item of the course by its number: "lesson 3.4".
  See,
  // Real hardware (optional in every lesson): quiet when no robot is connected.
  ConnectButton,
  DevicePanel,
  LiveRange,
  LiveLine,
  LiveEncoders,
  UnsupportedNotice,
  pre: CodeBlock,
  code: InlineCode,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
