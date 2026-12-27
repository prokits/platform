export const minutes = [1, 5, 15];
export const samplesPerMinute = 12;
export const windowMinutes = 15;
const retain = minutes.map((m) => Math.exp(-5 / (60 * m)));

export function sample(previous: number[], count: number) {
  return retain.map((weight, i) => previous[i] * weight + count * (1 - weight));
}

export class LoadTrace {
  ticks = 0;
  history = [{ t: 0, count: 2, values: [0, 0, 0] }];

  constructor() {
    this.advance(samplesPerMinute, 2);
  }

  get last() {
    return this.history[this.history.length - 1];
  }

  advance(ticks: number, count: number) {
    // The input changes at the start of the interval, before its first sample.
    this.last.count = count;
    for (let i = 0; i < ticks; i++) {
      const values = sample(this.last.values, count);
      this.history.push({ t: ++this.ticks / samplesPerMinute, count, values });
    }
    this.history = this.history.slice(-(windowMinutes * samplesPerMinute + 1));
  }
}
