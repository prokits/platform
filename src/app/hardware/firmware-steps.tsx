"use client";

import { Download, TriangleAlert } from "lucide-react";
import { type ReactNode, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { BOARDS, type Board, type BoardId, FIRMWARE_DOWNLOAD } from "./boards";

/** Inline code, styled the same inside and outside lesson prose. */
const code = (text: string) => <code className="rounded-xs border border-line bg-sunken px-[0.34em] py-[0.08em] font-mono text-[0.86em]">{text}</code>;

/** Flashing steps for each board. Kept beside the wiring so that one switch changes both. */
const STEPS: Record<BoardId, ReactNode[]> = {
  arduino: [
    <>
      Install the <a href="https://www.arduino.cc/en/software">Arduino IDE</a> and open {code("firmware/rover-arduino/rover-arduino.ino")} from the download. Keep the three
      files in that folder together.
    </>,
    <>
      Open {code("config.h")}. Measure your robot with a ruler and fill in the wheel radius and the distance between the wheels. Set {code("HAS_...")} to 1 for each
      optional part you fitted.
    </>,
    <>
      Choose <strong>Tools, Board, Arduino Uno</strong> (or Nano), then your board under <strong>Tools, Port</strong>.
    </>,
    <>
      Press <strong>Upload</strong>. If a Nano clone fails with “not in sync”, choose <strong>Tools, Processor, ATmega328P (Old Bootloader)</strong> and upload again.
    </>,
    <>
      Check it by hand. Open <strong>Tools, Serial Monitor</strong>, set it to <strong>115200 baud</strong> and <strong>Newline</strong>, type {code("H")} and press Enter. The
      robot answers with a line that starts {code("hello link=1")}.
    </>,
    <>Close the serial monitor. Only one program can hold the port, and the next one is this page.</>,
  ],
  esp32: [
    <>
      Install the <a href="https://www.arduino.cc/en/software">Arduino IDE</a>. In <strong>Tools, Board, Boards Manager</strong>, search for esp32 and install “esp32 by
      Espressif Systems”.
    </>,
    <>
      Open {code("firmware/rover-esp32/rover-esp32.ino")} from the download, then {code("config.h")}. Fill in your wheel measurements, set {code("HAS_...")} to 1 for each
      optional part, and give the robot its own {code("BLE_NAME")} if it shares a room with others. The name has to begin with Setpoint.
    </>,
    <>
      Choose <strong>Tools, Board, esp32, ESP32 Dev Module</strong>, then your board under <strong>Tools, Port</strong>.
    </>,
    <>
      Press <strong>Upload</strong>. If it waits at “Connecting”, hold the board’s BOOT button until the upload starts. If the sketch is too big, choose{" "}
      <strong>Tools, Partition Scheme, Huge APP</strong>: Bluetooth is large.
    </>,
    <>
      Check it by hand. Open <strong>Tools, Serial Monitor</strong> at <strong>115200 baud</strong> with <strong>Newline</strong>, type {code("H")} and press Enter. The robot
      answers with a line that starts {code("hello link=1")}.
    </>,
    <>Close the serial monitor before you connect over USB. Over Bluetooth it can stay open.</>,
  ],
  pico: [
    <>
      Put MicroPython on the Pico. Download the {code(".uf2")} file for your board from <a href="https://micropython.org/download/?vendor=Raspberry%20Pi">micropython.org</a>,
      hold the BOOTSEL button while you plug the Pico in, and drag the file onto the RPI-RP2 drive that appears.
    </>,
    <>
      Install <a href="https://thonny.org">Thonny</a> and choose <strong>MicroPython (Raspberry Pi Pico)</strong> in its bottom-right corner.
    </>,
    <>
      Open {code("firmware/rover-pico/main.py")} from the download. The settings are at the top: fill in your wheel measurements and set {code("HAS_...")} to {code("True")}{" "}
      for each optional part you fitted.
    </>,
    <>
      Choose <strong>File, Save as, Raspberry Pi Pico</strong> and name it {code("main.py")}. That name is what makes it start by itself.
    </>,
    <>
      Check it by hand. Press the green Run button, click in the shell, type {code("H")} and press Enter. The robot answers with a line that starts {code("hello link=1")}.
    </>,
    <>Close Thonny. Only one program can hold the port, and the next one is this page.</>,
  ],
};

function Table({ title, head, children }: { title: string; head: string[]; children: ReactNode }) {
  return (
    <div className="scroll-quiet overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
      <table>
        <caption className="pb-1.5 text-left font-display text-[1.25rem] font-bold tracking-[-0.01em] text-ink">{title}</caption>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const pinCell = "whitespace-nowrap font-semibold";
// On a phone the notes keep a readable width and the table scrolls sideways instead of squashing.
const noteCell = "min-w-[11rem] text-ink-2";

function Wiring({ board }: { board: Board }) {
  return (
    <div className="prose grid max-w-none items-start gap-x-14 gap-y-10 !text-[1.0625rem] lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] [&>*]:!mt-0 [&>*]:min-w-0">
      <Table title="Motor driver" head={["Board pin", "TB6612FNG", "L298N", "What it does"]}>
        {board.driver.map((row) => (
          <tr key={`${row.pin}-${row.tb6612}`}>
            <td className={pinCell}>{row.pin || "Battery plus"}</td>
            <td className="whitespace-nowrap">{row.tb6612 || "–"}</td>
            <td className="whitespace-nowrap">{row.l298n || "–"}</td>
            <td className={noteCell}>{row.note}</td>
          </tr>
        ))}
      </Table>

      <div className="[&>*+*]:mt-10">
        <Table title="Distance sensor" head={["HC-SR04", "Board pin", "Notes"]}>
          {board.sensor.map((row) => (
            <tr key={row.part}>
              <td className={pinCell}>{row.part}</td>
              <td className="whitespace-nowrap">{row.pin}</td>
              <td className={noteCell}>{row.note}</td>
            </tr>
          ))}
        </Table>
        <Table title="Optional parts" head={["Part", "Board pin", "Notes"]}>
          {board.optional.map((row) => (
            <tr key={row.part}>
              <td className={pinCell}>{row.part}</td>
              <td className="whitespace-nowrap">{row.pin}</td>
              <td className={noteCell}>{row.note}</td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}

/** What a healthy robot says when you talk to it by hand, as a serial monitor would show it. */
function Transcript({ board }: { board: Board }) {
  return (
    <figure className="min-w-0">
      <figcaption className="font-display text-[1.25rem] font-bold tracking-[-0.01em] text-ink">What a healthy robot says</figcaption>
      <pre className="mt-3 overflow-hidden whitespace-pre-wrap break-all rounded-lg bg-sunken px-4 py-3.5 font-mono text-[0.8125rem] leading-6">
        {board.transcript.map((line, i) => (
          <span key={i} className={cn("block", line.startsWith(">") ? "font-semibold text-orange" : "text-ink-2")}>
            {line}
          </span>
        ))}
      </pre>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-2 text-pretty">
        <span className="font-semibold text-orange">Orange lines</span> are what you type. {code("R 2")} asks for two readings a second, and {code("r=")} is metres to
        whatever is in front. {code("W 0.4 0.4")} turns both wheels for half a second, until the watchdog stops them. The two characters after each star are a checksum:
        the robot adds one to every line, and you never need to type one.
      </p>
    </figure>
  );
}

const subheading = "display-sm text-2xl text-ink";

/** Pick a board once, and the wiring tables and flashing steps below follow it. */
export function FirmwareSteps() {
  const [id, setId] = useState<BoardId>("arduino");
  const board = BOARDS.find((b) => b.id === id) ?? BOARDS[0];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Segmented aria-label="Your board" value={id} onChange={setId} options={BOARDS.map((b) => ({ value: b.id, label: b.short }))} />
        <p className="text-[0.9375rem] text-ink-3">
          <span className="font-semibold text-ink-2">{board.name}.</span> Connects over {board.connects}.
        </p>
      </div>

      <h3 className={cn(subheading, "mt-10")}>Wire it</h3>
      <p className="mt-2.5 max-w-[68ch] text-[1.0625rem] leading-relaxed text-ink-2 text-pretty">
        Use the column for the motor driver you have. On an L298N, pull the two jumpers off ENA and ENB first. Wire only the optional parts you own: each is switched on
        by its own line in {board.settings === "config.h" ? code("config.h") : board.settings}.
      </p>
      {board.volts === 3.3 && (
        <aside className="mt-6 max-w-[68ch] rounded-lg bg-orange-soft px-5 py-4 text-[1.0625rem] leading-relaxed">
          <p className="mb-1.5 flex items-center gap-2 text-[0.9375rem] font-bold text-orange">
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-orange text-bg" aria-hidden>
              <TriangleAlert className="size-3.5" strokeWidth={2.5} />
            </span>
            This board runs at 3.3 V
          </p>
          <p>
            Its pins are damaged by 5 V. The distance sensor’s echo pin puts out 5 V, so it goes through two resistors, as the table says. Power line sensors and encoders
            from the 3.3 V pin so that their outputs stay safe.
          </p>
        </aside>
      )}
      <div className="mt-7">
        <Wiring board={board} />
      </div>

      <h3 className={cn(subheading, "mt-14")}>Flash it</h3>
      <div className="mt-5 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
        <div className="min-w-0">
          <a href={FIRMWARE_DOWNLOAD} download className={buttonClass("primary", "md")}>
            <Download className="size-[1.125rem]" strokeWidth={2.5} aria-hidden />
            Download the firmware
          </a>
          <p className="mt-2.5 text-sm leading-snug text-ink-3">One small zip with all three boards, a README for each, and the protocol.</p>
          <div className="prose mt-6 !text-[1.0625rem]">
            <ol>
              {STEPS[id].map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
        <Transcript board={board} />
      </div>
    </div>
  );
}
