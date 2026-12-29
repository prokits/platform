/* What Fedora 45 answered on 28 December 2026: the kernel through selinux_check_access, the rules through sesearch. F-L73. */

export type Domain = "httpd_t" | "container_t" | "unconfined_t";

export const PROGRAMS: { domain: Domain; name: string }[] = [
  { domain: "httpd_t", name: "Apache" },
  { domain: "container_t", name: "Container" },
  { domain: "unconfined_t", name: "Your shell" },
];

export type Wish = {
  id: string;
  verb: "read" | "write";
  path: string;
  mode: string;
  owner: string;
  /** Whether the mode allows it to everybody. If not, root alone may. */
  others: boolean;
  type: string;
  /** The rule that allows it, shortened to the permission that is asked for. Not there: no rule. */
  rules: Partial<Record<Domain, string>>;
};

// files_unconfined_type is a group with unconfined_t in it, file_type one with every type that a file can have.
const all = (verb: string) => `allow files_unconfined_type file_type:file { ${verb} … };`;

export const WISHES: Wish[] = [
  {
    id: "copy", verb: "read", path: "/var/www/html/copy.html", mode: "-rw-r--r--.", owner: "root", others: true, type: "httpd_sys_content_t",
    rules: { httpd_t: "allow httpd_t httpd_content_type:file { read … };", container_t: "allow svirt_sandbox_domain exec_type:file { read … };", unconfined_t: all("read") },
  },
  { id: "moved", verb: "read", path: "/var/www/html/today.html", mode: "-rw-r--r--.", owner: "learner", others: true, type: "user_home_t", rules: { unconfined_t: all("read") } },
  { id: "passwd", verb: "read", path: "/etc/passwd", mode: "-rw-r--r--.", owner: "root", others: true, type: "passwd_file_t", rules: { httpd_t: "allow nsswitch_domain passwd_file_t:file { read … };", unconfined_t: all("read") } },
  { id: "shadow", verb: "read", path: "/etc/shadow", mode: "----------.", owner: "root", others: false, type: "shadow_t", rules: { unconfined_t: all("read") } },
  { id: "runc", verb: "write", path: "/usr/bin/runc", mode: "-rwxr-xr-x.", owner: "root", others: false, type: "container_runtime_exec_t", rules: { unconfined_t: all("write") } },
];

/** The kernel asks the mode first. Only if that says yes does it ask SELinux. */
export function decide(wish: Wish, domain: Domain, root: boolean) {
  const mode = root || wish.others;
  const rule = wish.rules[domain];
  return { mode, rule, label: mode ? rule !== undefined : undefined, opens: mode && rule !== undefined };
}
