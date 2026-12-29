/** What gull asks before somebody is logged in over SSH, answered from its own settings and files. */

export type Account = { name: string; shell: string; password: string; expires?: number; keys: number; groups: string[] };
export type Settings = Record<string, string[]>;
export type Reading = {
  today: number;
  /** A file that sshd has not read since it was changed. */
  unread: string;
  /** What `sshd -t` says about a mistake. Then there are no settings. */
  error: string;
  accounts: Account[];
  /** By account, or under "*" for all if no Match makes a difference. */
  settings: Record<string, Settings>;
};
export type Method = "key" | "password";
export type Answer = { question: string; yes: boolean; source: string; says: string; note: string };
export type Login = { answers: Answer[]; stops: number; hears: string };

// One reading, as root. Nobody's password hash leaves gull: only what stands in front of it, and whether there is one.
export const ASK = String.raw`
main=/etc/ssh/sshd_config
shopt -s nullglob
people=$(awk -F: '$3 == 0 || $3 >= 1000 && $3 < 60000 { print $1 }' /etc/passwd | head -n 8)
printf 'today\t%s\n' $(($(date +%s) / 86400))
printf 'unread\t%s\n' "$(find $main $main.d $main.d/*.conf -maxdepth 0 -cnewer /run/sshd.pid 2> /dev/null | tail -n 1)"
settings() {
  local who=$1; shift
  sshd -T "$@" 2> /dev/null | tr -d '\r' |
    grep -E '^(passwordauth|kbdinteractiveauth|pubkeyauthentication|permitrootlogin|(allow|deny)(users|groups)|authenticationmethods|trustedusercakeys)' |
    while read -r key value; do printf 'set\t%s\t%s\t%s\n' "$who" "$key" "$value"; done
}
if ! wrong=$(sshd -t 2>&1); then printf 'error\t%s\n' "$(head -n 1 <<< "$wrong" | tr -d '\r')"
elif grep -qiE '^[[:space:]]*match[[:space:]]' $main $main.d/*.conf; then
  for user in $people; do settings "$user" -C "user=$user,addr=10.20.0.3,host=desk.station.internal"; done
else settings '*'; fi
for user in $people; do
  IFS=: read -r _ _ _ _ _ home shell < <(getent passwd "$user")
  IFS=: read -r _ hash _ _ _ _ _ expires _ < <(getent shadow "$user")
  case $hash in '') hash=empty ;; '!'*'$'*) hash=locked ;; *'$'*) hash=set ;; esac
  keys=$(grep -cE '^[^#]*(ssh-|ecdsa-|sk-)' "$home/.ssh/authorized_keys" 2> /dev/null)
  printf 'user\t%s\t%s\t%s\t%s\t%s\t%s\n' "$user" "$shell" "$hash" "$expires" "$keys" "$(id -nG "$user")"
done`;

/** gull at 14:20 on 5 January 2027: passwords switched off, pat's account expired, and no list yet of those who may log in. */
export const RECORDED = `today\t20823
unread\t
set\t*\tpermitrootlogin\twithout-password
set\t*\tpubkeyauthentication\tyes
set\t*\tpasswordauthentication\tno
set\t*\tkbdinteractiveauthentication\tno
set\t*\ttrustedusercakeys\tnone
set\t*\tauthenticationmethods\tany
user\troot\t/bin/bash\t!*\t\t\troot
user\tlearner\t/bin/bash\tset\t\t1\tlearner sudo
user\tpat\t/bin/bash\tlocked\t0\t1\tpat dialout
user\tamara\t/bin/bash\t!\t\t\tamara devs
user\ttomas\t/bin/bash\t!\t\t\ttomas devs`;

export function parse(text: string): Reading | undefined {
  const reading: Reading = { today: 0, unread: "", error: "", accounts: [], settings: {} };
  for (const line of text.split("\n")) {
    const [kind, ...rest] = line.trimEnd().split("\t");
    if (kind === "today") reading.today = Number(rest[0]);
    else if (kind === "unread") reading.unread = rest[0] ?? "";
    else if (kind === "error") reading.error = rest[0] ?? "";
    else if (kind === "set") ((reading.settings[rest[0]] ??= {})[rest[1]] ??= []).push(rest[2]);
    else if (kind === "user") {
      const [name, shell, password, expires, keys, groups] = rest;
      reading.accounts.push({ name, shell, password, expires: expires === "" || expires === "-1" ? undefined : Number(expires), keys: Number(keys), groups: groups.split(" ") });
    }
  }
  return reading.today && reading.accounts.length ? reading : undefined;
}

/** `*` and `?` in a list of sshd's mean what they mean to the shell. */
function fits(pattern: string, text: string) {
  const source = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${source}$`, "i").test(text);
}
const DESK = ["10.20.0.3", "desk.station.internal"];
function userFits(entry: string, name: string) {
  const at = entry.lastIndexOf("@");
  if (at < 0) return fits(entry, name);
  return fits(entry.slice(0, at), name) && DESK.some((host) => fits(entry.slice(at + 1), host));
}

const day = (days: number) => new Date(days * 86_400_000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const lines = (count: number) => (count === 1 ? "1 key" : `${count} keys`);

function onTheList({ name, groups }: Account, set: Settings): Omit<Answer, "question"> {
  const list = (key: string) => set[key] ?? [];
  const root = set.permitrootlogin?.[0];
  if (name === "root" && root === "no") return { yes: false, source: "sshd -T", says: "permitrootlogin no", note: "Nobody can log in as root, even if root is in the list." };
  for (const [key, hit] of [
    ["denyusers", (entry: string) => userFits(entry, name)],
    ["denygroups", (entry: string) => groups.some((group) => fits(entry, group))],
  ] as const) {
    const entry = list(key).find(hit);
    if (entry) return { yes: false, source: "sshd -T", says: `${key} ${entry}`, note: "This entry forbids the login." };
  }
  const users = list("allowusers");
  const allowed = list("allowgroups");
  if (!users.length && !allowed.length) return { yes: true, source: "sshd -T", says: "no allowusers, no allowgroups", note: "There is no list, so every account is allowed." };
  if (users.length && !users.some((entry) => userFits(entry, name))) return { yes: false, source: "sshd -T", says: `allowusers ${users.join(" ")}`, note: `${name} is not in this list.` };
  const group = allowed.find((entry) => groups.some((one) => fits(entry, one)));
  if (allowed.length && !group) return { yes: false, source: "sshd -T", says: `allowgroups ${allowed.join(" ")}`, note: `${name} is not a member of this group.` };
  return { yes: true, source: "sshd -T", says: group ? `allowgroups ${group}` : `allowusers ${users.join(" ")}`, note: group ? `${name} is a member of this group.` : `${name} is in this list.` };
}

/** Which ways sshd offers this account, as the client prints them in brackets. */
export function offered(account: Account, set: Settings): string[] {
  const only = (set.authenticationmethods ?? ["any"]).join(" ").split(/[\s,]+/);
  const ways = [
    set.pubkeyauthentication?.[0] === "yes" && "publickey",
    set.passwordauthentication?.[0] === "yes" && "password",
    set.kbdinteractiveauthentication?.[0] === "yes" && "keyboard-interactive",
  ].filter((way): way is string => Boolean(way));
  return only[0] === "any" ? ways : ways.filter((way) => only.includes(way));
}

export function login(account: Account, method: Method, reading: Reading): Login {
  const set = reading.settings[account.name] ?? reading.settings["*"] ?? {};
  const ways = offered(account, set);
  const rootOnlyKeys = account.name === "root" && /^(prohibit|without)-password$/.test(set.permitrootlogin?.[0] ?? "");
  const takes = method === "key" ? ways.includes("publickey") : ways.some((way) => way !== "publickey");
  const word = method === "key" ? "pubkeyauthentication" : "passwordauthentication";
  const ca = set.trustedusercakeys?.[0];
  const byCertificate = Boolean(ca && ca !== "none");
  const { password, expires, keys, shell } = account;
  const expired = expires !== undefined && expires <= reading.today;
  const noShell = /\/(nologin|false)$/.test(shell);

  const second =
    method === "password" && takes && rootOnlyKeys
      ? { yes: false, says: `permitrootlogin ${set.permitrootlogin[0]}`, note: "root can only log in with a key." }
      : { yes: takes, says: `${word} ${set[word]?.[0] ?? "?"}`, note: takes ? "" : method === "key" ? "Logins with a key are switched off." : "Logins with a password are switched off." };
  const third =
    method === "key"
      ? {
          yes: keys > 0 || byCertificate,
          source: "authorized_keys",
          says: lines(keys),
          note: byCertificate ? "A certificate from a trusted authority would also work." : keys ? "Everybody who has the matching private key can continue." : "If somebody adds a key to this file, the answer is yes.",
        }
      : {
          yes: password === "set",
          source: "/etc/shadow",
          says: { set: "$y$…", locked: "!$y$…", empty: "(empty)" }[password] ?? password,
          note:
            { set: "Everybody who knows or guesses the password can continue.", locked: "The password is locked, because there is an exclamation mark in front of it.", empty: "The password is empty, and the SSH server does not accept this." }[password] ??
            "Nobody has set a password for this account, so there is nothing to guess.",
        };

  const answers: Answer[] = [
    { question: "Is this account allowed to use SSH?", ...onTheList(account, set) },
    { question: method === "key" ? "Does the SSH server accept keys?" : "Does the SSH server accept passwords?", source: "sshd -T", ...second },
    { question: method === "key" ? "Does the account have a key?" : "Does the account have a password?", ...third },
    {
      question: "Is the account still valid?",
      yes: !expired,
      source: "chage -l",
      says: expires === undefined ? "never expires" : `${expired ? "expired" : "expires"} ${day(expires)}`,
      note: expired ? "An expired account cannot log in at all." : "",
    },
    { question: "Does the account have a normal shell?", yes: !noShell, source: "/etc/passwd", says: shell, note: noShell ? "Nobody gets a prompt, but a tunnel still works." : "" },
  ];
  const stops = answers.findIndex(({ yes }) => !yes);
  const hears =
    stops < 0
      ? `${account.name}@gull:~${account.name === "root" ? "#" : "$"}`
      : stops < 3
        ? `${account.name}@gull.station.internal: Permission denied (${ways.join(",")}).`
        : stops === 3
          ? "Your account has expired; please contact your system administrator."
          : "This account is currently not available.";
  return { answers, stops, hears };
}

/** Nothing stands between this account and a login but a missing key, or a missing password. */
export const onlyTheKey = ({ answers }: Login) => answers.every(({ yes }, i) => yes === (i !== 2));
