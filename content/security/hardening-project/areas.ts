/** The five areas of the audit, in the order in which the auditor checks them. */
export type AreaName = "station" | "network" | "logins" | "rights" | "evidence";

type AreaText = {
  name: AreaName;
  /** For the middle of a sentence: "checking the logins". */
  short: string;
  /**
   * What the auditor found on 5 January 2027 before anything was changed, one line for each open point. The audit of the
   * untouched server gave exactly these points (lab/test.mjs runs it), so they are the same for every learner.
   */
  start: string[];
};

export const AREAS: AreaText[] = [
  {
    name: "station",
    short: "the access of everybody who needs gull",
    start: ["amara could not restart the collector, and could not read its log."],
  },
  {
    name: "network",
    short: "the network",
    start: [
      "A web server on port 9100 accepted connections from the whole network.",
      "The file `/etc/nftables.conf` did not contain any rules.",
      "The firewall was not active, and it did not start together with gull.",
      "The computer that the attacker used could connect to port 22 and port 9100.",
    ],
  },
  {
    name: "logins",
    short: "the logins",
    start: [
      "The SSH server accepted passwords, including the one that was guessed on 3 January.",
      "Every account with a key in `authorized_keys` could log in.",
      "pat's account was still open.",
      "The accounts of root and pat each accepted a key that nobody at the station uses.",
    ],
  },
  {
    name: "rights",
    short: "the rights",
    start: ["tomas could start a shell as root from inside `less`.", "Every user could change a script that root runs every morning."],
  },
  {
    name: "evidence",
    short: "the evidence and your report",
    start: [
      "The journal of the attack was stored only on gull.",
      "The two unknown keys were stored only on gull.",
      "There was no report for the next administrator.",
    ],
  },
];
