/** How long the server keeps a request before it answers, in milliseconds. */
export const thinks = 30;

/**
 * One exchange over NTP. `behind`, `there` and `back` are the truth: how far gull's clock is behind the server's, and how
 * long each way takes. gull knows none of them. It has the four times, each read from the clock of the computer where it
 * happened, and works out the rest from those. All in milliseconds, the times from the moment gull sends, by its clock.
 */
export function exchange(behind: number, there: number, back: number) {
  const sent = 0;
  const received = there + behind;
  const answered = received + thinks;
  const arrived = there + thinks + back;

  const out = received - sent;
  const home = arrived - answered;
  const offset = (out - home) / 2;
  return { times: [sent, received, answered, arrived], out, home, delay: out + home, offset, error: offset - behind };
}
