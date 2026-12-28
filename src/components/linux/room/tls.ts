import { machine } from "@/lib/machine/machine";

/** Certificates as openssl on desk reads them, and what it says when it checks them. */

const SPLIT = String.raw`awk '/-----BEGIN CERT/ { n++; on = 1 } on { print > ("c" n ".pem") } /-----END CERT/ { on = 0 }' all.pem`;
const HERE = `d=$(mktemp -d); trap 'rm -rf "$d"' EXIT; cd "$d"`;

/** The chain on the input, or the one that gull hands out if there is none: the time, then every certificate and the root that desk keeps. */
export const chainQuery = String.raw`${HERE}
cat > all.pem
[ -s all.pem ] || timeout 5 openssl s_client -connect gull:443 -servername gull.station.internal -showcerts < /dev/null > all.pem 2> /dev/null
date +%s; ${SPLIT}
say() { openssl x509 -in "$1" -noout -subject -issuer -dates -nameopt sep_comma_plus_space,utf8 -ext basicConstraints,subjectAltName 2> /dev/null | sed -n 's/^ *//; /^subject=\|^issuer=\|^not\|^CA:\|^DNS:\|^IP Addr/p'; }
n=1; while [ -s "c$n.pem" ]; do echo "== sent"; cat "c$n.pem"; say "c$n.pem"; n=$((n + 1)); done
[ $n -gt 1 ] || exit 0
last=c$((n - 1)).pem
root=/etc/ssl/certs/$(openssl x509 -in $last -noout -issuer_hash).0
if [ -e "$root" ] && ! cmp -s "$last" "$root"; then echo "== kept $(readlink -f "$root")"; say "$root"; fi`;

export type Certificate = {
  /** What stands behind CN, and the whole name. */
  name: string;
  subject: string;
  issuer: string;
  from: number;
  until: number;
  ca: boolean;
  names: string[];
  /** The file it is kept in on desk. Without one it was sent by the server. */
  kept?: string;
  pem: string;
};

export const common = (name: string) => /CN=([^,]+)/.exec(name)?.[1] ?? name;

export function readChain(text: string): { now: number; chain: Certificate[] } {
  const [time, ...blocks] = text.split(/^== /m);
  const chain = blocks.map((block): Certificate => {
    const [head, ...lines] = block.trim().split("\n");
    const end = lines.findIndex((line) => line.startsWith("-----END"));
    const get = (key: string) => lines.find((line) => line.startsWith(key))?.slice(key.length) ?? "";
    const subject = get("subject=");
    const names = lines.filter((line) => /^(DNS|IP Address):/.test(line)).flatMap((line) => line.split(", ").map((n) => n.replace(/^(DNS|IP Address):/, "")));
    return {
      name: common(subject), subject, issuer: get("issuer="), ca: get("CA:").startsWith("TRUE"), names,
      from: Date.parse(get("notBefore=")), until: Date.parse(get("notAfter=")),
      kept: head.startsWith("kept ") ? head.slice(5) : undefined,
      pem: end < 0 ? "" : `${lines.slice(0, end + 1).join("\n")}\n`,
    };
  });
  return { now: Number(time) * 1000, chain };
}

/** The name on the first line, a date on the second (or `now`), whether desk has the root on the third, then what the server sends. */
const checkQuery = String.raw`${HERE}
read -r name; read -r time; read -r root; cat > all.pem; ${SPLIT}; rm all.pem
mv c1.pem leaf.pem; cat c*.pem > rest.pem 2> /dev/null
set --; [ ! -s rest.pem ] || set -- -untrusted rest.pem
[ "$root" = yes ] || set -- "$@" -no-CAfile -no-CApath -no-CAstore
case $name in *[!0-9.]*) who=host; long=hostname ;; *) who=ip; long=ip ;; esac
openssl x509 -in leaf.pem -noout "-check$who" "$name"; echo ---
openssl verify "$@" -no_check_time leaf.pem 2>&1; echo ---
[ "$time" = now ] || set -- "$@" -attime "$time"
openssl verify "$@" "-verify_$long" "$name" leaf.pem 2>&1; true`;

export type Setting = { name: string; /** In milliseconds. */ time?: number; root: boolean };
export type Verdict = {
  /** The name is on the certificate. */
  named: boolean;
  /** Where the chain ends too early: at the certificate with this number. */
  missing?: number;
  /** Every signature fits. */
  signed: boolean;
  trusted: boolean;
  /** What openssl says when it asks everything at once. */
  said: string;
};

export async function check(sent: Certificate[], { name, time, root }: Setting): Promise<Verdict> {
  const input = `${name}\n${time === undefined ? "now" : Math.floor(time / 1000)}\n${root ? "yes" : "no"}\n${sent.map((c) => c.pem).join("")}`;
  const { text, code } = await machine.ask(checkQuery, { input, on: machine.get().hosts.includes("desk") ? "desk" : "gull", seconds: 20 });
  const [names, chain, all] = text.split(/^---$/m).map((part) => part.trim());
  if (code !== 0 || all === undefined) throw new Error("openssl did not answer.");
  const [, error, depth] = /error (\d+) at (\d+) depth/.exec(chain) ?? [];
  // 20 and 2: the one that signed it is neither sent nor kept. At the last one sent that is a question of trust.
  const gap = error !== undefined && ["2", "20", "21"].includes(error) && Number(depth) < sent.length - 1 ? Number(depth) : undefined;
  return {
    named: / does match certificate/.test(names),
    missing: gap,
    signed: gap === undefined && error !== "7",
    trusted: /: OK/.test(chain),
    said: all,
  };
}

export const command = ({ name, time, root }: Setting, rest: boolean): string => [
  "openssl verify",
  ...(rest ? ["-untrusted rest.pem"] : []),
  ...(root ? [] : ["-no-CAfile", "-no-CApath", "-no-CAstore"]),
  ...(time === undefined ? [] : [`-attime ${Math.floor(time / 1000)}`]),
  `${/[^0-9.]/.test(name) ? "-verify_hostname" : "-verify_ip"} ${name}`,
  "leaf.pem",
].join(" ");
