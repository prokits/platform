import { Hand, ShieldCheck } from "lucide-react";
import { type ReactNode } from "react";
import { ConnectButton, DevicePanel, LiveEncoders, LiveLine, LiveRange, UnsupportedNotice } from "@/components/hardware";
import { buttonClass } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/cn";
import { FirmwareSteps } from "./firmware-steps";

/* ---------------------------------- pieces --------------------------------- */

function Section({ id, step, title, lead, children }: { id: string; step?: number; title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 pt-16 sm:pt-24">
      <div className="flex items-center gap-3.5">
        {step !== undefined && (
          <span aria-hidden className="tabular inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-base font-extrabold text-on-accent">
            {step}
          </span>
        )}
        <h2 id={`${id}-title`} className="display-sm text-3xl text-balance sm:text-4xl">
          {title}
        </h2>
      </div>
      {lead && <p className="mt-4 max-w-[68ch] text-lg leading-relaxed text-ink-2 text-pretty">{lead}</p>}
      <div className="mt-7">{children}</div>
    </section>
  );
}

const ESSENTIALS: { part: string; look: ReactNode }[] = [
  { part: "A chassis with two driven wheels", look: "Any “2WD robot car” kit: two geared motors, two wheels, and a caster or skid to keep it level. The shape does not matter." },
  { part: "A microcontroller board", look: "An Arduino Uno or Nano, an ESP32 DevKit, or a Raspberry Pi Pico. Use the one you have." },
  { part: "A motor driver", look: "A TB6612FNG, or the L298N that comes in most kits. A board cannot power motors from its own pins." },
  { part: "A distance sensor", look: "An HC-SR04 ultrasonic sensor, facing forwards." },
  { part: "A battery for the motors", look: "Two lithium cells in a holder, or six AA cells. A 9 V block cannot deliver the current motors need." },
  { part: "A USB data cable", look: "One that carries data. Many cables sold with chargers and headphones carry power only." },
  { part: "Jumper wires", look: "About twenty, some pin-to-pin and some pin-to-socket." },
];

const EXTRAS: { part: string; look: ReactNode }[] = [
  { part: "Wheel encoders", look: "Slotted discs with light gates, often already in the kit. They let the robot measure how far it has rolled, which the odometry lessons need." },
  { part: "Line sensors", look: "Three TCRT5000 reflectance modules across the front, facing the floor, for line following." },
  { part: "A bumper switch", look: "A lever microswitch at the front, so the robot knows when it has touched something." },
  { part: "A buzzer", look: "A passive piezo buzzer, so that your programs can beep." },
];

function PartsTable({ caption, rows }: { caption: string; rows: { part: string; look: ReactNode }[] }) {
  return (
    <table>
      <caption className="pb-2 text-left font-display text-[1.3125rem] font-bold tracking-[-0.01em] text-ink">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className="w-[34%]">
            Part
          </th>
          <th scope="col">What to look for</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.part}>
            <td className="font-semibold">{row.part}</td>
            <td className="text-ink-2">{row.look}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type Trouble = { id?: string; symptom: string; fix: ReactNode };

const TROUBLE: { group: string; items: Trouble[] }[] = [
  {
    group: "Before it connects",
    items: [
      {
        symptom: "The board is not in the browser’s list of ports",
        fix: (
          <>
            The cable may carry power only. Many USB cables have no data wires, and nothing on the computer tells you. Try a cable you have used to move files. On Windows
            and older versions of macOS, clone boards with a CH340 or CP210x chip also need that chip’s driver, from WCH or Silicon Labs.
          </>
        ),
      },
      {
        symptom: "The port is busy, or would not open",
        fix: (
          <>
            Only one program can hold a serial port. Close the Arduino serial monitor, Thonny, any other terminal, and any other browser tab that is connected to the
            robot. Then connect again.
          </>
        ),
      },
      {
        symptom: "Linux says permission denied",
        fix: (
          <>
            Your user is not allowed to open serial ports yet. Add yourself to the group that owns them with <code>sudo usermod -aG dialout $USER</code> (the group is{" "}
            <code>uucp</code> on Arch), then log out and back in. On Ubuntu, a braille display service called brltty also grabs CH340 boards the moment they are plugged
            in. If the port appears and vanishes, remove it with <code>sudo apt remove brltty</code>.
          </>
        ),
      },
      {
        symptom: "USB cable is greyed out in the menu",
        fix: (
          <>
            This browser has no Web Serial. Chrome and Edge on a computer do. Safari and Firefox do not, and neither does any browser on an iPhone or iPad. The page also
            has to be on https or localhost.
          </>
        ),
      },
    ],
  },
  {
    group: "It opens, but the robot does not answer",
    items: [
      {
        symptom: "Nothing came back from the robot",
        fix: (
          <>
            The port opened and stayed silent. Either the firmware is not on the board, or a different program is. Flash the firmware from step 2, then check it by hand:
            open a serial monitor at 115200 baud, type <code>H</code> and press Enter. The robot should answer with a line that starts <code>hello</code>.
          </>
        ),
      },
      {
        symptom: "The robot sent something this page cannot read",
        fix: (
          <>
            Two ends talking at different speeds produce gibberish. The firmware talks at 115200 baud: if you changed <code>Serial.begin</code>, change it back. A board
            still running the demo that came with its kit prints at its own speed and in its own words, so flash the Setpoint firmware over it.
          </>
        ),
      },
      {
        symptom: "Bluetooth: the robot is not in the list",
        fix: (
          <>
            An ESP32 advertises only while nothing is connected to it. Close other tabs and phone apps that may be holding on, then switch the robot off and on. Its name
            is the <code>BLE_NAME</code> in <code>config.h</code>, and it has to begin with Setpoint. On Linux, Chrome may also need{" "}
            <code>chrome://flags/#enable-experimental-web-platform-features</code> switched on.
          </>
        ),
      },
    ],
  },
  {
    group: "It drives, but something is off",
    items: [
      {
        id: "brown-out",
        symptom: "The robot disconnects or restarts when the motors start",
        fix: (
          <>
            That is a brown-out. A motor draws several times its running current at the instant it starts. If the board shares a weak supply with the motors, the voltage
            dips and the board resets. The page notices, because the robot says hello again without being asked. In order of how much they help: power the motors from the
            battery through the driver, never from the board’s 5 V or 3.3 V pin. Join every ground: battery minus, driver, board. Use two lithium cells or six AA cells,
            not a 9 V block. Put a 470 µF capacitor across the driver’s motor supply. Give the board its own 5 V regulator.
          </>
        ),
      },
      {
        symptom: "A wheel turns the wrong way",
        fix: (
          <>
            That motor is wired the other way round. Leave the soldering iron alone: set <code>LEFT_INVERT</code> or <code>RIGHT_INVERT</code> in the firmware settings
            and flash again. If the robot turns left when you ask for right, the two motors are on each other’s outputs: swap the left and right pin numbers.
          </>
        ),
      },
      {
        symptom: "It drives for half a second, then stops",
        fix: (
          <>
            That is the watchdog, and it is doing its job. The firmware stops the motors when 500 ms pass without a wheel command, so a crashed program or a pulled cable
            cannot leave the robot driving. The jog pad and running programs repeat their command to keep it moving. A <code>W</code> typed by hand always ends this way.
          </>
        ),
      },
      {
        symptom: "The wheels hum at low speed but do not turn",
        fix: (
          <>
            Real, and worth seeing. Small geared motors do not move at all below about a quarter of full power, because friction wins. The simulator has no such dead
            zone. Raise the top speed on the jog pad for now. The course comes back to this when it teaches feedback.
          </>
        ),
      },
      {
        symptom: "It curves when told to go straight",
        fix: <>Also real. No two motors are alike, so equal commands give unequal speeds. Encoders and a controller fix it, which is what the control chapter is about.</>,
      },
      {
        symptom: "The range always reads its maximum",
        fix: (
          <>
            The distance sensor is not answering, so the firmware reports that nothing is in range. Check that TRIG and ECHO are not swapped and that the sensor has 5 V.
            On an ESP32 or Pico, the echo wire needs its two resistors.
          </>
        ),
      },
      {
        symptom: "It stops when you switch tabs",
        fix: (
          <>
            On purpose. A robot should not keep driving behind a tab nobody is watching, and browsers slow hidden tabs until commands arrive late. Keep the course in its
            own window.
          </>
        ),
      },
    ],
  },
];

/* ----------------------------------- page ---------------------------------- */

/**
 * The hardware page, without site chrome: what you need, flashing, connecting, a test drive and
 * troubleshooting. Wrap it in whatever header and footer the site uses.
 */
export function HardwareContent() {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 pb-24 sm:px-6 sm:pb-32">
      <header className="pt-12 sm:pt-20">
        <h1 className="display max-w-3xl text-4xl text-balance sm:text-6xl">Run your code on a real robot</h1>
        <p className="mt-5 max-w-[62ch] text-lg leading-relaxed text-ink-2 text-pretty sm:text-xl">
          Every lesson is complete in the simulator. A real robot adds what a simulator leaves out: motors that do not match, sensors that lie a little, a floor with
          grip. Any small two-wheeled robot will do, and it connects from this page with nothing to install.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <ConnectButton size="lg" />
          <a href="#parts" className={buttonClass("secondary", "lg")}>
            See what you need
          </a>
        </div>
        <p className="mt-4 text-[0.9375rem] text-ink-3">
          No robot yet? Choose Virtual rover in the menu. It sends the same readings a real one does, and you can <a href="#test-drive" className="font-semibold text-ink-2 underline decoration-ink-4 decoration-[1.5px] underline-offset-[0.18em] hover:decoration-ink">test drive it below</a>.
        </p>
      </header>

      <Section
        id="parts"
        step={1}
        title="What you need"
        lead="There is no official kit. The course talks to a robot through a small piece of firmware, so anything with two driven wheels and one of three common boards works. Most beginner robot car kits already contain every part in the first table."
      >
        <div className="prose grid max-w-none items-start gap-x-14 gap-y-10 !text-[1.0625rem] lg:grid-cols-2 [&>*]:!mt-0">
          <PartsTable caption="The essentials" rows={ESSENTIALS} />
          <PartsTable caption="Worth adding" rows={EXTRAS} />
        </div>
      </Section>

      <Section
        id="firmware"
        step={2}
        title="Wire it and flash the firmware"
        lead="The firmware is a short program that listens for commands from this page, drives the motors, and reports what the sensors see twenty times a second. Pick your board and the wiring and steps follow."
      >
        <FirmwareSteps />
      </Section>

      <Section
        id="connect"
        step={3}
        title="Connect"
        lead="Plug the robot into this computer, switch on its battery, and put it where it can move: on the floor, or on a stand with its wheels in the air."
      >
        <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
          <div className="min-w-0">
            <UnsupportedNotice className="mb-7" />
            <div className="prose !text-[1.0625rem]">
              <ol>
                <li>
                  Press <strong>Connect robot</strong> and choose <strong>USB cable</strong>.
                </li>
                <li>
                  The browser shows a list of ports. Pick the one that appeared when you plugged the robot in. It is named after the board’s USB chip: “USB Serial”,
                  “CP2102”, “Arduino Uno”, or “Board in FS mode” for a Pico.
                </li>
                <li>Wait a couple of seconds. Many boards restart when their port opens. When the button shows the robot’s name, you are connected.</li>
              </ol>
            </div>
            <div className="mt-6">
              <ConnectButton />
            </div>
            <p className="mt-5 max-w-[60ch] leading-relaxed text-ink-2 text-pretty">
              The browser remembers the robot. Next time the menu offers to reconnect in one click, with no list to choose from.
            </p>
          </div>

          <div className="min-w-0">
            <div className="prose !text-[1.0625rem]">
              <h3 className="!mt-0">Other ways in</h3>
              <ul>
                <li>
                  <strong>Bluetooth.</strong> For the ESP32 firmware. Switch the robot on, choose Bluetooth, and pick it by name. No cable trails behind it.
                </li>
                <li>
                  <strong>Wi-Fi or network.</strong> For a robot, or a bridge to one, that speaks the same protocol over a WebSocket. Type its <code>ws://</code> address.
                </li>
                <li>
                  <strong>Virtual rover.</strong> A simulated robot in a small room, speaking the real protocol. Nothing to plug in.
                </li>
              </ul>
            </div>
            <aside className="mt-7 rounded-lg bg-green-soft px-5 py-4 text-[1.0625rem] leading-relaxed">
              <p className="mb-1.5 flex items-center gap-2 text-[0.9375rem] font-bold text-green">
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-green text-bg" aria-hidden>
                  <ShieldCheck className="size-3.5" strokeWidth={2.5} />
                </span>
                It stops by itself
              </p>
              <p>
                The robot stops within half a second of this page going quiet: a crashed program, a closed tab, a pulled cable. That rule lives in the firmware, so it
                holds even when the browser does not. Stop is always on screen while a robot is connected.
              </p>
            </aside>
          </div>
        </div>
      </Section>

      <Section id="test-drive" step={4} title="Test drive" lead="Before any lesson uses the robot, check that it does what it is told and that its sensors make sense.">
        <p className="mb-6 flex max-w-[68ch] items-start gap-3 text-[1.0625rem] font-semibold leading-relaxed">
          <span className="mt-[0.1em] inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent" aria-hidden>
            <Hand className="size-4" strokeWidth={2.25} />
          </span>
          <span className="min-w-0">
            Click the pad and hold <Kbd>W</Kbd>. Both wheels should turn forwards. Then put a hand in front of the distance sensor and watch the cyan trace fall.
          </span>
        </p>
        <DevicePanel />

        <h3 className="display-sm mt-14 text-2xl text-ink">The same readings, inside lessons</h3>
        <p className="mt-2.5 max-w-[68ch] text-[1.0625rem] leading-relaxed text-ink-2 text-pretty">
          Lessons with a hardware part show small live readouts like these. They stay quiet until a robot is connected, so a lesson reads the same with or without one.
        </p>
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
          <LiveRange className="lg:col-span-2" />
          <LiveLine />
          <LiveEncoders />
        </div>
      </Section>

      <Section id="troubleshooting" title="When it does not work" lead="These are the failures that actually happen, roughly in the order you would meet them.">
        <div className="flex flex-col gap-12">
          {TROUBLE.map((group) => (
            <div key={group.group}>
              <h3 className="display-sm text-xl text-ink">{group.group}</h3>
              <dl className="mt-4 border-b-2 border-line">
                {group.items.map((item) => (
                  <div key={item.symptom} id={item.id} className={cn("grid scroll-mt-24 gap-x-12 gap-y-2 border-t-2 border-line py-5 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]")}>
                    <dt className="text-[1.0625rem] font-bold leading-snug text-ink text-pretty">{item.symptom}</dt>
                    <dd className="trouble-fix max-w-[68ch] leading-relaxed text-ink-2 text-pretty [&_code]:rounded-xs [&_code]:border [&_code]:border-line [&_code]:bg-sunken [&_code]:px-[0.34em] [&_code]:py-[0.08em] [&_code]:font-mono [&_code]:text-[0.86em] [&_code]:[overflow-wrap:anywhere]">
                      {item.fix}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
