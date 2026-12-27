export type Reader = "cat" | "bash";
type Stop = "terminal" | "serial" | "discipline" | "process" | "echo";

export type Frame = {
  reader: Reader;
  screen: string;
  buffer: string;
  history: string;
  read: string;
  hex: string;
  stop: Stop;
  note: string;
  ended: boolean;
  delivered: boolean;
};

const prompt = "learner@gull:~$ ";
export function initial(reader: Reader): Frame {
  const cat = reader === "cat";
  return {
    reader,
    screen: cat ? prompt + "cat\n" : prompt,
    buffer: "",
    history: "uptime",
    read: "Waiting",
    hex: "",
    stop: "terminal",
    ended: false,
    delivered: false,
    note: cat
      ? "Press h. Watch the screen and the line buffer before cat reads anything."
      : "Type upt and press Tab. Bash reads each byte and draws the letters itself.",
  };
}

const special: Record<string, string> = {
  Enter: "\r",
  Backspace: "\x7f",
  Tab: "\t",
  Up: "\x1b[A",
  "Ctrl+C": "\x03",
  "Ctrl+D": "\x04",
};
const display = (s: string) => s.replaceAll("\x1b", "^[").replaceAll("\t", "\\t").replaceAll("\n", "\\n");

/** Frames are cumulative. A further keystroke starts at the last queued frame,
 * so typing ahead never overwrites a line or changes the current picture. */
export function press(from: Frame, key: string): Frame[] {
  if (from.ended || (!Object.hasOwn(special, key) && !/^[ -~]$/.test(key))) return [];
  const cat = from.reader === "cat";
  const frames: Frame[] = [];
  let state = from;
  function show(stop: Stop, note: string, patch: Partial<Frame> = {}) {
    state = { ...state, stop, note, ...patch };
    frames.push(state);
  }
  const bytes = special[key] ?? key;
  for (const [i, byte] of [...bytes].entries()) {
    const hex = "0x" + byte.charCodeAt(0).toString(16).padStart(2, "0");
    const { screen, buffer, history } = state;
    show("serial", `The terminal sends ${hex} along the serial line.`, { hex, read: "Waiting", delivered: false });
    if (key === "Ctrl+C") {
      show("discipline", "With isig on, the kernel discards queued input and sends SIGINT to the foreground process group.", { buffer: "" });
      show("process", cat ? "The kernel echoes ^C. SIGINT ends cat. Bash takes over." : "Bash cancels the line and draws a fresh prompt.", {
        read: "SIGINT",
        ended: cat,
        screen: screen + "^C\n" + prompt,
      });
      continue;
    }
    if (!cat) {
      show("discipline", "Canonical mode and echo are off. The kernel passes the byte to bash.");
      show("process", `Bash reads ${hex}. Readline handles the key.`, { read: hex });
      if (key === "Up" && i < 2) continue;
      let line = buffer + byte;
      let note = "Readline draws the character on the terminal.";
      if (key === "Up") {
        line = history;
        note = "Readline recognises ESC [ A and recalls the last command.";
      } else if (key === "Tab") {
        line = buffer === "upt" ? "uptime " : buffer === "ho" ? "host" : buffer;
        note =
          buffer === "upt"
            ? "Readline completes upt to uptime and adds a space."
            : buffer === "ho"
              ? "Several commands start with host. Readline adds only the letters they share."
              : "Try Tab after upt.";
      } else if (key === "Backspace") {
        line = buffer.slice(0, -1);
        note = "Readline edits its own copy of the line.";
      } else if (key === "Enter") {
        show("echo", "Bash accepts the line. The model saves it for Up without running it.", {
          screen: screen + "\n" + prompt,
          buffer: "",
          history: buffer.trimEnd() || history,
          delivered: Boolean(buffer),
        });
        continue;
      } else if (key === "Ctrl+D") {
        show("process", buffer ? "There is no character to delete after the cursor." : "At an empty prompt, Ctrl+D ends this shell.", {
          ended: !buffer,
          read: buffer ? hex : "Exited",
        });
        continue;
      }
      show("echo", note, { buffer: line, screen: screen.slice(0, screen.length - buffer.length) + line });
      continue;
    }
    if (key === "Backspace") {
      show("discipline", buffer ? "The line discipline erases the last byte." : "The line buffer is empty. There is nothing to erase.", {
        buffer: buffer.slice(0, -1),
      });
      if (buffer)
        show("echo", "The kernel erases the character on screen with backspace, space, backspace (0x08 0x20 0x08).", {
          screen: screen.slice(0, -display(buffer.slice(-1)).length),
        });
    } else if (key === "Ctrl+D" && !buffer) {
      show("discipline", "Ctrl+D marks the end of the input. It adds no byte to the line.");
      show("process", "The line was empty. read returns 0, cat exits and the prompt returns.", { read: "read = 0", ended: true, screen: screen + prompt });
    } else if (key === "Enter" || key === "Ctrl+D") {
      const enter = key === "Enter";
      const line = buffer + (enter ? "\n" : "");
      show(
        "discipline",
        enter ? "With icrnl on, the kernel changes 0x0d to a newline, 0x0a." : "Ctrl+D releases the waiting bytes without adding a newline.",
        { buffer: line, hex: enter ? "0x0a" : hex },
      );
      if (enter) show("echo", "The kernel echoes the newline. The cursor moves down.", { screen: screen + "\n" });
      show("process", "The whole line reaches cat in one read.", { read: display(line), buffer: "" });
      show("echo", "cat writes those bytes back to the terminal. You see the same text twice.", {
        screen: state.screen + display(buffer) + (enter ? "\n" : ""),
        delivered: enter && Boolean(buffer),
      });
    } else {
      show("discipline", "The line discipline keeps the byte in the line buffer.", { buffer: buffer + byte });
      show("echo", "The kernel echoes a copy to the terminal. cat is still waiting.", { screen: screen + display(byte) });
    }
  }
  return frames;
}

export const visibleBytes = display;
