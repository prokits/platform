/**
 * The learner-facing `setpoint` API as data: what the editor completes and what it shows on hover.
 * The source of truth for names and meaning is docs/authoring/robot-api.md.
 */
import type { LabKind } from "@/lib/python";

export type ApiOwner = "robot" | "arm" | "motor" | "task";

export type ApiDoc = {
  /** `null` for the names you use bare: sleep, clock, plot, robot, arm, motor, task. */
  owner: ApiOwner | null;
  name: string;
  kind: "method" | "constant" | "function" | "object";
  /** What you would type, with argument names. */
  signature: string;
  /** Text inserted by completion; `${name}` marks a field to fill in. Defaults to the name. */
  snippet?: string;
  /** One or two plain sentences. */
  summary: string;
  /** A line worth copying. */
  example?: string;
  /** A short tag after the signature: units or the return type. */
  returns?: string;
};

export const API_DOCS: ApiDoc[] = [
  // --- bare names -----------------------------------------------------------
  {
    owner: null,
    name: "robot",
    kind: "object",
    signature: "robot",
    summary: "The rover: two driven wheels and a distance sensor facing forward. Type a dot to see what it can do.",
  },
  {
    owner: null,
    name: "arm",
    kind: "object",
    signature: "arm",
    summary: "The planar arm: a chain of links with a gripper at the tip. Type a dot to see what it can do.",
  },
  {
    owner: null,
    name: "motor",
    kind: "object",
    signature: "motor",
    summary: "A single DC motor with an encoder on its shaft. Type a dot to see what it can do.",
  },
  {
    owner: null,
    name: "task",
    kind: "object",
    signature: "task",
    summary: "What this lesson tells the robot before it starts: where it is, and what is on the map. You can read it, not change it.",
  },
  {
    owner: null,
    name: "sleep",
    kind: "function",
    signature: "sleep(seconds)",
    snippet: "sleep(${seconds})",
    summary: "Let time pass. Commands keep running while you sleep, and time only moves forward here, so every loop needs one.",
    example: "sleep(0.02)",
  },
  {
    owner: null,
    name: "clock",
    kind: "function",
    signature: "clock()",
    snippet: "clock()",
    returns: "seconds",
    summary: "Seconds since the program started.",
    example: "while clock() < 3:",
  },
  {
    owner: null,
    name: "plot",
    kind: "function",
    signature: "plot(name, value)",
    snippet: 'plot("${name}", ${value})',
    summary: "Add a point at the current time to the chart series called name. Open the Plot tab to see it.",
    example: 'plot("distance", robot.range())',
  },
  {
    owner: null,
    name: "print",
    kind: "function",
    signature: "print(...)",
    snippet: "print(${value})",
    summary: "Write a line to the console panel.",
    example: 'print("range:", robot.range())',
  },

  // --- rover: acting --------------------------------------------------------
  {
    owner: "robot",
    name: "wheels",
    kind: "method",
    signature: "robot.wheels(left, right)",
    snippet: "wheels(${left}, ${right})",
    summary: "Set each wheel as a fraction of full speed, from -1.0 to 1.0. The wheels keep turning until the next command.",
    example: "robot.wheels(0.5, 0.5)",
  },
  {
    owner: "robot",
    name: "drive",
    kind: "method",
    signature: "robot.drive(v, w)",
    snippet: "drive(${v}, ${w})",
    summary: "Drive forward at v metres per second while turning at w radians per second. Positive w turns left.",
    example: "robot.drive(0.2, 0.5)",
  },
  {
    owner: "robot",
    name: "stop",
    kind: "method",
    signature: "robot.stop()",
    snippet: "stop()",
    summary: "Stop both wheels. The same as robot.wheels(0, 0).",
  },
  {
    owner: "robot",
    name: "led",
    kind: "method",
    signature: "robot.led(r, g, b)",
    snippet: "led(${r}, ${g}, ${b})",
    summary: "Set the status light. Each of red, green and blue goes from 0 to 1.",
    example: "robot.led(0, 1, 0)",
  },
  {
    owner: "robot",
    name: "beep",
    kind: "method",
    signature: "robot.beep(hz=880, seconds=0.1)",
    snippet: "beep(${hz}, ${seconds})",
    summary: "Sound the buzzer at a pitch in hertz for a number of seconds.",
    example: "robot.beep(440, 0.2)",
  },

  // --- rover: sensing -------------------------------------------------------
  {
    owner: "robot",
    name: "range",
    kind: "method",
    signature: "robot.range()",
    snippet: "range()",
    returns: "metres",
    summary: "Distance to whatever is straight ahead. Returns robot.RANGE_MAX when nothing is in range.",
    example: "if robot.range() < 0.3:",
  },
  {
    owner: "robot",
    name: "line",
    kind: "method",
    signature: "robot.line()",
    snippet: "line()",
    returns: "list",
    summary: "Readings from the line sensors under the front, left to right. 1.0 is bright floor, 0.0 is dark tape.",
    example: "left, _, _, right = robot.line()",
  },
  {
    owner: "robot",
    name: "encoders",
    kind: "method",
    signature: "robot.encoders()",
    snippet: "encoders()",
    returns: "(left, right)",
    summary: "Encoder ticks of each wheel since the program started. They count down in reverse.",
    example: "left, right = robot.encoders()",
  },
  {
    owner: "robot",
    name: "bumper",
    kind: "method",
    signature: "robot.bumper()",
    snippet: "bumper()",
    returns: "True or False",
    summary: "True while the robot is pressed against something.",
  },
  {
    owner: "robot",
    name: "heading",
    kind: "method",
    signature: "robot.heading()",
    snippet: "heading()",
    returns: "radians",
    summary: "Gyro heading: how far the rover has turned since the program started, when it reads 0. Counter-clockwise is positive, and it keeps counting past a full turn.",
  },
  {
    owner: "robot",
    name: "scan",
    kind: "method",
    signature: "robot.scan()",
    snippet: "scan()",
    returns: "list of metres",
    summary: "Distances all the way round from a 360° scanner, starting straight ahead and going counter-clockwise. Only on rovers that have one.",
  },
  {
    owner: "robot",
    name: "pose",
    kind: "method",
    signature: "robot.pose()",
    snippet: "pose()",
    returns: "(x, y, theta)",
    summary: "Where the rover really is: metres and radians. Simulator only. A real robot does not know where it is, so this raises an error there.",
    example: "x, y, theta = robot.pose()",
  },

  // --- rover: constants -----------------------------------------------------
  { owner: "robot", name: "WHEEL_BASE", kind: "constant", signature: "robot.WHEEL_BASE", returns: "metres", summary: "Distance between the two wheels." },
  { owner: "robot", name: "WHEEL_RADIUS", kind: "constant", signature: "robot.WHEEL_RADIUS", returns: "metres", summary: "Radius of each wheel." },
  { owner: "robot", name: "TICKS_PER_REV", kind: "constant", signature: "robot.TICKS_PER_REV", summary: "Encoder ticks in one full turn of a wheel." },
  { owner: "robot", name: "MAX_SPEED", kind: "constant", signature: "robot.MAX_SPEED", returns: "m/s", summary: "How fast the rim of a wheel moves at full command." },
  { owner: "robot", name: "RANGE_MAX", kind: "constant", signature: "robot.RANGE_MAX", returns: "metres", summary: "The furthest the distance sensor can see." },

  // --- arm ------------------------------------------------------------------
  {
    owner: "arm",
    name: "joints",
    kind: "method",
    signature: "arm.joints()",
    snippet: "joints()",
    returns: "list of radians",
    summary: "The joint angles right now: the shoulder's from level, then the elbow's from the line of the upper arm.",
    example: "shoulder, elbow = arm.joints()",
  },
  {
    owner: "arm",
    name: "set_joints",
    kind: "method",
    signature: "arm.set_joints([q1, q2])",
    snippet: "set_joints([${q1}, ${q2}])",
    summary: "Start turning the joints to these angles and go straight on to the next line. They arrive together. Time only passes in sleep(), so follow it with one.",
    example: "arm.set_joints([1.2, -0.8])",
  },
  {
    owner: "arm",
    name: "move_joints",
    kind: "method",
    signature: "arm.move_joints([q1, q2])",
    snippet: "move_joints([${q1}, ${q2}])",
    summary: "Turn the joints to these angles and wait until the arm arrives, or until something stops it.",
    example: "arm.move_joints([1.2, -0.8])",
  },
  {
    owner: "arm",
    name: "tip",
    kind: "method",
    signature: "arm.tip()",
    snippet: "tip()",
    returns: "(x, y) in metres",
    summary: "Where the hand is, measured from the shoulder. The hand is the wrist: the fingertips meet 5 cm below it.",
    example: "x, y = arm.tip()",
  },
  {
    owner: "arm",
    name: "grip",
    kind: "method",
    signature: "arm.grip(closed)",
    snippet: "grip(${True})",
    summary: "Close the fingers with True, open them with False. They take 0.2 s and the program goes straight on, so sleep(0.2) before you lift.",
    example: "arm.grip(True)",
  },
  {
    owner: "arm",
    name: "holding",
    kind: "method",
    signature: "arm.holding()",
    snippet: "holding()",
    returns: "name or None",
    summary: "What the fingers hold, as \"red box\", or None when they hold nothing.",
    example: 'if arm.holding() == "red box":',
  },
  {
    owner: "arm",
    name: "look",
    kind: "method",
    signature: "arm.look()",
    snippet: "look()",
    returns: "(colour, kind, x) or None",
    summary: "What the camera over the pad sees: the item's colour, its kind, and how far out its middle is in metres. None while the pad is empty. Only on a bench with a camera.",
    example: "colour, kind, x = arm.look()",
  },
  { owner: "arm", name: "LINKS", kind: "constant", signature: "arm.LINKS", returns: "list of metres", summary: "The length of the upper arm, then of the forearm." },
  { owner: "arm", name: "LIMITS", kind: "constant", signature: "arm.LIMITS", returns: "list of (min, max)", summary: "How far the shoulder and then the elbow can turn, in radians." },

  // --- motor ----------------------------------------------------------------
  {
    owner: "motor",
    name: "set",
    kind: "method",
    signature: "motor.set(u)",
    snippet: "set(${u})",
    summary: "Drive the motor with u volts. Values beyond ±motor.MAX_INPUT are clamped.",
    example: "motor.set(6 * error)",
  },
  { owner: "motor", name: "angle", kind: "method", signature: "motor.angle()", snippet: "angle()", returns: "radians", summary: "The shaft angle." },
  { owner: "motor", name: "speed", kind: "method", signature: "motor.speed()", snippet: "speed()", returns: "rad/s", summary: "How fast the shaft is turning." },
  { owner: "motor", name: "MAX_INPUT", kind: "constant", signature: "motor.MAX_INPUT", returns: "volts", summary: "The largest input the motor accepts." },

  // --- what the lesson tells the robot --------------------------------------
  {
    owner: "task",
    name: "bins",
    kind: "constant",
    signature: "task.bins",
    returns: "{colour: (x, y)}",
    summary: "Each bin by its colour: how far across its middle is, and how high the tops of its sides are, both from the shoulder. Only on the sorting bench.",
    example: 'x, y = task.bins["red"]',
  },
  {
    owner: "task",
    name: "start",
    kind: "constant",
    signature: "task.start",
    returns: "(x, y, theta)",
    summary: "Where the rover starts, in the room: metres from the middle of the room, and the way it faces in radians.",
    example: "x, y, theta = task.start",
  },
  {
    owner: "task",
    name: "scan_at",
    kind: "method",
    signature: "task.scan_at(pose)",
    snippet: "scan_at(${pose})",
    returns: "list of metres",
    summary: "What a perfect scanner would read from pose = (x, y, theta) on the lesson's map, in the order robot.scan() uses. Every reading is 0 from inside something or outside the walls.",
    example: "expected = task.scan_at((x, y, theta))",
  },
  {
    owner: "task",
    name: "random_pose",
    kind: "method",
    signature: "task.random_pose()",
    snippet: "random_pose()",
    returns: "(x, y, theta)",
    summary: "A random place on open floor, facing a random way. The same run draws the same ones every time.",
    example: "guesses = [task.random_pose() for _ in range(300)]",
  },
];

/** The object a lab of each kind is about. The others still complete, but lower down. */
export const OWNER_OF: Record<LabKind, ApiOwner> = { rover: "robot", arm: "arm", motor: "motor" };

const byKey = new Map(API_DOCS.map((doc) => [doc.owner ? `${doc.owner}.${doc.name}` : doc.name, doc]));

export function findApiDoc(owner: string | null, name: string): ApiDoc | undefined {
  return byKey.get(owner ? `${owner}.${name}` : name);
}

export function membersOf(owner: ApiOwner): ApiDoc[] {
  return API_DOCS.filter((doc) => doc.owner === owner);
}

export const BARE_NAMES: ApiDoc[] = API_DOCS.filter((doc) => doc.owner === null);
