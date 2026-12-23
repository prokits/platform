/**
 * The three boards the reference firmware supports, as data: what goes where, and what to call it.
 * Pin numbers here must match firmware/<folder>/config.h (or the top of main.py). The test script
 * checks that they do, so change the firmware and this file together.
 */

export type BoardId = "arduino" | "esp32" | "pico";

export type DriverRow = {
  /** Pin on the microcontroller board, as printed on it. Empty for a wire that does not touch the board. */
  pin: string;
  /** Name of the firmware setting that holds this pin, for the consistency test. */
  setting?: string;
  /** Pin on a TB6612FNG, then on an L298N. An empty string means "nothing to connect on that driver". */
  tb6612: string;
  l298n: string;
  note: string;
};

export type PartRow = { part: string; pin: string; setting?: string; note: string };

export type Board = {
  id: BoardId;
  /** Full name, for headings. */
  name: string;
  /** Short name, for the board switch. */
  short: string;
  /** Folder inside the firmware download. */
  folder: string;
  /** The file to open. */
  entry: string;
  /** Where the settings live. */
  settings: string;
  /** Logic voltage. 3.3 V boards need care with 5 V sensors. */
  volts: 5 | 3.3;
  connects: string;
  driver: DriverRow[];
  sensor: PartRow[];
  optional: PartRow[];
  /**
   * What this firmware prints, with its settings as shipped, when you try it by hand. Each entry is a
   * line you type (`>`) or a line the robot answers (`<`). These are real lines with real checksums:
   * the test script reads every one back with the codec.
   */
  transcript: readonly string[];
};

const transcript = (hello: string, first: string, second: string): readonly string[] => ["> H", `< ${hello}`, "> R 2", "< ok R 2*64", `< ${first}`, `< ${second}`, "> W 0.4 0.4", "< ev watchdog*36"];

export const BOARDS: readonly Board[] = [
  {
    id: "arduino",
    name: "Arduino Uno or Nano",
    short: "Arduino",
    folder: "rover-arduino",
    entry: "rover-arduino.ino",
    settings: "config.h",
    volts: 5,
    connects: "USB",
    driver: [
      { pin: "D5", setting: "PIN_LEFT_PWM", tb6612: "PWMA", l298n: "ENA", note: "Left motor speed" },
      { pin: "D7", setting: "PIN_LEFT_IN1", tb6612: "AIN1", l298n: "IN1", note: "Left motor direction" },
      { pin: "D8", setting: "PIN_LEFT_IN2", tb6612: "AIN2", l298n: "IN2", note: "Left motor direction" },
      { pin: "D6", setting: "PIN_RIGHT_PWM", tb6612: "PWMB", l298n: "ENB", note: "Right motor speed" },
      { pin: "D9", setting: "PIN_RIGHT_IN1", tb6612: "BIN1", l298n: "IN3", note: "Right motor direction" },
      { pin: "D10", setting: "PIN_RIGHT_IN2", tb6612: "BIN2", l298n: "IN4", note: "Right motor direction" },
      { pin: "5V", tb6612: "VCC, STBY", l298n: "", note: "Logic power for the TB6612FNG, and its standby pin held high" },
      { pin: "GND", tb6612: "GND", l298n: "GND", note: "Joined to battery minus as well" },
      { pin: "", tb6612: "VM", l298n: "12V", note: "Battery plus. Never from the Arduino" },
    ],
    sensor: [
      { part: "VCC", pin: "5V", note: "" },
      { part: "TRIG", pin: "D12", setting: "PIN_TRIG", note: "" },
      { part: "ECHO", pin: "D2", setting: "PIN_ECHO", note: "Must be one of D2 to D7" },
      { part: "GND", pin: "GND", note: "" },
    ],
    optional: [
      { part: "Left encoder", pin: "D3", setting: "PIN_ENCODER_LEFT", note: "Signal pin. Power the module from 5V and GND" },
      { part: "Right encoder", pin: "D4", setting: "PIN_ENCODER_RIGHT", note: "" },
      { part: "Line sensors", pin: "A0, A1, A2", setting: "LINE_PINS", note: "Analogue outputs, left to right seen from behind" },
      { part: "Bumper switch", pin: "A3", setting: "PIN_BUMPER", note: "Other leg to GND" },
      { part: "Buzzer", pin: "D11", setting: "PIN_BUZZER", note: "Passive piezo, other leg to GND" },
      { part: "Battery sense", pin: "A5", setting: "PIN_BATTERY", note: "Through a divider: 20 kΩ to battery plus, 10 kΩ to GND" },
    ],
    transcript: transcript("hello link=1 name=rover-arduino fw=1.0.0 caps=led wb=0.13 wr=0.0325 vmax=0.5 rmax=2 wdt=500*67", "T 5120 r=0.431*35", "T 5620 r=0.428*3A"),
  },
  {
    id: "esp32",
    name: "ESP32 DevKit",
    short: "ESP32",
    folder: "rover-esp32",
    entry: "rover-esp32.ino",
    settings: "config.h",
    volts: 3.3,
    connects: "USB and Bluetooth",
    driver: [
      { pin: "GPIO 25", setting: "PIN_LEFT_PWM", tb6612: "PWMA", l298n: "ENA", note: "Left motor speed" },
      { pin: "GPIO 26", setting: "PIN_LEFT_IN1", tb6612: "AIN1", l298n: "IN1", note: "Left motor direction" },
      { pin: "GPIO 27", setting: "PIN_LEFT_IN2", tb6612: "AIN2", l298n: "IN2", note: "Left motor direction" },
      { pin: "GPIO 19", setting: "PIN_RIGHT_PWM", tb6612: "PWMB", l298n: "ENB", note: "Right motor speed" },
      { pin: "GPIO 18", setting: "PIN_RIGHT_IN1", tb6612: "BIN1", l298n: "IN3", note: "Right motor direction" },
      { pin: "GPIO 23", setting: "PIN_RIGHT_IN2", tb6612: "BIN2", l298n: "IN4", note: "Right motor direction" },
      { pin: "3V3", tb6612: "VCC, STBY", l298n: "", note: "Logic power for the TB6612FNG, and its standby pin held high" },
      { pin: "GND", tb6612: "GND", l298n: "GND", note: "Joined to battery minus as well" },
      { pin: "", tb6612: "VM", l298n: "12V", note: "Battery plus. Never from the ESP32" },
    ],
    sensor: [
      { part: "VCC", pin: "5V (VIN)", note: "" },
      { part: "TRIG", pin: "GPIO 22", setting: "PIN_TRIG", note: "" },
      { part: "ECHO", pin: "GPIO 21", setting: "PIN_ECHO", note: "Through two resistors: 1 kΩ from ECHO to the pin, 2 kΩ from the pin to GND" },
      { part: "GND", pin: "GND", note: "" },
    ],
    optional: [
      { part: "Left encoder", pin: "GPIO 34", setting: "PIN_ENCODER_LEFT", note: "Signal pin. Power the module from 3V3" },
      { part: "Right encoder", pin: "GPIO 35", setting: "PIN_ENCODER_RIGHT", note: "" },
      { part: "Line sensors", pin: "GPIO 32, 33, 36", setting: "LINE_PINS", note: "Analogue outputs, left to right. Power the modules from 3V3" },
      { part: "Bumper switch", pin: "GPIO 13", setting: "PIN_BUMPER", note: "Other leg to GND" },
      { part: "Buzzer", pin: "GPIO 4", setting: "PIN_BUZZER", note: "Passive piezo, other leg to GND" },
      { part: "Battery sense", pin: "GPIO 39", setting: "PIN_BATTERY", note: "Through a divider: 30 kΩ to battery plus, 10 kΩ to GND" },
    ],
    transcript: transcript("hello link=1 name=rover-esp32 fw=1.0.0 caps=led wb=0.13 wr=0.0325 vmax=0.5 rmax=2 wdt=500*6A", "T 5120 r=0.431*35", "T 5620 r=0.428*3A"),
  },
  {
    id: "pico",
    name: "Raspberry Pi Pico",
    short: "Pico",
    folder: "rover-pico",
    entry: "main.py",
    settings: "the top of main.py",
    volts: 3.3,
    connects: "USB",
    driver: [
      { pin: "GP10", setting: "PIN_LEFT_PWM", tb6612: "PWMA", l298n: "ENA", note: "Left motor speed" },
      { pin: "GP11", setting: "PIN_LEFT_IN1", tb6612: "AIN1", l298n: "IN1", note: "Left motor direction" },
      { pin: "GP12", setting: "PIN_LEFT_IN2", tb6612: "AIN2", l298n: "IN2", note: "Left motor direction" },
      { pin: "GP15", setting: "PIN_RIGHT_PWM", tb6612: "PWMB", l298n: "ENB", note: "Right motor speed" },
      { pin: "GP13", setting: "PIN_RIGHT_IN1", tb6612: "BIN1", l298n: "IN3", note: "Right motor direction" },
      { pin: "GP14", setting: "PIN_RIGHT_IN2", tb6612: "BIN2", l298n: "IN4", note: "Right motor direction" },
      { pin: "3V3(OUT)", tb6612: "VCC, STBY", l298n: "", note: "Logic power for the TB6612FNG, and its standby pin held high" },
      { pin: "GND", tb6612: "GND", l298n: "GND", note: "Joined to battery minus as well" },
      { pin: "", tb6612: "VM", l298n: "12V", note: "Battery plus. Never from the Pico" },
    ],
    sensor: [
      { part: "VCC", pin: "VBUS (5 V)", note: "" },
      { part: "TRIG", pin: "GP3", setting: "PIN_TRIG", note: "" },
      { part: "ECHO", pin: "GP2", setting: "PIN_ECHO", note: "Through two resistors: 1 kΩ from ECHO to the pin, 2 kΩ from the pin to GND" },
      { part: "GND", pin: "GND", note: "" },
    ],
    optional: [
      { part: "Left encoder", pin: "GP6", setting: "PIN_ENCODER_LEFT", note: "Signal pin. Power the module from 3V3(OUT)" },
      { part: "Right encoder", pin: "GP7", setting: "PIN_ENCODER_RIGHT", note: "" },
      { part: "Line sensors", pin: "GP26, GP27, GP28", setting: "LINE_PINS", note: "Analogue outputs, left to right. Power the modules from 3V3(OUT)" },
      { part: "Bumper switch", pin: "GP16", setting: "PIN_BUMPER", note: "Other leg to GND" },
      { part: "Buzzer", pin: "GP17", setting: "PIN_BUZZER", note: "Passive piezo, other leg to GND" },
      { part: "Battery sense", pin: "None", note: "The Pico measures its own supply. Nothing to wire" },
    ],
    transcript: transcript("hello link=1 name=rover-pico fw=1.0.0 caps=led,batt wb=0.13 wr=0.0325 vmax=0.5 rmax=2 wdt=500*37", "T 5120 r=0.431 v=5.02*47", "T 5620 r=0.428 v=5.02*48"),
  },
];

/** Files in the firmware download, as paths from the repository root. Tests are left out. */
export const FIRMWARE_FILES: readonly string[] = [
  "firmware/README.md",
  "firmware/rover-arduino/README.md",
  "firmware/rover-arduino/rover-arduino.ino",
  "firmware/rover-arduino/config.h",
  "firmware/rover-arduino/setpoint_link.h",
  "firmware/rover-esp32/README.md",
  "firmware/rover-esp32/rover-esp32.ino",
  "firmware/rover-esp32/config.h",
  "firmware/rover-esp32/setpoint_link.h",
  "firmware/rover-pico/README.md",
  "firmware/rover-pico/main.py",
  "docs/hardware/protocol.md",
];

export const FIRMWARE_DOWNLOAD = "/hardware/setpoint-firmware.zip";
