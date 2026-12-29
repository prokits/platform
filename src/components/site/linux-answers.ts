/**
 * What Debian 13 answered to a few commands on a terminal 33 columns wide, recorded on 26 December 2026. Blank lines
 * at the end are left out.
 */
export const ANSWERS: { command: string; output: string[]; note: string }[] = [
  {
    command: "cal 9 1752",
    output: ["   September 1752", "Su Mo Tu We Th Fr Sa", "       1  2 14 15 16", "17 18 19 20 21 22 23", "24 25 26 27 28 29 30"],
    note: "Eleven days are missing. Britain skipped them in 1752 to change calendars, and this program knows.",
  },
  {
    command: "date -d @0",
    output: ["Thu Jan  1 00:00:00 UTC 1970"],
    note: "Linux counts time in seconds from this moment, the start of 1970. This asks what second zero looks like.",
  },
  {
    command: "ls /",
    output: ["bin   home   opt   sbin  usr", "boot  lib    proc  srv   var", "dev   media  root  sys", "etc   mnt    run   tmp"],
    note: "Every file on the computer hangs from one folder, called /. This lists what is inside it.",
  },
];
