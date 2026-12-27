/** Who writes in a directory. It decides the colour of its folder on the map, and most of the other answers. */
export type Writer = "people" | "packages" | "programs" | "kernel";

export type About = {
  writer: Writer;
  /** What it holds. Backticks are set as code. */
  holds: string;
  writes: string;
  restart: string;
  backup: string;
  look: string;
};

const KEPT = "Kept";

/** The top level of a Debian machine, in the order the map draws it. */
export const DIRECTORIES: Record<string, About> = {
  etc: {
    writer: "people",
    holds: "settings for the whole machine, as text files.",
    writes: "Administrators. A package puts the first version there.",
    restart: KEPT,
    backup: "Yes. Somebody had to work these settings out.",
    look: "ls /etc/station",
  },
  home: {
    writer: "people",
    holds: "one directory for each person with an account.",
    writes: "Each user, in their own",
    restart: KEPT,
    backup: "Yes",
    look: "ls -l /home",
  },
  root: {
    writer: "people",
    holds: "the home directory of the administrator's account, which is called `root`. It is not the root of the tree.",
    writes: "The user `root`",
    restart: KEPT,
    backup: "Yes",
    look: "ls /root",
  },
  srv: {
    writer: "people",
    holds: "files that this machine serves to others.",
    writes: "Administrators",
    restart: KEPT,
    backup: "Yes",
    look: "ls /srv/mirror",
  },
  var: {
    writer: "programs",
    holds: "what programs keep and change: their data in `/var/lib`, logs in `/var/log`, copies they can fetch again in `/var/cache`.",
    writes: "Programs, while they run",
    restart: KEPT,
    backup: "`/var/lib` yes, `/var/cache` no",
    look: "ls /var/lib/station",
  },
  usr: {
    writer: "packages",
    holds: "programs, their libraries and their manual pages. `/usr/local` has the same layout, for what was installed by hand.",
    writes: "The package manager. Administrators in `/usr/local`.",
    restart: KEPT,
    backup: "`/usr/local` only. Packages can be installed again.",
    look: "ls /usr/local/bin",
  },
  boot: {
    writer: "packages",
    holds: "the kernel, and what it needs to start.",
    writes: "The package manager",
    restart: KEPT,
    backup: "No. It comes from a package.",
    look: "ls -lh /boot",
  },
  opt: {
    writer: "packages",
    holds: "software from outside the distribution, each piece in a directory of its own. gull has none.",
    writes: "That software's installer",
    restart: KEPT,
    backup: "Only what you could not install again",
    look: "ls -la /opt",
  },
  media: {
    writer: "people",
    holds: "where USB sticks and other removable disks are attached.",
    writes: "Whoever attaches one",
    restart: KEPT,
    backup: "What you see here would be on another disk",
    look: "ls -la /media",
  },
  mnt: {
    writer: "people",
    holds: "an empty place for attaching a disk by hand for a while.",
    writes: "Whoever attaches one",
    restart: KEPT,
    backup: "What you see here would be on another disk",
    look: "ls -la /mnt",
  },
  "lost+found": {
    writer: "programs",
    holds: "pieces of files that a disk check found and could not put a name to.",
    writes: "`fsck`, when it repairs the disk",
    restart: KEPT,
    backup: "No",
    look: "ls -ld /lost+found",
  },
  dev: {
    writer: "kernel",
    holds: "the hardware, as files: the disk, the terminal, the weather sensor.",
    writes: "The kernel",
    restart: "Made again at every start",
    backup: "No",
    look: "ls -l /dev/ttyS1",
  },
  proc: {
    writer: "kernel",
    holds: "the kernel's answers about running processes and about itself.",
    writes: "Nobody. The kernel makes up the text when you read it.",
    restart: "Made again at every start",
    backup: "No",
    look: "cat /proc/uptime",
  },
  sys: {
    writer: "kernel",
    holds: "the kernel's view of the hardware and its drivers.",
    writes: "Nobody. The kernel makes up the text when you read it.",
    restart: "Made again at every start",
    backup: "No",
    look: "ls /sys/class/net",
  },
  run: {
    writer: "programs",
    holds: "what running programs leave for each other: their process IDs, and sockets to talk through.",
    writes: "Programs, while they run",
    restart: "Gone",
    backup: "No",
    look: "ls /run",
  },
  tmp: {
    writer: "programs",
    holds: "scratch files.",
    writes: "Anybody",
    restart: "Gone",
    backup: "No",
    look: "ls -ld /tmp",
  },
};

const UNKNOWN: About = {
  writer: "people",
  holds: "not one of the usual directories. Somebody made it on this machine.",
  writes: "Whoever made it",
  restart: KEPT,
  backup: "Ask whoever made it",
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
