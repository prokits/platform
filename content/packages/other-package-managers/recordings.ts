/*
 * What dnf, rpm, apk and pacman printed on 27 December 2026 in the official images of Fedora 45, Alpine 3.25 and Arch, as
 * docs/curriculum/linux/captures/package-managers.txt has it. "[...]" stands for lines left out, and nothing else is changed.
 * Debian's side is from gull, with apt 3.0.4.
 */
export type Job = "search" | "install" | "owner" | "files" | "remove" | "upgrade";
export type FamilyId = "debian" | "redhat" | "alpine" | "arch";

export const jobs: { id: Job; label: string }[] = [
  { id: "search", label: "Find a package" },
  { id: "install", label: "Install a package" },
  { id: "owner", label: "Find the package of a file" },
  { id: "files", label: "List the files of a package" },
  { id: "remove", label: "Remove a package" },
  { id: "upgrade", label: "Update everything" },
];

type Entry = { command: string; output: string; note?: string };
export type Family = { id: FamilyId; label: string; tools: string; where: string; grammar: string; jobs: Record<Job, Entry> };

export const families: Family[] = [
  {
    id: "debian",
    label: "Debian",
    tools: "apt, dpkg",
    where: "gull, Debian 13",
    grammar: "`apt` finds and installs packages. `dpkg` answers questions about the packages that are installed.",
    jobs: {
      search: {
        command: "apt search NAME",
        output: `learner@gull:~$ apt search jq
jq/course 1.7.1-6+deb13u4 i386 [upgradable from: 1.7.1-6+deb13u3]
  lightweight and flexible command-line JSON processor

libjq1/course 1.7.1-6+deb13u4 i386 [upgradable from: 1.7.1-6+deb13u3]
  lightweight and flexible command-line JSON processor - shared library`,
      },
      install: {
        command: "apt install NAME",
        output: `learner@gull:~$ sudo apt install nginx
Installing:
  nginx

Installing dependencies:
  nginx-common
[...]
Continue? [Y/n]`,
      },
      owner: {
        command: "dpkg -S FILE",
        output: `learner@gull:~$ dpkg -S /usr/bin/jq
jq: /usr/bin/jq`,
      },
      files: {
        command: "dpkg -L NAME",
        output: `learner@gull:~$ dpkg -L jq
[...]
/usr/bin/jq
[...]
/usr/share/doc/jq/changelog.gz
/usr/share/doc/jq/copyright
[...]
/usr/share/man/man1/jq.1.gz`,
      },
      remove: {
        command: "apt remove NAME",
        note: "The two libraries that jq needed stay on the computer. `apt autoremove` removes them.",
        output: `learner@gull:~$ sudo apt remove jq
The following packages were automatically installed and are no longer required:
  libjq1  libonig5
Use 'sudo apt autoremove' to remove them.

REMOVING:
  jq
[...]
Continue? [Y/n]`,
      },
      upgrade: {
        command: "apt update && apt upgrade",
        output: `learner@gull:~$ sudo apt upgrade
Upgrading:
  curl  libcurl4t64  libssl3t64      openssh-server       openssl  tzdata
  jq    libjq1       openssh-client  openssh-sftp-server  sudo

Summary:
  Upgrading: 11, Installing: 0, Removing: 0, Not Upgrading: 0
[...]`,
      },
    },
  },
  {
    id: "redhat",
    label: "Red Hat",
    tools: "dnf, rpm",
    where: "Fedora 45",
    grammar: "`dnf` finds and installs packages, like `apt`. `rpm` answers questions about the packages that are installed, like `dpkg`.",
    jobs: {
      search: {
        command: "dnf search NAME",
        output: `# dnf -q search oniguruma
Matched fields: name (exact)
 oniguruma.i686	Regular expressions library
 oniguruma.x86_64	Regular expressions library
Matched fields: name, summary
 oniguruma-devel.i686	Development files for oniguruma
 oniguruma-devel.x86_64	Development files for oniguruma
[...]`,
      },
      install: {
        command: "dnf install NAME",
        note: "`-y` answers yes to all questions.",
        output: `# dnf -y install jq
[...]
Installing:
 jq        x86_64 0:1.8.2-5.fc45  fedora     472.4 KiB
Installing dependencies:
 oniguruma x86_64 0:6.9.10-5.fc45 fedora     771.0 KiB
[...]
Complete!`,
      },
      owner: {
        command: "rpm -qf FILE",
        output: `# rpm -qf /usr/bin/jq
jq-1.8.2-5.fc45.x86_64`,
      },
      files: {
        command: "rpm -ql NAME",
        output: `# rpm -ql jq
/usr/bin/jq
[...]
/usr/lib64/libjq.so.1
/usr/lib64/libjq.so.1.0.4
/usr/share/doc/jq
[...]
/usr/share/licenses/jq/COPYING
/usr/share/man/man1/jq.1.gz`,
      },
      remove: {
        command: "dnf remove NAME",
        output: `# dnf -y remove jq
[...]
Removing:
 jq        x86_64 0:1.8.2-5.fc45  fedora     472.4 KiB
Removing unused dependencies:
 oniguruma x86_64 0:6.9.10-5.fc45 fedora     771.0 KiB
[...]
Complete!`,
      },
      upgrade: {
        command: "dnf upgrade",
        note: "This recording only shows for which of two packages there is a newer version.",
        output: `# dnf -q check-upgrade openssl-libs curl
Upgrades
curl.x86_64         8.21.0-13.fc45 updates
openssl-libs.x86_64 1:4.0.4-1.fc45 updates`,
      },
    },
  },
  {
    id: "alpine",
    label: "Alpine",
    tools: "apk",
    where: "Alpine 3.25",
    grammar: "There is only one program, `apk`, for everything. It does not ask you before it starts.",
    jobs: {
      search: {
        command: "apk search NAME",
        note: "With `-e`, it finds only packages with exactly this name.",
        output: `# apk search -e jq
jq-1.8.2-r0`,
      },
      install: {
        command: "apk add NAME",
        output: `# apk add jq
(1/2) Installing oniguruma (6.9.10-r0)
(2/2) Installing jq (1.8.2-r0)
Executing busybox-1.38.0-r9.trigger
OK: 9135 KiB in 18 packages`,
      },
      owner: {
        command: "apk info -W FILE",
        output: `# apk info -W /usr/bin/jq
/usr/bin/jq is owned by jq-1.8.2-r0`,
      },
      files: {
        command: "apk info -L NAME",
        output: `# apk info -L jq
jq-1.8.2-r0 contains:
usr/bin/jq
usr/lib/libjq.so.1
usr/lib/libjq.so.1.0.4`,
      },
      remove: {
        command: "apk del NAME",
        output: `# apk del jq
(1/2) Purging jq (1.8.2-r0)
(2/2) Purging oniguruma (6.9.10-r0)
Executing busybox-1.38.0-r13.trigger
OK: 8248 KiB in 16 packages`,
      },
      upgrade: {
        command: "apk update && apk upgrade",
        output: `# time apk upgrade
Preupgrading:
(1/2) Upgrading libapk (3.0.12-r0 -> 3.0.15-r0)
(2/2) Upgrading apk-tools (3.0.12-r0 -> 3.0.15-r0)
[...]
(1/3) Upgrading busybox (1.38.0-r9 -> 1.38.0-r13)
[...]
OK: 9139 KiB in 18 packages
real	0m 0.59s
[...]`,
      },
    },
  },
  {
    id: "arch",
    label: "Arch",
    tools: "pacman",
    where: "Arch",
    grammar: "The capital letter says what you want to work with: `-S` the packages in the source, `-Q` the installed ones, and `-R` removes. The small letters say what to do: `s` searches, `o` finds the owner of a file, and `l` lists files.",
    jobs: {
      search: {
        command: "pacman -Ss NAME",
        output: `# pacman -Ss '^jq$'
extra/jq 1.8.2-1
    Command-line JSON processor`,
      },
      install: {
        command: "pacman -S NAME",
        note: "`--noconfirm` answers yes to all questions.",
        output: `# pacman -S --noconfirm jq
[...]
Package (2)      New Version  Net Change  Download Size

extra/oniguruma  6.9.10-3       0.87 MiB       0.22 MiB
extra/jq         1.8.2-1        0.47 MiB       0.20 MiB
[...]
installing oniguruma...
installing jq...
[...]`,
      },
      owner: {
        command: "pacman -Qo FILE",
        output: `# pacman -Qo /usr/bin/jq
/usr/bin/jq is owned by jq 1.8.2-1`,
      },
      files: {
        command: "pacman -Ql NAME",
        output: `# pacman -Ql jq
[...]
jq /usr/bin/jq
[...]
jq /usr/include/jq.h
[...]
jq /usr/lib/libjq.so.1.0.4
[...]
jq /usr/share/man/man1/jq.1.gz`,
      },
      remove: {
        command: "pacman -Rs NAME",
        note: "The `s` also removes the library oniguruma, which only jq needed.",
        output: `# pacman -Rs --noconfirm jq
[...]
oniguruma    6.9.10-3      -0.87 MiB
jq           1.8.2-1       -0.47 MiB
[...]
removing jq...
removing oniguruma...
[...]`,
      },
      upgrade: {
        command: "pacman -Syu",
        note: "The output is very long, so this recording shows only the last lines.",
        output: `# pacman -Syu --noconfirm > /tmp/up.log 2>&1; grep -E '^Packages|^Total|^Net' /tmp/up.log | cut -c1-150; tail -3 /tmp/up.log
Total Download Size:    24.23 MiB
Total Installed Size:  107.89 MiB
Net Upgrade Size:        2.39 MiB
[...]`,
      },
    },
  },
];

/** The lines for which the learner has to find the family. All of them can be found in the table above. */
export const lines: { text: string; from: FamilyId; why: string }[] = [
  {
    text: "/usr/bin/jq is owned by jq-1.8.2-r0",
    from: "alpine",
    why: "This is Alpine, with the command `apk info -W`. You can see it at the end of the version: Alpine writes `r0`, `r1` and so on for its own packages of one version.",
  },
  {
    text: "jq-1.8.2-5.fc45.x86_64",
    from: "redhat",
    why: "This is Red Hat, with the command `rpm -qf`. The version also contains the release for which the package was made, `fc45` for Fedora 45, and the type of processor.",
  },
  {
    text: "/usr/bin/jq is owned by jq 1.8.2-1",
    from: "arch",
    why: "This is Arch, with the command `pacman -Qo`. The sentence is nearly the same as in Alpine. But there is a space between the name and the version, and there is no `r`.",
  },
  {
    text: `The following packages were automatically installed and are no longer required:
  libjq1  libonig5`,
    from: "debian",
    why: "This is Debian, with the command `apt remove`. In the other three families, the library was removed together with jq. `apt` only tells you that it is not needed any more.",
  },
];

/** Two things that only one of them has. */
export const others = {
  undo: `# dnf -y remove jq
[...]
Removing:
 jq        x86_64 0:1.8.2-5.fc45  fedora     472.4 KiB
Removing unused dependencies:
 oniguruma x86_64 0:6.9.10-5.fc45 fedora     771.0 KiB
[...]
# dnf -y history undo last
[...]
Installing:
 jq        x86_64 0:1.8.2-5.fc45  fedora     472.4 KiB
Installing dependencies:
 oniguruma x86_64 0:6.9.10-5.fc45 fedora     771.0 KiB
[...]`,
  world: `# cat /etc/apk/world
alpine-baselayout
alpine-keys
alpine-release
apk-tools
busybox
jq
musl-utils`,
};
