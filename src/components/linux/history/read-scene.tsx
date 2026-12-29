import type { ReactNode } from "react";
import { Block, Disk, Process, Slab, Words } from "./scene";

/** The functions a read of a file runs through in 0.01, outermost first. F-L36, F-L44 */
const CALLS = ["system_call", "sys_read", "file_read", "bread", "hd.c"];

/** One read() in the two designs of 1992: a chain of function calls inside one kernel, and messages between processes. */
export function ReadScene() {
  return (
    <figure className="not-prose">
      <div className="grid gap-0.5 overflow-hidden rounded-xl border-2 border-line bg-line sm:grid-cols-2">
        <Side
          title="Linux 0.01"
          picture={<LinuxPicture />}
          steps={[
            <>
              Your program wants to read a file. The system call <Code>read</Code> has the number 3, so it hands over this number, and the kernel takes over.
            </>,
            <>
              The function <Code>system_call</Code> looks into the table and calls <Code>sys_read</Code>. This function calls <Code>file_read</Code>.
            </>,
            <>
              <Code>bread</Code> looks if this part of the file is already in the memory. If it is not, it calls the driver of the disk, <Code>hd.c</Code>.
            </>,
            <>Each function gives its result back to the function that has called it. At the end, your program has the data.</>,
          ]}
        />
        <Side
          title="MINIX"
          picture={<MinixPicture />}
          steps={[
            <>Your program sends a message to the file system: please read this file.</>,
            <>The file system is a separate process. It sends a message to the driver of the disk: please get this part of the disk.</>,
            <>The driver is a process too, but it is inside the kernel. When it has the data, it sends an answer to the file system.</>,
            <>The file system sends an answer to your program. Now your program can continue.</>,
          ]}
        />
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">
        A program reads a part of a file that is not in the memory yet. In Linux, all the functions are inside one big program. In MINIX, every step is a message to another process. The memory manager is also a separate process there, but it is not needed for reading.
      </figcaption>
    </figure>
  );
}

function Code({ children }: { children: ReactNode }) {
  return <code className="font-mono text-[0.92em] text-ink">{children}</code>;
}

function Side({ title, picture, steps }: { title: string; picture: ReactNode; steps: ReactNode[] }) {
  return (
    <div className="bg-surface">
      <p className="border-b-2 border-line px-5 py-2.5 text-sm font-bold text-ink-2">{title}</p>
      <div className="bg-stage">{picture}</div>
      <ol className="flex flex-col gap-2.5 border-t-2 border-line px-5 py-5 text-[0.9375rem] leading-relaxed text-ink-2">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span className="tabular w-3 shrink-0 font-bold text-ink">{i + 1}</span>
            <span className="min-w-0">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function LinuxPicture() {
  const top = 148;
  return (
    <svg viewBox="0 0 400 448" className="block w-full" role="img" aria-label="One block, your program, stands on a large kernel. Inside the kernel five functions go down like stairs, each called by the one above, to a disk beneath.">
      <Slab x={20} y={top} w={360} h={222} />
      <Process x={40} y={48} w={150} h={82} tone="studied" name={["Your", "program"]} />
      <Words lines={["The kernel"]} x={360} y={top + 26} size={17} fill="var(--mat)" anchor="end" />
      {CALLS.map((name, i) => {
        const x = 40 + i * 42;
        const y = top + 16 + i * 40;
        return (
          <g key={name}>
            <Block x={x} y={y} w={144} h={30} r={8} depth={5} shadow={false} face="var(--panel)" edge="var(--panel-line)" />
            <Words lines={[name]} x={x + 34} y={y + 15.5} size={15} fill="var(--panel-ink)" mono anchor="start" weight={500} />
            <circle cx={x + 18} cy={y + 15} r={7} fill="var(--orange)" />
          </g>
        );
      })}
      <Disk x={222} y={372} w={118} />
    </svg>
  );
}

function MinixPicture() {
  const top = 218;
  return (
    <svg viewBox="0 0 400 448" className="block w-full" role="img" aria-label="Three processes stand on a small kernel: your program, the file system and the memory manager. The disk driver is a process inside the kernel. Four numbered parcels travel between your program, the file system and the driver.">
      <Slab x={20} y={top} w={360} h={152} />
      {/* The tracks the messages travel on. */}
      <rect x={120} y={112} width={70} height={46} rx={8} fill="var(--mat-edge)" />
      <rect x={176} y={190} width={90} height={92} rx={8} fill="var(--mat-edge)" />
      <Process x={24} y={92} w={104} h={104} tone="studied" name={["Your", "program"]} />
      <Process x={172} y={92} w={98} h={104} tone="other" name={["File", "system"]} />
      <Process x={288} y={92} w={92} h={104} tone="other" name={["Memory", "manager"]} size={17} />
      <Process x={160} y={284} w={122} h={62} tone="other" name={["Disk driver"]} size={18} />
      <Words lines={["The kernel"]} x={38} y={top + 26} size={17} fill="var(--mat)" anchor="start" />
      <Parcel n={1} x={150} y={122} />
      <Parcel n={4} x={150} y={154} />
      <Parcel n={2} x={202} y={240} />
      <Parcel n={3} x={240} y={240} />
      <Disk x={162} y={372} w={118} />
    </svg>
  );
}

/** A message on its way: a cyan parcel with its place in the order. */
function Parcel({ n, x, y }: { n: number; x: number; y: number }) {
  return (
    <g>
      <rect x={x - 14} y={y - 13} width={28} height={30} rx={6} fill="var(--ink-3)" />
      <rect x={x - 14} y={y - 13} width={28} height={25} rx={6} fill="var(--cyan)" />
      <Words lines={[String(n)]} x={x} y={y} size={17} fill="var(--bg)" />
    </g>
  );
}
