import type { ApiDoc } from "../api-docs";

const field = (name: string, returns: string, summary: string, example?: string): ApiDoc => ({ owner: null, name, kind: "constant", signature: `s.${name}`, returns, summary, example });

/** The parts of `s`, for the editor of the reward lab: what it completes after `s.` and says when one is pointed at. */
export const REWARD_FIELDS: ApiDoc[] = [
  field("on_line", "True or False", "True while the middle of the sensor bar is within 2 cm of the middle of the tape.", "if s.on_line:"),
  field("speed", "m/s", "How fast the rover went over the last 0.02 s."),
  field("turn", "rad/s", "The turn the follower asked for: positive to the left, negative to the right.", "abs(s.turn)"),
  field("progress", "m", "Metres along the tape since the last 0.02 s. Negative when the rover went backwards."),
  field("error", "a number from \u22121 to 1", "What line_error() reads: 0 with the tape under the middle of the bar.", "abs(s.error)"),
];
