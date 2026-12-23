#!/usr/bin/env node
/**
 * Drives the /hardware page in a real browser, against the running dev server.
 *
 *   node scripts/test-hardware-page.mjs [--headed] [--shots]
 *
 * It connects the virtual rover, drives it with the jog pad by keyboard and by pointer, and checks that
 * the telemetry on the page moves, that letting go stops the robot, that Stop latches, and that a lost
 * connection is reported and can be recovered. Then it loads the page as a browser without Web Serial
 * and checks that the page says what to use instead.
 *
 * Web Serial and Web Bluetooth themselves need a person and a device, so they are not exercised here.
 * --shots saves screenshots of each state to .shots/hardware-*.png.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.env.SHOT_BASE ?? "http://localhost:3210";
const headed = process.argv.includes("--headed");
const shots = process.argv.includes("--shots");
if (shots) mkdirSync(".shots", { recursive: true });

let failed = 0;
let passed = 0;
function check(condition, what, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ok    ${what}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${what}${detail ? `\n        ${detail}` : ""}`);
  }
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The shared connection, read straight from the page. */
const peek = (page) =>
  page.evaluate(() => {
    const store = globalThis.__setpointDeviceStore;
    const t = store.link.telemetry;
    const pose = store.virtual ? store.virtual.pose() : null;
    return {
      state: store.link.status.state,
      holding: store.link.status.holding,
      stopped: store.link.status.stopped,
      command: store.link.command,
      range: t ? t.range : null,
      encoders: t ? t.encoders : null,
      seq: t ? t.seq : 0,
      pose,
    };
  });

async function shot(page, name) {
  if (!shots) return;
  // Let a menu finish fading in before the picture.
  await sleep(350);
  await page.screenshot({ path: `.shots/hardware-${name}.png` });
}

const browser = await chromium.launch({ headless: !headed });

/* ------------------------- 1. drive the virtual rover ------------------------ */

{
  console.log("Virtual rover, desktop");
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console error: ${message.text()}`);
  });

  await page.goto(`${base}/hardware`, { waitUntil: "networkidle" });
  check((await page.getByRole("heading", { level: 1 }).innerText()).length > 0, "the page loads with a title");
  for (const title of ["What you need", "Wire it and flash the firmware", "Connect", "Test drive", "When it does not work"]) {
    check((await page.getByRole("heading", { level: 2, name: title }).count()) === 1, `section: ${title}`);
  }

  const panel = page.getByRole("region", { name: "Robot control panel" });
  check(await panel.getByText("No robot connected").isVisible(), "the panel starts with nothing connected");
  const liveRange = page.getByRole("region", { name: "Range sensor, live" });
  const liveLine = page.getByRole("region", { name: "Line sensors, live" });
  const liveEncoders = page.getByRole("region", { name: "Wheel encoders, live" });
  for (const widget of [liveRange, liveLine, liveEncoders]) {
    check((await widget.getByText("Connect a robot to see this live.").isVisible()) && (await widget.getByRole("button", { name: "Connect robot" }).isVisible()), `lesson widget is quiet with a connect button: ${await widget.getAttribute("aria-label")}`);
  }

  // The connect menu offers every way in.
  await page.getByRole("button", { name: "Connect robot" }).first().click();
  const menu = page.getByRole("dialog", { name: "Connect a robot" });
  await menu.waitFor();
  for (const choice of ["USB cable", "Bluetooth", "Wi-Fi or network", "Virtual rover"]) {
    check(await menu.getByRole("button", { name: new RegExp(`^${choice}`) }).isVisible(), `menu offers: ${choice}`);
  }
  await shot(page, "menu");
  await menu.getByRole("button", { name: /^Wi-Fi or network/ }).click();
  await menu.getByLabel("Robot address").fill("ftp://nowhere");
  await menu.getByRole("button", { name: "Connect", exact: true }).click();
  check(await menu.getByRole("alert").isVisible(), "a bad network address is explained, not sent");
  await menu.getByRole("button", { name: "Back" }).click();
  await page.keyboard.press("Escape");
  check((await menu.count()) === 0, "Escape closes the menu");

  // Connect the virtual rover from the panel.
  await panel.getByRole("button", { name: "Try the virtual rover" }).click();
  await panel.getByRole("button", { name: "Stop", exact: true }).waitFor({ timeout: 8000 });
  check((await peek(page)).state === "connected", "the virtual rover connects");
  await page.waitForFunction(() => (globalThis.__setpointDeviceStore.link.telemetry?.seq ?? 0) > 5, null, { timeout: 5000 });
  const before = await peek(page);
  check(before.range !== null && before.range > 0.2 && before.range < 2, "telemetry arrives with a believable range", JSON.stringify(before));
  check(await panel.getByText("Range, straight ahead").isVisible(), "the panel shows the range reading");
  check(await panel.getByRole("img", { name: /virtual rover in its room/ }).isVisible(), "the virtual room is drawn");
  await shot(page, "connected");
  check(/\d\.\d\d/.test(await liveRange.innerText()) && !(await liveRange.getByText("Connect a robot").count()), "the range widget goes live", await liveRange.innerText());
  check((await liveLine.getByRole("img", { name: /Line sensors, left to right/ }).count()) === 1, "the line widget goes live");
  check(/ticks/.test(await liveEncoders.innerText()), "the encoder widget goes live");
  await liveRange.scrollIntoViewIfNeeded();
  await shot(page, "widgets");

  // Keyboard: hold W. The dead-man control drives only while the key is down.
  const pad = panel.getByRole("application", { name: "Drive the robot" });
  await pad.scrollIntoViewIfNeeded();
  await pad.focus();
  await page.keyboard.down("w");
  await sleep(1200);
  const driving = await peek(page);
  check(driving.holding, "holding W takes hold of the link");
  check(driving.command.left > 0.4 && driving.command.right > 0.4, "holding W commands both wheels forwards", JSON.stringify(driving.command));
  check(driving.encoders[0] > before.encoders[0] + 50 && driving.encoders[1] > before.encoders[1] + 50, "the encoder counts climb", `${before.encoders} -> ${driving.encoders}`);
  check(driving.pose.x > before.pose.x + 0.1, "the rover moves forwards in its room", `${before.pose.x.toFixed(3)} -> ${driving.pose.x.toFixed(3)}`);
  check(driving.range < before.range - 0.1, "the range reading falls as it nears the wall", `${before.range} -> ${driving.range}`);
  check(await panel.getByText("50%").first().isVisible(), "the wheel command shows on the panel");
  await shot(page, "driving");
  await page.keyboard.up("w");
  await sleep(700);
  const released = await peek(page);
  check(released.command.left === 0 && released.command.right === 0 && !released.holding, "letting go stops the command and releases the link");
  await sleep(400);
  const settled = await peek(page);
  check(Math.abs(settled.encoders[0] - released.encoders[0]) <= 2, "the wheels are still after letting go", `${released.encoders} -> ${settled.encoders}`);

  // Turning: hold D, the rover rotates clockwise.
  await page.keyboard.down("d");
  await sleep(600);
  const turning = await peek(page);
  check(turning.command.left > 0 && turning.command.right < 0, "holding D turns on the spot, clockwise", JSON.stringify(turning.command));
  await page.keyboard.up("d");
  await sleep(300);
  check((await peek(page)).pose.theta < settled.pose.theta - 0.1, "the heading changes");

  // Losing focus is letting go.
  await pad.focus();
  await page.keyboard.down("s");
  await sleep(250);
  check((await peek(page)).command.left < 0, "holding S reverses");
  await page.keyboard.press("Tab");
  await sleep(250);
  check((await peek(page)).command.left === 0, "moving focus away from the pad stops the robot");
  await page.keyboard.up("s");

  // Pointer: drag the knob, then press Stop while still dragging.
  const box = await pad.boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy - box.height * 0.3, { steps: 5 });
  await sleep(300);
  const dragged = await peek(page);
  check(dragged.command.left > 0.3 && dragged.command.right > 0.3 && dragged.holding, "dragging the knob up drives forwards", JSON.stringify(dragged.command));
  await page.evaluate(() => globalThis.__setpointDeviceStore.link.emergencyStop());
  await page.mouse.move(cx + 10, cy - box.height * 0.3, { steps: 3 });
  await sleep(250);
  const stopped = await peek(page);
  check(stopped.stopped && stopped.command.left === 0 && stopped.command.right === 0, "an emergency stop wins over a finger that is still down", JSON.stringify(stopped));
  check(await panel.getByText("Stopped.").isVisible(), "the panel says it is stopped");
  await shot(page, "stopped");
  await page.mouse.up();
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy - box.height * 0.2, { steps: 3 });
  await sleep(250);
  const again = await peek(page);
  check(!again.stopped && again.command.left > 0, "pressing the pad again re-arms it");
  await page.mouse.up();
  await sleep(250);
  check((await peek(page)).command.left === 0, "releasing the pointer stops the robot");

  // The Stop button itself.
  await pad.focus();
  await page.keyboard.down("w");
  await sleep(200);
  await panel.getByRole("button", { name: "Stop", exact: true }).click();
  await sleep(200);
  check((await peek(page)).stopped, "the Stop button latches a stop");
  await page.keyboard.up("w");

  // What is on the wire.
  await panel.getByRole("switch", { name: "Show what is on the wire" }).click();
  const wire = panel.getByRole("list", { name: /Lines on the wire/ });
  await wire.waitFor();
  await sleep(300);
  check(/T \d+ r=/.test(await wire.innerText()), "the wire view shows telemetry lines");
  await shot(page, "wire");

  // Scrolled away from the panel, a Stop still floats on screen.
  await page.evaluate(() => window.scrollTo(0, 0));
  const floating = page.getByRole("button", { name: "Stop robot" });
  await floating.waitFor({ timeout: 3000 }).catch(() => undefined);
  check(await floating.isVisible(), "a Stop button floats on screen when the panel is out of sight");
  await shot(page, "floating-stop");

  // The hero button now shows the robot and its details.
  await page.getByRole("button", { name: /Virtual rover, connected/ }).first().click();
  const details = page.getByRole("dialog", { name: "Connected robot" });
  await details.waitFor();
  check(/Range sensor, encoders, 4 line sensors/.test(await details.innerText()), "the connected menu lists the robot's parts", await details.innerText());
  await shot(page, "details");
  await page.keyboard.press("Escape");

  // Pull the plug.
  await page.evaluate(() => globalThis.__setpointDeviceStore.virtual.unplug());
  await panel.getByRole("button", { name: "Reconnect" }).waitFor({ timeout: 3000 });
  check(await panel.getByText("The connection to the robot dropped").isVisible(), "the panel says the connection dropped");
  check((await peek(page)).state === "lost", "a dropped connection is reported as lost");
  await panel.scrollIntoViewIfNeeded();
  await shot(page, "lost");
  await panel.getByRole("button", { name: "Reconnect" }).click();
  await panel.getByRole("button", { name: "Stop", exact: true }).waitFor({ timeout: 8000 });
  check((await peek(page)).state === "connected", "Reconnect brings it back");

  await panel.getByRole("button", { name: "Disconnect" }).click();
  await panel.getByText("No robot connected").waitFor({ timeout: 3000 });
  check((await peek(page)).state === "idle", "Disconnect returns to idle");

  const download = await page.request.get(`${base}/hardware/setpoint-firmware.zip`);
  const bytes = await download.body();
  check(download.status() === 200 && download.headers()["content-type"] === "application/zip" && bytes[0] === 0x50 && bytes[1] === 0x4b, "the firmware download is a zip", `${download.status()} ${download.headers()["content-type"]}`);

  check(problems.length === 0, "no page errors or console errors", problems.join("\n        "));
  await context.close();
}

/* ------------------------------ 2. on a phone -------------------------------- */

{
  console.log("Virtual rover, phone");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(`${base}/hardware`, { waitUntil: "networkidle" });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(overflow <= 0, "the page does not scroll sideways at 390 px", `overflow ${overflow}px`);
  const panel = page.getByRole("region", { name: "Robot control panel" });
  await panel.getByRole("button", { name: "Try the virtual rover" }).tap();
  await panel.getByRole("button", { name: "Stop", exact: true }).waitFor({ timeout: 8000 });
  const pad = panel.getByRole("application", { name: "Drive the robot" });
  await pad.scrollIntoViewIfNeeded();
  const box = await pad.boundingBox();
  const start = await peek(page);
  // A finger on the pad, pushed forwards and held.
  const client = await context.newCDPSession(page);
  const touch = (type, x, y) => client.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  await touch("touchStart", box.x + box.width / 2, box.y + box.height / 2);
  await touch("touchMove", box.x + box.width / 2, box.y + box.height * 0.2);
  await sleep(800);
  const held = await peek(page);
  check(held.command.left > 0.3 && held.pose.x > start.pose.x + 0.05, "a finger on the pad drives the rover", JSON.stringify(held.command));
  await touch("touchEnd", 0, 0);
  await sleep(300);
  check((await peek(page)).command.left === 0, "lifting the finger stops it");
  check((await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, "the connected panel fits at 390 px");
  await context.close();
}

/* ---------------------- 3. a browser without Web Serial ---------------------- */

{
  console.log("Browser without Web Serial (pretending to be Safari)");
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  });
  await context.addInitScript(() => {
    delete Navigator.prototype.serial;
    delete Navigator.prototype.bluetooth;
  });
  const page = await context.newPage();
  await page.goto(`${base}/hardware`, { waitUntil: "networkidle" });
  const notice = page.getByText("Safari cannot talk to a robot over USB");
  await notice.waitFor({ timeout: 5000 }).catch(() => undefined);
  check(await notice.isVisible(), "the page says Safari cannot reach a USB robot");
  check(await page.getByText(/Open this page in Chrome or Edge on this computer/).isVisible(), "and says exactly what to use instead");
  await notice.scrollIntoViewIfNeeded();
  await shot(page, "unsupported-notice");
  check((await peek(page)).state === "unsupported", "the link reports this browser as unsupported");
  await page.getByRole("button", { name: "Connect robot" }).first().click();
  const menu = page.getByRole("dialog", { name: "Connect a robot" });
  await menu.waitFor();
  check((await menu.getByRole("button", { name: /^USB cable/ }).getAttribute("aria-disabled")) === "true", "USB is marked unavailable in the menu");
  check(/Needs Chrome or Edge/.test(await menu.innerText()), "with the reason next to it");
  await shot(page, "unsupported-menu");
  await menu.getByRole("button", { name: /^Virtual rover/ }).click();
  const panel = page.getByRole("region", { name: "Robot control panel" });
  await panel.getByRole("button", { name: "Stop", exact: true }).waitFor({ timeout: 8000 });
  check((await peek(page)).state === "connected", "the virtual rover still works there");
  await context.close();
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
