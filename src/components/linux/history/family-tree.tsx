"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

type System = {
  name: string;
  year: string;
  /** What a program sees in /etc/os-release. */
  id: string;
  like?: string;
  packages: string;
  said: string;
  children?: System[];
};

/**
 * The systems you are likely to meet, under the ones they are made from. Facts: F-D01, F-D02, F-D06, F-D07, F-D11, F-D19 to F-D21,
 * F-D24 to F-D26.
 */
const FAMILIES: { name: string; colour: "blue" | "red" | "green"; systems: System[] }[] = [
  {
    name: "The Debian family",
    colour: "blue",
    systems: [
      {
        name: "Debian",
        year: "1993",
        id: "debian",
        packages: ".deb, with apt",
        said: "It is made by volunteers. The machine in this course uses Debian 13.",
        children: [
          {
            name: "Ubuntu",
            year: "2004",
            id: "ubuntu",
            like: "debian",
            packages: ".deb, with apt",
            said: "The company Canonical takes the packages of Debian and publishes a new version every six months.",
            children: [{ name: "Linux Mint", year: "2006", id: "linuxmint", like: "ubuntu debian", packages: ".deb, with apt", said: "It is Ubuntu with a different desktop, and it is made by volunteers." }],
          },
          { name: "Raspberry Pi OS", year: "2012", id: "raspbian", like: "debian", packages: ".deb, with apt", said: "It is Debian for the Raspberry Pi, a small and cheap computer. Until 2020, it was called Raspbian, and the 32-bit version still has this name in its file." },
          { name: "Devuan", year: "2017", id: "devuan", like: "debian", packages: ".deb, with apt", said: "It is Debian without the program systemd. It was started by people who did not agree when Debian chose systemd in 2014." },
        ],
      },
    ],
  },
  {
    name: "The Red Hat family",
    colour: "red",
    systems: [
      {
        name: "Fedora",
        year: "2003",
        id: "fedora",
        packages: ".rpm, with dnf",
        said: "It is the free system that followed Red Hat Linux. Red Hat tries out new things here first.",
        children: [
          {
            name: "Red Hat Enterprise Linux",
            year: "2002",
            id: "rhel",
            like: "fedora",
            packages: ".rpm, with dnf",
            said: "Companies pay for it each year, and it changes very slowly. The first version was made from Red Hat Linux. Today, it is made from Fedora, with a step in between that is called CentOS Stream.",
            children: [
              { name: "AlmaLinux", year: "2021", id: "almalinux", like: "rhel centos fedora", packages: ".rpm, with dnf", said: "It costs nothing, and every program for RHEL should run on it too. It is one of the two systems that took the place of CentOS." },
              { name: "Rocky Linux", year: "2021", id: "rocky", like: "rhel centos fedora", packages: ".rpm, with dnf", said: "It costs nothing, and it is compiled from the source code of RHEL. It is one of the two systems that took the place of CentOS." },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "On their own",
    colour: "green",
    systems: [
      { name: "Slackware", year: "1993", id: "slackware", packages: "compressed tar archives, with pkgtool", said: "It is the oldest distribution that is still in development. You still have to find out yourself which other packages a program needs." },
      { name: "SUSE and openSUSE", year: "1994", id: "opensuse-leap", like: "suse opensuse", packages: ".rpm, with zypper", said: "It comes from Germany. At first, the company sold a translated Slackware. Later it made its own system, which uses the package format of Red Hat." },
      { name: "Arch Linux", year: "2002", id: "arch", packages: ".pkg.tar.zst, with pacman", said: "It has no version numbers. Whenever you update it, you get the newest version of every program." },
      { name: "Alpine Linux", year: "2005", id: "alpine", packages: ".apk, with apk", said: "It is very small, because it uses smaller programs in place of the ones from GNU. You will often meet it inside containers." },
    ],
  },
];

const COLOURS = {
  blue: { chosen: "bg-accent text-on-accent", soft: "bg-accent-soft text-accent", line: "border-accent" },
  red: { chosen: "bg-red text-bg", soft: "bg-red-soft text-red", line: "border-red" },
  green: { chosen: "bg-green text-bg", soft: "bg-green-soft text-green", line: "border-green" },
} as const;

const all = (systems: System[]): System[] => systems.flatMap((one) => [one, ...all(one.children ?? [])]);

/** The families, to look things up in. What the chosen system says of itself is shown the way a program reads it. */
export function FamilyTree() {
  const [name, setName] = useState("Ubuntu");
  const family = FAMILIES.find(({ systems }) => all(systems).some((one) => one.name === name))!;
  const chosen = all(family.systems).find((one) => one.name === name)!;

  return (
    <figure className="not-prose" aria-label="Families of distributions">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="grid gap-x-8 gap-y-6 px-4 py-5 sm:grid-cols-2 sm:px-7 sm:py-6 lg:grid-cols-3">
          {FAMILIES.map(({ name: title, colour, systems }) => (
            <div key={title}>
              <p className="text-sm font-semibold text-ink-3">{title}</p>
              <Branch systems={systems} colour={colour} chosen={name} choose={setName} top />
            </div>
          ))}
        </div>
        <div className="grid gap-x-8 gap-y-4 border-t-2 border-line px-4 py-5 sm:grid-cols-2 sm:px-7" aria-live="polite">
          <div className="min-h-40 sm:min-h-32">
            <p className="text-[1.0625rem] font-bold">
              {chosen.name} <span className="font-semibold text-ink-3">{chosen.year}</span>
            </p>
            <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink-2 text-pretty">{chosen.said}</p>
            <p className="mt-1.5 text-[0.9375rem] text-ink-2">
              Packages: <span className="font-semibold text-ink">{chosen.packages}</span>
            </p>
          </div>
          <div>
            <p className="font-mono text-sm font-semibold text-ink-3">/etc/os-release</p>
            <pre className="mt-1.5 min-h-19 rounded-lg bg-sunken px-4 py-3 font-mono text-sm leading-relaxed">
              {`ID=${chosen.id}`}
              {"\n"}
              {chosen.like ? `ID_LIKE=${chosen.like.includes(" ") ? `"${chosen.like}"` : chosen.like}` : <span className="text-ink-3">no ID_LIKE line</span>}
            </pre>
          </div>
        </div>
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">Click on a system to read more about it. The lines on the right are from its own file. The tree shows from which other system each one is made today. There are hundreds more.</figcaption>
    </figure>
  );
}

function Branch({ systems, colour, chosen, choose, top = false }: { systems: System[]; colour: keyof typeof COLOURS; chosen: string; choose: (name: string) => void; top?: boolean }) {
  return (
    <ul className={cn("mt-2 flex flex-col gap-2", !top && cn("ml-4 border-l-4 pl-3", COLOURS[colour].line))}>
      {systems.map((one) => (
        <li key={one.name}>
          <button
            type="button"
            aria-pressed={one.name === chosen}
            onClick={() => choose(one.name)}
            className={cn("flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-1.5 text-left text-[0.9375rem] font-bold leading-tight transition-[background-color,color,opacity] duration-150", one.name === chosen ? COLOURS[colour].chosen : cn(COLOURS[colour].soft, "hover:opacity-80"))}
          >
            {one.name}
            <span className="tabular ml-auto text-sm font-semibold">{one.year}</span>
          </button>
          {one.children && <Branch systems={one.children} colour={colour} chosen={chosen} choose={choose} />}
        </li>
      ))}
    </ul>
  );
}
