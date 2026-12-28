"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { Stage } from "@/components/stage";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { Block, Words } from "./scene";

type Licence = "bsd" | "gpl";
type Use = "keeps" | "sells" | "serves";

/** What the customer ends up with, and the words of the licence that settle it. F-U59, F-G13, F-G14 */
const OUTCOMES: Record<Licence, Record<Use, { program: boolean; source: boolean; rights: boolean; words: string; said: string }>> = {
  bsd: {
    keeps: { program: false, source: false, rights: false, words: "Redistribution and use in source and binary forms, with or without modification, are permitted", said: "The company may use the program and change it. Nobody outside the company gets a copy, so nothing else happens." },
    sells: { program: true, source: false, rights: false, words: "Redistribution and use in source and binary forms, with or without modification, are permitted", said: "The company may sell only the finished program, without the source code, and with its own rules. It only has to include your name and the text of the licence." },
    serves: { program: false, source: false, rights: false, words: "Redistribution and use in source and binary forms, with or without modification, are permitted", said: "The program runs on the computers of the company. The customers use it in their browser and never get a copy." },
  },
  gpl: {
    keeps: { program: false, source: false, rights: false, words: "Activities other than copying, distribution and modification are not covered by this License", said: "The company may change the program for itself and does not have to tell anybody. The conditions only begin when it gives a copy to somebody else." },
    sells: { program: true, source: true, rights: true, words: "to be licensed as a whole at no charge to all third parties under the terms of this License", said: "The whole program must stay under the GPL, and the changes too. Every customer can get the source code, and may give it to other people." },
    serves: { program: false, source: false, rights: false, words: "Activities other than copying, distribution and modification are not covered by this License", said: "The program runs on the computers of the company, and nobody gets a copy. So the GPL does not ask for anything. Later, another licence was written for this case, the Affero GPL." },
  },
};

const LICENCES = [
  { value: "bsd" as const, label: "BSD licence" },
  { value: "gpl" as const, label: "GPL" },
];
const USES = [
  { value: "keeps" as const, label: "keeps it" },
  { value: "sells" as const, label: "sells it" },
  { value: "serves" as const, label: "runs it online" },
];

/** One program, two licences, three things a company may do with it: what reaches the customer. */
export function LicenceScene() {
  const [licence, setLicence] = useState<Licence>("bsd");
  const [use, setUse] = useState<Use>("sells");
  const { program, source, rights, words, said } = OUTCOMES[licence][use];

  return (
    <Stage
      title="What does the customer get?"
      aspect={640 / 224}
      aspectMobile={640 / 224}
      onReset={() => {
        setLicence("bsd");
        setUse("sells");
      }}
      controlColumns={1}
      controls={
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap gap-x-6 gap-y-4">
            <Choice label="You publish your program under">
              <Segmented aria-label="Your licence" value={licence} onChange={setLicence} options={LICENCES} />
            </Choice>
            <Choice label="The company changes the program and">
              <Segmented aria-label="What the company does with the changed program" value={use} onChange={setUse} options={USES} />
            </Choice>
          </div>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-[auto_minmax(0,1fr)]">
            <div>
              <p className="text-sm font-semibold text-ink-3">The customer gets</p>
              <ul className="mt-1.5 flex flex-col gap-1 text-[0.9375rem]">
                <Has yes={program}>the program</Has>
                <Has yes={source}>the source code with the changes</Has>
                <Has yes={rights}>the permission to copy it</Has>
              </ul>
            </div>
            <div className="min-h-52 sm:min-h-44">
              <p className="text-sm font-semibold text-ink-3">What the licence says about it</p>
              <p className="mt-1.5 border-l-4 border-line-strong pl-3 font-mono text-[0.8125rem] leading-relaxed">{words}</p>
              <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-2">{said}</p>
            </div>
          </div>
        </div>
      }
      caption="This scene uses the BSD licence in its form since 1999, and version 2 of the GPL. It shows how these licences are usually understood. It is not legal advice."
    >
      <svg
        viewBox="0 36 640 224"
        className="block size-full"
        role="img"
        aria-label={`You publish a program with its source under the ${licence === "bsd" ? "BSD licence" : "GPL"}. A company changes it and ${{ keeps: "keeps it", sells: "sells it", serves: "runs it online" }[use]}. The customer has ${program ? (source ? "the program and its source with the changes" : "the program without its source") : "no copy"}.`}
      >
        <Belt from={196} to={228} on />
        <Belt from={412} to={444} on={use !== "keeps"} />
        <Place x={16} name="You">
          <Sheet x={30} />
          <Program x={106} />
        </Place>
        <Place x={232} name="A company">
          <Sheet x={246} changed />
          <Program x={322} changed />
        </Place>
        <Place x={448} name="A customer">
          {use === "serves" ? (
            <Screen />
          ) : (
            <>
              {source ? <Sheet x={462} changed /> : <Missing x={462} />}
              {program ? <Program x={538} changed /> : <Missing x={538} w={74} h={62} y={108} />}
            </>
          )}
        </Place>
      </svg>
    </Stage>
  );
}

function Choice({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink-2">{label}</span>
      {children}
    </div>
  );
}

function Has({ yes, children }: { yes: boolean; children: React.ReactNode }) {
  const Icon = yes ? Check : X;
  return (
    <li className={cn("flex items-center gap-2.5", yes ? "font-semibold" : "text-ink-3")}>
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", yes ? "bg-green-soft text-green" : "bg-sunken")}>
        <Icon className="size-3.5" strokeWidth={3} aria-hidden />
      </span>
      <span>
        {!yes && <span className="sr-only">not </span>}
        {children}
      </span>
    </li>
  );
}

function Place({ x, name, children }: { x: number; name: string; children: React.ReactNode }) {
  return (
    <g>
      <Block x={x} y={184} w={176} h={48} r={12} face="var(--mat)" edge="var(--mat-edge)" />
      <Words lines={[name]} x={x + 88} y={209} size={21} fill="var(--ink)" />
      {children}
    </g>
  );
}

/** The source: a sheet of code, with a block of orange lines once the company has been at it. */
function Sheet({ x, changed = false }: { x: number; changed?: boolean }) {
  const lines = [40, 28, 46, 34, 44, 24];
  return (
    <g>
      <Block x={x} y={66} w={66} h={108} r={8} depth={5} shadow={false} face="var(--raised)" edge="var(--line-strong)" />
      {lines.map((w, i) => (
        <rect key={i} x={x + 10} y={80 + i * 15} width={w} height={6} rx={3} fill={changed && (i === 2 || i === 3) ? "var(--orange)" : "var(--line-strong)"} />
      ))}
    </g>
  );
}

/** The program: a closed box. */
function Program({ x, changed = false }: { x: number; changed?: boolean }) {
  return (
    <g>
      <Block x={x} y={108} w={74} h={66} r={12} depth={5} shadow={false} face="var(--accent)" edge="var(--accent-edge)" />
      <path d={`M${x + 20} 130 l12 11 l-12 11 M${x + 38} 153 h16`} fill="none" stroke="var(--on-accent)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      {changed && <rect x={x + 52} y={118} width={12} height={12} rx={4} fill="var(--orange)" />}
    </g>
  );
}

/** Somebody else's program in a browser: what it shows arrives, and the program does not. */
function Screen() {
  return (
    <g>
      <path d="M396 138 H480" stroke="var(--panel-line)" strokeWidth={22} />
      <path d="M396 138 H480" stroke="var(--panel)" strokeWidth={16} />
      {[404, 420, 436, 452].map((x) => (
        <rect key={x} x={x} y={133} width={9} height={10} rx={3} fill="var(--panel-cyan)" />
      ))}
      <Block x={474} y={82} w={126} h={92} r={12} depth={5} shadow={false} face="var(--panel)" edge="var(--panel-line)" />
      {[74, 96, 58].map((w, i) => (
        <rect key={w} x={490} y={102 + i * 20} width={w} height={8} rx={4} fill="var(--panel-cyan)" />
      ))}
    </g>
  );
}

function Missing({ x, y = 66, w = 66, h = 108 }: { x: number; y?: number; w?: number; h?: number }) {
  return <rect x={x + 2} y={y + 2} width={w - 4} height={h - 2} rx={10} fill="none" stroke="var(--line-strong)" strokeWidth={3} strokeDasharray="7 8" strokeLinecap="round" />;
}

function Belt({ from, to, on }: { from: number; to: number; on: boolean }) {
  const mid = (from + to) / 2;
  return <path d={`M${mid - 5} 198 l10 11 l-10 11`} fill="none" stroke={on ? "var(--ink-2)" : "var(--line-strong)"} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" opacity={on ? 1 : 0.45} />;
}
