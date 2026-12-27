/** What the browser in the page needs from curl on the machine, and how it puts a page together. */

/** Fetch the address on the first line of the input: a line of facts, curl's message, the headers and the body. */
export const webQuery = String.raw`read -r url; d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
facts=$(curl -sS -L --max-redirs 5 --proto =http,https --proto-redir =http,https -m 8 -A desk-browser -D "$d/h" -o "$d/b" \
  -w '%{http_code} %{num_redirects} %{url_effective}' -- "$url" 2> "$d/e"); code=$?
echo "$code $facts"; head -c 400 "$d/e" | tr '\n' ' '; echo
base64 -w 0 "$d/h" 2> /dev/null; echo; head -c 250000 "$d/b" 2> /dev/null | base64 -w 0; echo`;

export type Reply = {
  /** The address asked for, and the one that answered after redirects. */
  asked: string;
  url: string;
  /** curl's exit status: 0, or why there is no answer. */
  failed: number;
  message: string;
  status: number;
  /** The headers of every answer on the way, and of the last. */
  trail: string;
  headers: [string, string][];
  body: Uint8Array<ArrayBuffer>;
};

const bytes = (text = "") => Uint8Array.from(atob(text.trim()), (c) => c.charCodeAt(0));

export function readReply(asked: string, text: string): Reply {
  const [facts, message = "", head, body] = text.split("\n");
  const [failed, status, , url] = facts.split(" ");
  const trail = new TextDecoder().decode(bytes(head)).replaceAll("\r", "").trim();
  const last = trail.split("\n\n").pop() ?? "";
  const headers = last.split("\n").slice(1).map((line): [string, string] => {
    const at = line.indexOf(":");
    return [line.slice(0, at), line.slice(at + 1).trim()];
  });
  return { asked, url: url || asked, failed: Number(failed), message: message.trim(), status: Number(status) || 0, trail, headers, body: bytes(body) };
}

export const contentType = (r: Reply) => r.headers.find(([name]) => name.toLowerCase() === "content-type")?.[1].split(";")[0] ?? "";
export const words = (r: Reply) => new TextDecoder().decode(r.body);

/** The address as a browser takes it: http is added, anything else is refused. */
export function address(text: string): string | null {
  const typed = text.trim();
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `http://${typed}`);
    return typed && /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** Runs inside the page: its requests and links go to the browser around it. */
const BRIDGE = `(() => {
  const waiting = new Map(); let count = 0;
  addEventListener("message", ({ source, data }) => {
    const promise = source === parent && waiting.get(data.id);
    if (!promise) return;
    waiting.delete(data.id);
    if (data.failed) promise.no(new TypeError("Failed to fetch"));
    else promise.ok(new Response([204, 304].includes(data.status) ? null : data.body, { status: data.status, headers: data.headers }));
  });
  window.fetch = (url) => new Promise((ok, no) => { waiting.set(++count, { ok, no }); parent.postMessage({ id: count, url: String(url) }, "*"); });
  addEventListener("click", (event) => {
    const link = event.target.closest && event.target.closest("a[href]");
    if (link) { event.preventDefault(); parent.postMessage({ go: link.getAttribute("href") }, "*"); }
  });
})();`;

/** A page with its styles, scripts and pictures in it, each fetched by \`get\`. */
export async function assemble(page: Reply, get: (url: string) => Promise<Reply | null>): Promise<string> {
  const doc = new DOMParser().parseFromString(words(page), "text/html");
  const safe = (script: string) => script.replace(/<\/(script)/gi, "<\\/$1");
  for (const el of doc.querySelectorAll<HTMLElement>('link[rel="stylesheet"][href], script[src], img[src]')) {
    const from = el.getAttribute(el.tagName === "LINK" ? "href" : "src")!;
    const reply = await get(new URL(from, page.url).href);
    const good = reply && !reply.failed && reply.status === 200;
    if (el.tagName === "IMG") {
      if (good) el.setAttribute("src", `data:${contentType(reply)};base64,${btoa(Array.from(reply.body, (n) => String.fromCharCode(n)).join(""))}`);
      else el.removeAttribute("src");
      continue;
    }
    const inline = doc.createElement(el.tagName === "LINK" ? "style" : "script");
    inline.textContent = good ? (el.tagName === "LINK" ? words(reply) : safe(words(reply))) : "";
    el.replaceWith(inline);
  }
  const bridge = doc.createElement("script");
  bridge.textContent = BRIDGE;
  doc.head.prepend(bridge);
  return `<!doctype html>${doc.documentElement.outerHTML}`;
}
