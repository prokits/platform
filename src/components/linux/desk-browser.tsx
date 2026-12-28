"use client";

import { LockKeyhole, LockKeyholeOpen, RotateCw, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { machine, useMachine } from "@/lib/machine/machine";
import { Gate, labControls, machineFailed } from "./room/shared";
import { type Reply, address, assemble, contentType, readReply, webQuery, words } from "./room/web";

type Goal = "page" | "reading" | "https";
export type DeskBrowserProps = {
  /** What stands in the address bar at first. */
  url?: string;
  /** Hold the step until the station's page is shown, shows a reading, or is shown over HTTPS that desk trusts. */
  gate?: Goal;
};

const hints: Record<Goal, string> = {
  page: "Get the station's page to open here.",
  reading: "Get the page to show a reading.",
  https: "Open the page over HTTPS, without a warning.",
};

type Shown = { reply: Reply; html?: string };
type Entry = { id: number; reply: Reply };

const host = (url: string) => new URL(url).host;
const bad = (r: Reply) => r.failed !== 0 || r.status >= 400;

function trouble({ failed, asked }: Reply): [title: string, text: string] {
  const name = host(asked);
  if (failed === 6) return [`${name} cannot be found`, "desk found no address for this name."];
  if (failed === 7) return [`${name} cannot be reached`, "The connection was refused, or there is no way there."];
  if (failed === 28) return [`${name} takes too long to answer`, "Nothing came back in eight seconds."];
  if (failed === 47) return [`${name} sends you round in circles`, "One redirect led to the next, and never to a page."];
  if (failed === 52) return [`${name} sent nothing`, "The connection was made and then closed without an answer."];
  if ([35, 51, 58, 60, 77, 83].includes(failed)) return ["This connection is not private", `desk cannot be sure that this is ${name}. A browser stops here.`];
  return ["This page cannot be opened", "curl on desk says why."];
}

function Problem({ reply }: { reply: Reply }) {
  const [title, text] = trouble(reply);
  return (
    <div className="grid h-full content-center justify-items-start gap-1.5 bg-surface px-5 py-4">
      <TriangleAlert aria-hidden className="size-6 text-orange" />
      <p className="text-base font-bold">{title}</p>
      <p className="text-sm text-ink-2">{text}</p>
      <p className="font-mono text-xs leading-snug text-ink-2 [overflow-wrap:anywhere]">{reply.message}</p>
    </div>
  );
}

function Trust({ shown }: { shown?: Shown }) {
  const url = shown?.reply.url ?? "";
  const failed = shown && [35, 51, 58, 60, 77, 83].includes(shown.reply.failed);
  if (!shown || (shown.reply.failed && !failed)) return null;
  const sealed = url.startsWith("https:") && !failed;
  const Icon = sealed ? LockKeyhole : failed ? TriangleAlert : LockKeyholeOpen;
  return (
    <span className={cn("flex shrink-0 items-center gap-1 text-[13px] font-bold", sealed ? "text-green" : failed ? "text-red" : "text-ink-2")}>
      <Icon aria-hidden className="size-4" />
      {sealed ? "Secure" : failed ? "Not private" : "Not secure"}
    </span>
  );
}

function Requests({ entries }: { entries: Entry[] }) {
  const [open, setOpen] = useState<number>();
  const box = useRef<HTMLOListElement>(null);
  const last = entries[entries.length - 1];
  useEffect(() => {
    if (box.current && open === undefined) box.current.scrollTop = box.current.scrollHeight;
  }, [last, open]);
  // The answer of a request near the end would open below the edge of the list.
  useEffect(() => {
    const list = box.current;
    const item = list?.querySelector<HTMLElement>('[aria-expanded="true"]')?.parentElement;
    if (!list || !item) return;
    const hidden = item.offsetTop + item.offsetHeight - list.scrollTop - list.clientHeight;
    if (hidden > 0) list.scrollTop = Math.min(item.offsetTop, list.scrollTop + hidden);
  }, [open]);
  if (!last) return null;
  return (
    <div className="border-t-2 border-line bg-surface">
      <p className="px-3 pt-2 text-[13px] font-bold text-ink-2 sm:px-4">What it asked for</p>
      <ol ref={box} className="relative max-h-44 overflow-y-auto px-1.5 pb-2 sm:px-2.5">
        {entries.map(({ id, reply }) => {
          const { pathname, search } = new URL(reply.asked);
          return (
            <li key={id}>
              <button type="button" aria-expanded={open === id} onClick={() => setOpen(open === id ? undefined : id)}
                className="flex w-full items-center gap-3 rounded-md px-1.5 text-left font-mono text-[13px] hover:bg-sunken">
                <span className="min-w-0 flex-1 truncate font-semibold">GET {pathname}{search}</span>
                <span className="shrink-0 text-ink-2">{reply.failed ? "" : contentType(reply).split("/").pop()}</span>
                <span className={cn("shrink-0 font-bold", bad(reply) ? "text-red" : "text-green")}>{reply.failed ? `curl (${reply.failed})` : reply.status}</span>
              </button>
              {open === id && (
                <pre className="mx-1.5 mb-1.5 overflow-x-auto rounded-sm bg-sunken p-2 font-mono text-xs leading-snug">{reply.trail || reply.message}</pre>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A browser on desk. curl on the machine fetches what it asks for, so it sees what desk sees and nothing else. */
export function DeskBrowser({ url: start = "http://gull/", gate }: DeskBrowserProps) {
  const { phase, busy, hosts, run } = useMachine();
  const [typed, setTyped] = useState(start);
  const [shown, setShown] = useState<Shown>();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(false);
  const [met, setMet] = useState<ReadonlySet<Goal>>(new Set());
  const frame = useRef<HTMLIFrameElement>(null);
  const visit = useRef(0);
  const count = useRef(0);
  const ready = phase === "ready" && !busy;
  const on = hosts.includes("desk") ? "desk" : "gull";

  async function get(url: string): Promise<Reply | null> {
    try {
      const answer = await machine.ask(webQuery, { input: `${url}\n`, on, seconds: 20 });
      const reply = readReply(url, answer.text);
      setEntries((old) => [...old.slice(-29), { id: count.current++, reply }]);
      return reply;
    } catch {
      return null;
    }
  }

  async function open(text: string) {
    const url = address(text);
    if (!url || !ready || loading) return;
    const mine = ++visit.current;
    setLoading(true);
    setTyped(url);
    setShown(undefined);
    setEntries([]);
    const reply = await get(url);
    const isPage = reply && !reply.failed && contentType(reply) === "text/html";
    const html = isPage ? await assemble(reply, get) : undefined;
    setLoading(false);
    if (!reply || mine !== visit.current) return;
    setShown({ reply, html });
    setTyped(reply.url);
    if (isPage && reply.status === 200 && words(reply).includes("Weather station")) {
      setMet((old) => new Set([...old, "page", ...(reply.url.startsWith("https:") ? (["https"] as const) : [])]));
    }
  }

  // What the page itself asks for. A page may read answers of its own server only.
  const current = shown?.reply.url;
  useEffect(() => {
    if (!current) return;
    async function hear({ source, data }: MessageEvent) {
      const inside = frame.current?.contentWindow;
      if (!inside || source !== inside || typeof data !== "object" || data === null) return;
      if (typeof data.go === "string") return void open(new URL(data.go, current).href);
      if (typeof data.id !== "number" || typeof data.url !== "string") return;
      const url = new URL(data.url, current);
      const reply = url.origin === new URL(current!).origin ? await get(url.href) : null;
      if (!reply || reply.failed) return inside.postMessage({ id: data.id, failed: true }, "*");
      const body = words(reply);
      if (reply.status === 200 && body.includes('"wind_kn"')) setMet((old) => new Set([...old, "reading"]));
      inside.postMessage({ id: data.id, status: reply.status, headers: reply.headers, body }, "*");
    }
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  });

  // A machine that was started again has nothing to do with what was shown before.
  const [seenRun, setSeenRun] = useState(run);
  if (seenRun !== run) {
    setSeenRun(run);
    setShown(undefined);
    setEntries([]);
  }

  return (
    <div className="min-w-0" data-enter-passthrough>
      {gate && <Gate done={met.has(gate)} hint={hints[gate]} />}
      <Stage title={`Browser on ${on}`} aspect="auto" backdrop="plain" className={labControls}
        status={loading ? { tone: "accent", text: "Loading" } : shown && !shown.reply.failed ? { tone: shown.reply.status < 400 ? "green" : "red", text: String(shown.reply.status) } : null}
        caption={phase === "failed" ? machineFailed : `It fetches everything with curl on ${on}, so it sees what ${on} sees. Select a request to read the headers of the answer.`}>
        <form className="flex items-center gap-2 border-b-2 border-line p-2 sm:px-3" onSubmit={(e) => { e.preventDefault(); void open(typed); }}>
          <span className="flex min-w-0 flex-1 items-center gap-2 rounded-md border-2 border-line-strong bg-bg px-2.5">
            <Trust shown={shown} />
            <input aria-label="Address" value={typed} onChange={(e) => setTyped(e.target.value)} spellCheck={false} autoCorrect="off" autoCapitalize="off" inputMode="url"
              className="h-9 min-w-0 flex-1 bg-transparent font-mono text-sm font-semibold outline-none" />
          </span>
          <Button type="submit" size="sm" variant="primary" disabled={!ready || loading || !address(typed)}>
            {shown ? <><RotateCw aria-hidden className="size-4" /><span className="sr-only">Load again</span></> : "Go"}
          </Button>
        </form>
        <div className="h-52 overflow-hidden">
          {!shown ? (
            <p className="grid h-full place-content-center px-6 text-center text-sm text-ink-2">{loading ? "Asking for the page." : ready ? "Nothing is open yet." : "It can be used once the machines are on."}</p>
          ) : shown.reply.failed ? (
            <Problem reply={shown.reply} />
          ) : shown.html ? (
            <iframe ref={frame} title={`The page at ${shown.reply.url}`} sandbox="allow-scripts" srcDoc={shown.html} className="h-[133.34%] w-[133.34%] origin-top-left scale-75 bg-white [color-scheme:light]" />
          ) : (
            <pre className="h-full overflow-auto bg-surface p-3 font-mono text-xs leading-snug whitespace-pre-wrap [overflow-wrap:anywhere]">{words(shown.reply)}</pre>
          )}
        </div>
        <Requests entries={entries} />
      </Stage>
    </div>
  );
}
