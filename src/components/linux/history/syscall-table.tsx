import { cn } from "@/lib/cn";

/** The table in include/linux/sys.h of Linux 0.01, in order: an entry's place is its number. F-L36 */
const TABLE_1991 =
  "setup exit fork read write open close waitpid creat link unlink execve chdir time mknod chmod chown break stat lseek getpid mount umount setuid getuid stime ptrace alarm fstat pause utime stty gtty access nice ftime sync kill rename mkdir rmdir dup pipe times prof brk setgid getgid signal geteuid getegid acct phys lock ioctl fcntl mpx setpgid ulimit uname umask chroot ustat dup2 getppid getpgrp setsid".split(
    " ",
  );
/** The numbers that go by another name in arch/x86/entry/syscalls/syscall_32.tbl, read in December 2026. F-C15 */
const RENAMED: Record<number, string> = { 0: "restart_syscall", 16: "lchown", 18: "oldstat", 28: "oldfstat", 52: "umount2", 59: "oldolduname" };

/** All of 0.01's system calls with their numbers, and which of them 32-bit x86 Linux still has under the same name. */
export function SyscallTable() {
  return (
    <figure className="not-prose">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <ol className="grid grid-flow-col grid-rows-[repeat(17,auto)] gap-x-1.5 gap-y-1 px-3 py-4 font-mono text-[0.75rem] leading-none sm:grid-rows-[repeat(10,auto)] sm:gap-x-2 sm:px-6 sm:py-6 sm:text-[0.8125rem]">
          {TABLE_1991.map((name, number) => (
            <li key={name} className={cn("flex items-baseline gap-1.5 rounded-xs px-1 py-1.5 sm:gap-2 sm:px-1.5", number in RENAMED && "bg-orange-soft font-semibold text-orange", name === "write" && "bg-accent font-semibold text-on-accent")}>
              <span className={cn("tabular w-[2ch] shrink-0 text-right", !(number in RENAMED) && name !== "write" && "text-ink-3")}>{number}</span>
              <span className="min-w-0">{name}</span>
            </li>
          ))}
        </ol>
        <div className="border-t-2 border-line px-5 py-4 text-[0.9375rem] sm:px-7">
          <p className="font-bold">These six numbers have a different name today</p>
          <ul className="mt-2 grid gap-x-8 gap-y-1 sm:grid-cols-2">
            {Object.entries(RENAMED).map(([number, name]) => (
              <li key={number} className="flex gap-2.5 text-ink-2">
                <span className="tabular w-[2ch] shrink-0 text-right font-semibold text-orange">{number}</span>
                <span>
                  <code className="font-mono text-[0.875rem]">{TABLE_1991[+number]}</code> is now <code className="font-mono text-[0.875rem]">{name}</code>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">
        These are all 67 system calls of Linux 0.01 from September 1991, each with its number. On processors of the same type, 61 of them still had the same name and the same number in December 2026. Sources: <code className="font-mono">include/linux/sys.h</code> in Linux 0.01 and{" "}
        <code className="font-mono">syscall_32.tbl</code> in the current kernel.
      </figcaption>
    </figure>
  );
}
