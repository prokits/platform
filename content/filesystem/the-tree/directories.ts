/** Who writes in a directory. It decides the colour of its folder on the map, and most of the other answers. */
export type Writer = "people" | "packages" | "programs" | "kernel";

export type About = {
  writer: Writer;
  /** What it is for: the sentence that begins with its name. Backticks are set as code. */
  holds: string;
  writes: string;
  restart: string;
  backup: string;
  look: string;
};

const KEPT = "The files are still there";

/** The top level of a Debian machine, in the order the map draws it. */
export const DIRECTORIES: Record<string, About> = {
  etc: {
    writer: "people",
    holds: "contains the settings of the whole computer and of its programs. They are text files.",
    writes: "Administrators. A package puts the first version there.",
    restart: KEPT,
    backup: "Yes. Somebody had to work these settings out.",
    look: "ls /etc/station",
  },
  home: {
    writer: "people",
    holds: "contains one home directory for each user.",
    writes: "Each user, in their own directory",
    restart: KEPT,
    backup: "Yes",
    look: "ls -l /home",
  },
  root: {
    writer: "people",
    holds: "is the home directory of the administrator, whose user name is `root`. It is not the same as the root directory `/`.",
    writes: "The user `root`",
    restart: KEPT,
    backup: "Yes",
    look: "ls /root",
  },
  srv: {
    writer: "people",
    holds: "contains files that this server offers to other computers.",
    writes: "Administrators",
    restart: KEPT,
    backup: "Yes",
    look: "ls /srv/mirror",
  },
  var: {
    writer: "programs",
    holds: "contains what programs write while they run: their data in `/var/lib`, their logs in `/var/log`, and downloads that they can fetch again in `/var/cache`.",
    writes: "Programs, while they run",
    restart: KEPT,
    backup: "`/var/lib` yes, `/var/cache` no",
    look: "ls /var/lib/station",
  },
  usr: {
    writer: "packages",
    holds: "contains the installed programs, their libraries and their manual pages. `/usr/local` is for programs that were installed by hand.",
    writes: "The package manager. Administrators write in `/usr/local`.",
    restart: KEPT,
    backup: "Only `/usr/local`. The rest can be installed again from packages.",
    look: "ls /usr/local/bin",
  },
  boot: {
    writer: "packages",
    holds: "contains the kernel and the other files that the computer needs to start.",
    writes: "The package manager",
    restart: KEPT,
    backup: "No. The files come from packages.",
    look: "ls -lh /boot",
  },
  opt: {
    writer: "packages",
    holds: "contains software that does not come from the distribution. Each program has its own directory. There is none on gull.",
    writes: "The installer of that software",
    restart: KEPT,
    backup: "Only what you could not install again",
    look: "ls -la /opt",
  },
  media: {
    writer: "people",
    holds: "contains the places where USB sticks and other removable disks are mounted.",
    writes: "Whoever mounts a disk",
    restart: KEPT,
    backup: "No. These files are on another disk.",
    look: "ls -la /media",
  },
  mnt: {
    writer: "people",
    holds: "is an empty directory where you can mount a disk for a short time.",
    writes: "Whoever mounts a disk",
    restart: KEPT,
    backup: "No. These files are on another disk.",
    look: "ls -la /mnt",
  },
  "lost+found": {
    writer: "programs",
    holds: "contains parts of files that were found when the disk was repaired and whose names were lost. It is normally empty.",
    writes: "The program `fsck`, when it repairs the disk",
    restart: KEPT,
    backup: "No",
    look: "ls -ld /lost+found",
  },
  dev: {
    writer: "kernel",
    holds: "contains a file for each piece of hardware, for example the disk, the terminal and the weather sensor.",
    writes: "The kernel",
    restart: "The kernel creates it again",
    backup: "No",
    look: "ls -l /dev/ttyS1",
  },
  proc: {
    writer: "kernel",
    holds: "shows information about the running processes and about the kernel. The files are not stored anywhere.",
    writes: "The kernel. It creates the text when you read the file.",
    restart: "The kernel creates it again",
    backup: "No",
    look: "cat /proc/uptime",
  },
  sys: {
    writer: "kernel",
    holds: "shows information about the hardware and its drivers. The files are not stored anywhere.",
    writes: "The kernel. It creates the text when you read the file.",
    restart: "The kernel creates it again",
    backup: "No",
    look: "ls /sys/class/net",
  },
  run: {
    writer: "programs",
    holds: "contains small files that running programs need, for example the number of their process.",
    writes: "Programs, while they run",
    restart: "The files are gone",
    backup: "No",
    look: "ls /run",
  },
  tmp: {
    writer: "programs",
    holds: "contains temporary files.",
    writes: "Every user and every program",
    restart: "The files are gone",
    backup: "No",
    look: "ls -ld /tmp",
  },
};

const UNKNOWN: About = {
  writer: "people",
  holds: "is not one of the usual directories. Somebody created it on this machine.",
  writes: "Probably the person who created it",
  restart: KEPT,
  backup: "Ask the person who created it",
  look: "ls -ld /",
};

export type Entry = { name: string; link: string; type: string };
export type Reading = { cwd: string; entries: Entry[] };

/** What the query below prints: the shell's directory, then name, link target and filesystem type of each directory. */
export function read(text: string): Reading {
  const [cwd, ...fields] = text.split("\0");
  const entries: Entry[] = [];
  for (let i = 0; i + 2 < fields.length; i += 3) entries.push({ name: fields[i], link: fields[i + 1], type: fields[i + 2] });
  const order = Object.keys(DIRECTORIES);
  const place = ({ name }: Entry) => (order.indexOf(name) + 1 || 99);
  return { cwd, entries: entries.sort((a, b) => place(a) - place(b)) };
}

export const about = (name: string): About => DIRECTORIES[name] ?? { ...UNKNOWN, look: `ls -la /${name}` };

/** The name of the top-level directory that holds a path, or "" for the root itself. */
export const top = (path: string) => path.split("/")[1] ?? "";

/**
 * Where the learner's shell is, and what is at the top of the tree. The shell in front on ttyS0 may be one that was
 * started inside another, so ask the terminal which one it is listening to. bash does all of it without starting a
 * program, which keeps it cheap enough to repeat every second.
 */
export const treeQuery = `
read -r at 2>/dev/null < /run/course-shell
[[ $at && -d /proc/$at ]] || { at=$(pgrep -o -t ttyS0 -x bash) && echo "$at" > /run/course-shell; }
read -r line 2>/dev/null < "/proc/$at/stat" && set -- \${line##*) }
read -r front 2>/dev/null < "/proc/$6/comm" && [[ $front == bash ]] && at=$6
cd -P "/proc/$at/cwd" 2>/dev/null && [[ $PWD != /proc/$at/cwd ]] && printf '%s' "$PWD"
printf '\\0'
declare -A types
mapfile -t mounts < /proc/self/mounts
for line in "\${mounts[@]}"; do set -- $line; types[$2]=$3; done
for path in /*; do
  [[ -d $path ]] || continue
  link=
  [[ -L $path ]] && cd -P "$path" && link=$PWD
  printf '%s\\0%s\\0%s\\0' "\${path#/}" "$link" "\${types[$path]:-\${types[/]}}"
done`;

/** What the query says on gull as every learner first meets it. */
export const RECORDED = [
  "/home/learner",
  ...["bin", "/usr/bin", "ext4"],
  ...["boot", "", "ext4"],
  ...["dev", "", "devtmpfs"],
  ...["etc", "", "ext4"],
  ...["home", "", "ext4"],
  ...["lib", "/usr/lib", "ext4"],
  ...["lost+found", "", "ext4"],
  ...["media", "", "ext4"],
  ...["mnt", "", "ext4"],
  ...["opt", "", "ext4"],
  ...["proc", "", "proc"],
  ...["root", "", "ext4"],
  ...["run", "", "tmpfs"],
  ...["sbin", "/usr/sbin", "ext4"],
  ...["srv", "", "ext4"],
  ...["sys", "", "sysfs"],
  ...["tmp", "", "tmpfs"],
  ...["usr", "", "ext4"],
  ...["var", "", "ext4"],
  "",
].join("\0");
