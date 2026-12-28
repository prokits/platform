"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { Block, Process, Slab, Words } from "./scene";

/** The calls of whois.c in 4.2BSD, in its order, and what each one does. F-U52 */
const STEPS = [
  { code: "hp = gethostbyname(host);", said: "The program wants to talk to a computer with the name sri-nic, so it needs its address. In 1983, all names and addresses are in the file /etc/hosts. This call looks there and returns the address." },
  { code: "s = socket(hp->h_addrtype, SOCK_STREAM, 0, 0);", said: "The program asks the kernel for a socket, which is one end of a connection. It gets back a small number, here 3, as if it had opened a file. The other end does not exist yet." },
  { code: 'sp = getservbyname("whois", "tcp");', said: "A computer can offer several services, so each of them has a number, which is called a port. The numbers are in the file /etc/services. The service whois has the number 43." },
  { code: "connect(s, &sin, sizeof (sin), 0)", said: "Now the kernel connects the socket with port 43 of the other computer. From here on, the two kernels look after the connection. If something gets lost on the way, they send it again." },
  { code: 'fprintf(sfo, "%s\\r\\n", *argv);', said: "The program sends its question. This is one line with the name of the person. It uses fprintf, the same function that writes into a file." },
  { code: "while ((c = getc(sfi)) != EOF)", said: "The program reads the answer, one character after the other. When the server has sent everything, it closes the connection. For whois, this looks like the end of a file." },
];
const [HOSTS, SOCKET, SERVICES, CONNECT, WRITE, READ] = [0, 1, 2, 3, 4, 5];

const LINE = 292;

/** One network program of 1983, a call at a time: files to find the way, then a descriptor that leads to another machine. */
export function WhoisScene() {
  const [step, setStep] = useState(HOSTS);
  const file = step === HOSTS ? "hosts" : step === SERVICES ? "services" : null;
  const connected = step >= CONNECT;

  return (
    <Stage
      title="A program asks another computer, 1983"
      aspect={640 / 390}
      aspectMobile={640 / 390}
      onReset={() => setStep(HOSTS)}
      controlColumns={1}
      controls={
        <div className="flex flex-col gap-4">
          <ol className="overflow-hidden rounded-lg bg-sunken py-1.5 font-mono text-[0.8125rem] sm:text-sm">
            {STEPS.map(({ code }, i) => (
              <li key={code}>
                <button
                  type="button"
                  aria-current={i === step ? "step" : undefined}
                  onClick={() => setStep(i)}
                  className={cn("flex w-full items-baseline gap-3 px-4 py-2 text-left leading-snug sm:py-1.5", i === step ? "bg-accent-soft font-semibold text-accent" : "text-ink-2 hover:text-ink")}
                >
                  <span className="tabular shrink-0 font-sans">{i + 1}</span>
                  <span className="min-w-0 break-words">{code}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="min-h-32 text-[0.9375rem] leading-relaxed text-ink-2 sm:min-h-18">{STEPS[step].said}</p>
          <div className="flex gap-3">
            <Button disabled={step === 0} onClick={() => setStep(step - 1)}>
              <ArrowLeft className="size-4" strokeWidth={2.5} aria-hidden />
              Back
            </Button>
            <Button variant="primary" disabled={step === STEPS.length - 1} onClick={() => setStep(step + 1)}>
              Next call
              <ArrowRight className="size-4" strokeWidth={2.5} aria-hidden />
            </Button>
          </div>
        </div>
      }
      caption="These are the important lines of whois.c in 4.2BSD, in the right order. The tests for errors and one call, bind, are left out. The address of sri-nic is from a document of 1985, RFC 954."
    >
      <svg viewBox="0 0 640 390" className="block size-full" role="img" aria-label={`Step ${step + 1} of ${STEPS.length}. ${STEPS[step].said}`}>
        <Words lines={["Your machine"]} x={160} y={26} size={20} fill="var(--ink-2)" />
        <Words lines={["sri-nic"]} x={480} y={26} size={20} fill="var(--ink-2)" mono />

        {!connected && <path d={`M306 ${LINE} H340`} stroke="var(--line-strong)" strokeWidth={8} strokeDasharray="0.1 14" strokeLinecap="round" />}
        <Slab x={24} y={212} w={272} h={150} />
        <Slab x={344} y={212} w={272} h={150} />
        <Words lines={["kernel"]} x={48} y={338} size={18} fill="var(--mat)" anchor="start" />
        <Words lines={["kernel"]} x={592} y={338} size={18} fill="var(--mat)" anchor="end" />

        {/* the network between the two machines */}
        {connected && (
          <>
            <path d={`M196 ${LINE} H444`} stroke="var(--panel-line)" strokeWidth={26} />
            <path d={`M196 ${LINE} H444`} stroke="var(--panel)" strokeWidth={19} />
          </>
        )}

        <Process x={36} y={50} w={128} h={96} tone="studied" name={[]}>
          <Words lines={["whois"]} x={100} y={98} size={28} fill="var(--on-accent)" mono />
        </Process>
        <Process x={440} y={50} w={136} h={96} tone="other" name={["whois", "server"]} size={22} />

        <Block x={182} y={58} w={114} h={80} r={10} face={file ? "var(--crate)" : "var(--mat)"} edge={file ? "var(--crate-edge)" : "var(--mat-edge)"} />
        <Words lines={["/etc/", file ?? (step > SERVICES ? "services" : "hosts")]} x={239} y={86} size={20} fill={file ? "var(--panel)" : "var(--ink-3)"} mono />
        {step !== HOSTS && <Lead x={100} />}
        {connected && <Lead x={508} />}

        {step >= SOCKET && <Socket x={46} label="socket 3" />}
        {connected && <Socket x={440} label="port 43" />}

        {step === HOSTS && <Found text="10.0.0.51" />}
        {step === SERVICES && <Found text="43/tcp" />}

        {step === WRITE && <Bits from={222} n={2} colour="var(--orange)" />}
        {step === READ && <Bits from={222} n={9} colour="var(--panel-cyan)" />}
      </svg>
    </Stage>
  );
}

/** The descriptor: what joins a program to its socket. */
function Lead({ x }: { x: number }) {
  return (
    <>
      <path d={`M${x} 154 V276`} stroke="var(--panel-line)" strokeWidth={24} />
      <path d={`M${x} 154 V276`} stroke="var(--panel)" strokeWidth={18} />
    </>
  );
}

function Socket({ x, label }: { x: number; label: string }) {
  return (
    <>
      <Block x={x} y={264} w={154} h={50} r={14} depth={7} shadow={false} face="var(--panel)" edge="var(--panel-line)" />
      <Words lines={[label]} x={x + 77} y={290} size={21} fill="var(--panel-ink)" />
    </>
  );
}

/** What a file had to say, written under it. */
function Found({ text }: { text: string }) {
  return (
    <g>
      <path d="M239 148 v16" stroke="var(--crate-edge)" strokeWidth={5} strokeLinecap="round" />
      <rect x={174} y={166} width={130} height={36} rx={10} fill="var(--crate)" />
      <Words lines={[text]} x={239} y={185} size={20} fill="var(--panel)" mono />
    </g>
  );
}

function Bits({ from, n, colour }: { from: number; n: number; colour: string }) {
  return Array.from({ length: n }, (_, i) => <rect key={i} x={from + i * 23} y={LINE - 6} width={13} height={12} rx={4} fill={colour} />);
}
