"use client";

import { Stage } from "@/components/stage";
import { Block } from "./history/scene";
import { Gate, useReading } from "./room/shared";
import { directoryQuery } from "./room/queries";

// Recorded on gull after echo hi > report.csv, ln report.csv backup.csv
// and ln -s report.csv latest.csv in ~/links.
const recorded =
  [
    ["report.csv", "2048:36291", "f", 2, 3, 8, "", "f", ""],
    ["latest.csv", "2048:36292", "l", 1, 10, 0, "report.csv", "f", ""],
    ["backup.csv", "2048:36291", "f", 2, 3, 8, "", "f", ""],
  ]
    .flat()
    .join("\0") + "\0";

const types: Record<string, string> = { f: "File", l: "Symbolic link", d: "Directory", b: "Block device", c: "Device", p: "FIFO", s: "Socket" };
type Label = { name: string; holder: string; y: number };
type Card = {
  id: string;
  type: string;
  links: string;
  bytes: string;
  sectors: number;
  path: string;
  broken: boolean;
  labels: Label[];
  y: number;
};

function layout(data: string) {
  const fields = data.split("\0");
  const groups = new Map<string, Card>();
  let count = 0;
  for (let i = 0; i + 8 < fields.length; i += 9) {
    const [name, id, type, links, bytes, sectors, path, target, holder] = fields.slice(i, i + 9);
    if (!holder && ++count > 8) continue;
    if (!groups.has(id))
      groups.set(id, {
        id,
        type: types[type] ?? "Other",
        links,
        bytes,
        sectors: Number(sectors),
        path,
        broken: ["N", "L", "?"].includes(target),
        labels: [],
        y: 0,
      });
    groups.get(id)!.labels.push({ name, holder, y: 0 });
  }
  const cards = [...groups.values()].sort((a, b) => Number(Boolean(a.path)) - Number(Boolean(b.path)));
  let height = 42;
  for (const card of cards) {
    const h = Math.max(121, card.labels.length * 52);
    card.y = height + h / 2;
    card.labels.forEach((label, i) => {
      label.y = card.y + (i - (card.labels.length - 1) / 2) * 52;
    });
    height += h;
  }
  return { cards, height: height + 18, more: count > 8 };
}

const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const move = "motion-safe:transition-transform motion-safe:duration-200";
const printable = (s: string) => JSON.stringify(s).slice(1, -1);
const number = (card: Card) => card.id.split(":")[1];
const links = (card: Card) => card.links + (card.links === "1" ? " link" : " links");

function Blocks({ sectors }: { sectors: number }) {
  return (
    <g transform="translate(292 0)">
      <ellipse cy={19} rx={37} ry={14} fill="var(--scene-shadow)" />
      <path d="M-37 -8v21a37 14 0 0 0 74 0v-21Z" fill="var(--crate-edge)" />
      <ellipse cy={-8} rx={37} ry={16} fill="var(--crate)" />
      {Array.from({ length: 6 }, (_, i) => (
        <rect
          key={i}
          x={-21 + (i % 3) * 15}
          y={-17 + Math.floor(i / 3) * 10}
          width={13}
          height={8}
          rx={2}
          fill={i < Math.ceil(sectors / 8) ? "var(--accent)" : "var(--crate-tape)"}
        />
      ))}
      <text y={47} fill="var(--ink)">
        {sectors ? `${sectors / 2} KiB` : "0 bytes"}
      </text>
    </g>
  );
}

function File({ card }: { card: Card }) {
  const { y, path, broken, labels } = card;
  return (
    <g className={move} style={{ transform: `translateY(${y}px)` }}>
      {!path && (
        <>
          <path d="M210 0q19 17 53 0" stroke="var(--cyan)" fill="none" strokeWidth={4} />
          <Blocks sectors={card.sectors} />
        </>
      )}
      {labels.map(({ name, holder, y: pos }) => (
        <g key={holder || name} className={move} style={{ transform: `translateY(${pos - y}px)` }}>
          <path d={`M103 0 C116 14 113 ${y - pos + 7} 138 ${y - pos - 22}`} fill="none" stroke="var(--cyan)" strokeWidth={4} />
          <Block
            x={13}
            y={holder ? -20 : -15}
            w={95}
            h={holder ? 40 : 30}
            r={7}
            depth={3}
            face={holder ? "var(--accent)" : "var(--raised)"}
            edge={holder ? "var(--accent-edge)" : "var(--line-strong)"}
          >
            <title>{holder || printable(name)}</title>
            <text x={55} y={holder ? -3 : 5} fill={holder ? "var(--on-accent)" : "var(--ink)"} className="font-mono">
              {holder ? short(holder.split(" fd ")[0], 10) : short(printable(name), 10)}
              {holder && (
                <tspan x={55} dy={16}>
                  fd {holder.split(" fd ")[1]}
                </tspan>
              )}
            </text>
            <circle cx={102} r={4} fill="var(--cyan)" />
          </Block>
        </g>
      ))}
      <path d="M142 -45H210L231 -24V39Q231 46 224 46H142Q134 46 134 38V-37Q134 -45 142 -45" fill="var(--scene-shadow)" transform="translate(0 9)" />
      <path
        d="M142 -45H210L231 -24V39Q231 46 224 46H142Q134 46 134 38V-37Q134 -45 142 -45"
        fill={broken ? "color-mix(in srgb, var(--red) 14%, var(--raised))" : "var(--raised)"}
      />
      <path d="M210 -45V-31Q210 -24 217 -24H231Z" fill="var(--mat-edge)" />
      <rect x={129} y={-35} width={78} height={24} rx={5} fill="var(--pad)" />
      <circle cx={138} cy={-22} r={4} fill="var(--crate-edge)" />
      <text x={172} y={-18} fill="var(--ink)" className="font-mono">
        {number(card)}
      </text>
      <text x={182} y={5} fill="var(--ink)">
        {card.type}
      </text>
      <text x={182} y={22} fill="var(--ink)">
        {links(card)}
      </text>
      <text x={182} y={39} fill="var(--ink)">
        {card.bytes} {card.bytes === "1" ? "byte" : "bytes"}
      </text>
      {path && (
        <g fill={broken ? "var(--red)" : "var(--ink)"}>
          <text x={285} y={-4} className="font-mono">
            {short(printable(path), 12)}
          </text>
          <text x={285} y={15}>
            {broken ? "Missing" : "Path"}
          </text>
        </g>
      )}
    </g>
  );
}

export function InodeView({ directory = "/home/learner/links", names, gate = false }: { directory?: string; names?: string[]; gate?: boolean }) {
  const { ref, text } = useReading(directoryQuery, [directory, ...new Set(names)].join("\0") + "\0");
  const { cards, height, more } = layout(text ?? recorded);
  const labels = cards.flatMap((card) => card.labels);
  const linked = cards.some((c) => c.labels.filter((l) => !l.holder).length > 1);
  const hasOpen = labels.some((l) => l.holder);
  return (
    <div ref={ref}>
      {gate && <Gate done={text !== undefined && linked} hint="Give one file two names with ln." />}
      <Stage
        title="Names and inodes"
        aspect="auto"
        status={{ tone: text === undefined ? "ink" : "accent", text: text === undefined ? "Recorded example" : "Live" }}
        caption={
          <>
            <code className="break-all font-mono">{text === undefined ? "/home/learner/links" : directory}</code>
            {cards.some((c) => !c.path) && <span className="mt-1 block">Each blue square stands for 4 kilobytes on the disk. The picture shows six squares at most.</span>}
          </>
        }
        readouts={
          cards.length > 0 && (
            <div className="grid gap-1 px-4 py-3 text-sm" aria-live="polite">
              {more && <strong>Only the first eight names are shown.</strong>}
              {cards.map((card) => (
                <p key={card.id} className="break-words">
                  {card.labels.every((l) => l.holder) ? "" : card.labels.length > 1 ? "The names " : "The name "}
                  {card.labels.map((l, i) => (
                    <span key={l.holder || l.name}>
                      {i > 0 && (i === card.labels.length - 1 ? " and " : ", ")}
                      <code className="whitespace-pre-wrap [overflow-wrap:anywhere]">{l.holder || printable(l.name)}</code>
                    </span>
                  ))}
                  {card.labels.length > 1 ? " lead" : " leads"} to inode {number(card)}.
                  {card.path && (
                    <>
                      {" "}
                      It is a symbolic link that contains the path <code className="[overflow-wrap:anywhere]">{printable(card.path)}</code>.{" "}
                      {card.broken ? "There is no file at this path." : "There is a file at this path."}
                    </>
                  )}
                  {card.links === "0" && " This file has no name any more. It still exists, because a running program has it open."}
                  <span className="sr-only">
                    {" "}
                    {card.type}, {links(card)}, {card.bytes} bytes. {card.sectors / 2} KiB allocated.
                  </span>
                </p>
              ))}
            </div>
          )
        }
      >
        {cards.length ? (
          <svg aria-hidden viewBox={`0 0 340 ${height}`} className="mx-auto w-full max-w-[470px] text-[13px] font-bold" textAnchor="middle">
            <g fill="var(--ink)">
              <text x={60} y={24}>
                {hasOpen ? "References" : "Names"}
              </text>
              <text x={182} y={24}>
                Inodes
              </text>
              <text x={289} y={24}>
                Data
              </text>
            </g>
            <rect x={9} y={37} rx={7} width={49} height={30} fill="var(--crate-edge)" />
            <Block x={9} y={45} w={102} h={height - 69} face="var(--crate)" edge="var(--crate-edge)" r={10} depth={6} />
            {cards.map((c) => (
              <File key={c.id} card={c} />
            ))}
            {cards.map((card) => {
              if (!card.path) return null;
              const target =
                !card.broken &&
                labels.find((l) => !l.holder && (card.path === l.name || card.path === "./" + l.name || card.path === directory + "/" + l.name));
              const end = target ? target.y : card.y - 36;
              if (!target && !card.broken) return null;
              return (
                <g key={card.id}>
                  <path
                    d={`M256 ${card.y - 14} Q240 ${card.y - 57} 204 ${card.y - 57} H125 Q115 ${card.y - 57} 115 ${card.y - 47} V${end} H${target ? 103 : 115}`}
                    fill="none"
                    stroke={card.broken ? "var(--red)" : "var(--violet)"}
                    strokeDasharray="5 4"
                    strokeWidth={3}
                  />
                  {card.broken && <path d={`M109 ${end - 5}l12 12m0 -12l-12 12`} stroke="var(--red)" strokeWidth={3.5} strokeLinecap="round" />}
                </g>
              );
            })}
          </svg>
        ) : (
          <p role="status" className="px-5 py-8 text-sm font-semibold">
            {text === "missing"
              ? "There is no directory here yet. You can create it in the terminal with mkdir."
              : names
                ? "The file is not here yet."
                : "This directory is empty. Create a file in the terminal, and you will see its inode here."}
          </p>
        )}
      </Stage>
    </div>
  );
}
