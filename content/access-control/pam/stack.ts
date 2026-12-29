/** What PAM does with the lines of a service, as we have tried it on gull with pamtester on 29 December 2026. */
export type Line = { control: string; module: string };
export type Stack = { id: string; label: string; title: string; lines: Line[]; asksRoot?: boolean; comment: Record<"right" | "wrong" | "root", string> };
export type Try = { right: boolean; root: boolean };
export type Result = { state: "yes" | "no" | "passed over" | "not reached"; says: string };

const DENY = { control: "requisite", module: "pam_deny.so" };
const PERMIT = { control: "required", module: "pam_permit.so" };
const UNIX = { control: "[success=1 default=ignore]", module: "pam_unix.so" };

export const STACKS: Stack[] = [
  {
    id: "sudo",
    label: "sudo",
    title: "/etc/pam.d/sudo",
    lines: [UNIX, DENY, PERMIT],
    comment: {
      right: "The right password jumps over the line that always refuses.",
      wrong: "The wrong password does not jump, so it reaches the line that always refuses.",
      root: "",
    },
  },
  {
    id: "su",
    label: "su",
    title: "/etc/pam.d/su",
    lines: [{ control: "sufficient", module: "pam_rootok.so" }, UNIX, DENY, PERMIT],
    asksRoot: true,
    comment: {
      right: "Below the new first line, this is the same list as for sudo.",
      wrong: "Below the new first line, this is the same list as for sudo.",
      root: "This is why root never has to type a password for `su`.",
    },
  },
  {
    id: "deleted",
    label: "One line deleted",
    title: "The list of sudo without pam_deny.so",
    lines: [UNIX, PERMIT],
    comment: {
      right: "The right password jumps over the only line that accepts it. At the end, nobody has said yes.",
      wrong: "The wrong password reaches the line that accepts everybody. This mistake opens the computer for every visitor.",
      root: "",
    },
  },
  {
    id: "typing",
    label: "One letter too many",
    title: "The list of sudo with pam_unixx.so",
    lines: [{ ...UNIX, module: "pam_unixx.so" }, DENY, PERMIT],
    comment: {
      right: "This is the mistake from the beginning of the lesson. Nobody has asked for the password, so the right one does not help.",
      wrong: "This is the mistake from the beginning of the lesson. Nobody has asked for the password.",
      root: "",
    },
  },
];

function ask(module: string, { right, root }: Try): { yes: boolean; says: string } {
  if (module === "pam_unix.so") return { yes: right, says: right ? "It asks for the password, and the password is right." : "It asks for the password, and the password is wrong." };
  if (module === "pam_rootok.so") return { yes: root, says: root ? "The user is root." : "The user is not root." };
  if (module === "pam_deny.so") return { yes: false, says: "This module always says no." };
  if (module === "pam_permit.so") return { yes: true, says: "This module always says yes." };
  return { yes: false, says: "There is no such file, so this counts as a no." };
}

/** Go through the lines as PAM does it. `verdict` is null if no line has decided anything. */
export function walk(lines: Line[], facts: Try): { results: Result[]; accepted: boolean; asked: boolean } {
  const results: Result[] = [];
  let verdict: boolean | null = null;
  let skip = 0;
  let over = false;
  let asked = false;
  for (const { control, module } of lines) {
    if (over) { results.push({ state: "not reached", says: "PAM has already finished." }); continue; }
    if (skip > 0) { skip--; results.push({ state: "passed over", says: "PAM jumps over this line." }); continue; }
    const { yes, says } = ask(module, facts);
    if (module === "pam_unix.so") asked = true;
    let next = "";
    if (control.startsWith("[")) {
      if (yes) { skip = 1; next = "With `success=1`, PAM jumps over one line."; }
      else next = "With `default=ignore`, PAM goes on to the next line.";
    } else if (control === "sufficient") {
      if (yes) { if (verdict !== false) verdict = true; over = true; next = "This is enough, so PAM stops here."; }
      else next = "This does not matter, and PAM goes on.";
    } else if (yes) {
      verdict ??= true;
      next = "PAM remembers the yes.";
    } else {
      verdict = false;
      over = control === "requisite";
      next = over ? "PAM stops here." : "PAM remembers the no, and goes on.";
    }
    results.push({ state: yes ? "yes" : "no", says: `${says} ${next}` });
  }
  return { results, accepted: verdict === true, asked };
}
