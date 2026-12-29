/** The 41 capabilities of Linux 6.1. The position in this list is the number of the bit. */
export const RIGHTS: { name: string; allows: string }[] = [
  { name: "chown", allows: "Give a file to another owner or group." },
  { name: "dac_override", allows: "Read, write and run every file, no matter what its permissions say." },
  { name: "dac_read_search", allows: "Read every file and enter every directory. Writing is not included." },
  { name: "fowner", allows: "Change the permissions of files that belong to somebody else." },
  { name: "fsetid", allows: "Keep the setuid bit and the setgid bit of a file when the file is changed." },
  { name: "kill", allows: "Send a signal to every process, for example to end it." },
  { name: "setgid", allows: "Become a member of any group." },
  { name: "setuid", allows: "Become any user. This includes root, so a program with this right can get nearly everything else." },
  { name: "setpcap", allows: "Take rights away from the bounding set of the own process." },
  { name: "linux_immutable", allows: "Set and remove the attribute that makes a file unchangeable (`chattr +i`)." },
  { name: "net_bind_service", allows: "Wait for connections on a port below 1024." },
  { name: "net_broadcast", allows: "This right is not used by the kernel at the moment." },
  { name: "net_admin", allows: "Configure the network: addresses, routes, the firewall." },
  { name: "net_raw", allows: "Build network packets by hand. `ping` and `tcpdump` use this." },
  { name: "ipc_lock", allows: "Keep memory from being moved to the swap space." },
  { name: "ipc_owner", allows: "Use shared memory that belongs to other users." },
  { name: "sys_module", allows: "Load modules into the kernel. A program with this right can do everything, because a module can do everything." },
  { name: "sys_rawio", allows: "Talk to hardware directly." },
  { name: "sys_chroot", allows: "Use `chroot`, and enter another mount namespace." },
  { name: "sys_ptrace", allows: "Look into every process and change it, for example with `strace -p`." },
  { name: "sys_pacct", allows: "Switch the accounting of processes on and off." },
  { name: "sys_admin", allows: "Mount filesystems, set the name of the computer, and hundreds of other things. This right is the largest one by far." },
  { name: "sys_boot", allows: "Restart the computer." },
  { name: "sys_nice", allows: "Give a process a higher priority." },
  { name: "sys_resource", allows: "Go beyond limits, for example the number of open files." },
  { name: "sys_time", allows: "Set the clock of the computer." },
  { name: "sys_tty_config", allows: "Configure virtual terminals." },
  { name: "mknod", allows: "Create device files." },
  { name: "lease", allows: "Ask the kernel for a message before another program opens a file." },
  { name: "audit_write", allows: "Write messages into the audit log of the kernel." },
  { name: "audit_control", allows: "Change the rules of the audit log." },
  { name: "setfcap", allows: "Give capabilities to a file." },
  { name: "mac_override", allows: "Ignore the rules of the security module Smack." },
  { name: "mac_admin", allows: "Change the rules of a security module, for example AppArmor." },
  { name: "syslog", allows: "Read the messages of the kernel with `dmesg`, and see addresses in the kernel." },
  { name: "wake_alarm", allows: "Wake up the computer at a certain time." },
  { name: "block_suspend", allows: "Prevent the computer from going to sleep." },
  { name: "audit_read", allows: "Read the audit log." },
  { name: "perfmon", allows: "Measure the performance of the whole computer." },
  { name: "bpf", allows: "Load small BPF programs into the kernel." },
  { name: "checkpoint_restore", allows: "Save the state of a process and continue it later." },
];

export const GROUPS: { title: string; rights: string[] }[] = [
  { title: "Files", rights: ["chown", "dac_override", "dac_read_search", "fowner", "fsetid", "setfcap", "linux_immutable", "mknod", "lease"] },
  { title: "Network", rights: ["net_bind_service", "net_admin", "net_raw", "net_broadcast"] },
  { title: "Users and processes", rights: ["setuid", "setgid", "setpcap", "kill", "sys_ptrace", "sys_nice", "sys_resource", "sys_chroot", "ipc_lock", "ipc_owner", "checkpoint_restore"] },
  { title: "The whole computer", rights: ["sys_admin", "sys_module", "sys_rawio", "sys_boot", "sys_time", "sys_tty_config", "sys_pacct", "syslog", "perfmon", "bpf", "wake_alarm", "block_suspend"] },
  { title: "Security records and rules", rights: ["audit_write", "audit_control", "audit_read", "mac_override", "mac_admin"] },
];

export type Holder = { name: string; user: string; has: bigint; limit: bigint };

/** The services that the learner can choose, and what they had on gull on 12 January 2027. */
export const RECORDED = `systemd root 000001ffffffffff 000001ffffffffff
sshd root 000001ffffffffff 000001ffffffffff
systemd-logind root 000000024420020f 000000024420020f
systemd-timesyncd systemd-timesync 0000000002000000 0000000002000000
station-api station 0000000000000000 0000000000000000`;

/** One line for each running service: name, user, CapEff, CapBnd. */
export function readHolders(text: string): Holder[] {
  return text.trim().split("\n").flatMap((line) => {
    const [name, user, has, limit] = line.split(" ");
    return /^[0-9a-f]{16}$/.test(has ?? "") && /^[0-9a-f]{16}$/.test(limit ?? "") ? [{ name, user, has: BigInt(`0x${has}`), limit: BigInt(`0x${limit}`) }] : [];
  });
}

export const bit = (set: bigint, name: string) => ((set >> BigInt(RIGHTS.findIndex((right) => right.name === name))) & BigInt(1)) === BigInt(1);
export const count = (set: bigint) => RIGHTS.filter(({ name }) => bit(set, name)).length;
