import type { Class } from "./trace";

/** What each descriptor of a process stands for, as far as the trace has shown it. */
export type Table = Map<string, string>;
type Told = { class: Class; target: string; says: string; answer: string; error: string | null; harmless: boolean };

const errors: Record<string, string> = {
  E2BIG: "The arguments are too long.",
  EACCES: "A mode does not allow this to the user of the process: that of the file, or of a directory on the way.",
  EADDRINUSE: "Another program has this address and port.",
  EADDRNOTAVAIL: "This computer does not have that address.",
  EAFNOSUPPORT: "The kernel does not know this kind of address.",
  EAGAIN: "Nothing is there yet. The program did not want to wait, so it will try again.",
  EBADF: "This descriptor is not open, or not for this.",
  EBUSY: "It is in use.",
  ECHILD: "There is no child left to wait for.",
  ECONNREFUSED: "Nothing listens on that port.",
  ECONNRESET: "The other side broke the connection off.",
  EEXIST: "It exists already.",
  EFAULT: "An address in the call is not the program's own.",
  EFBIG: "The file would be larger than allowed.",
  EHOSTUNREACH: "The packets find no way to that computer.",
  EINPROGRESS: "Not a failure: the connection is being made, and the program did not want to wait for it.",
  EINTR: "A signal arrived while it waited.",
  EINVAL: "The kernel cannot make sense of an argument.",
  EIO: "The device failed.",
  EISDIR: "It is a directory.",
  ELOOP: "The symbolic links lead in a circle.",
  EMFILE: "The process has as many files open as it may have.",
  ENAMETOOLONG: "The name is too long.",
  ENETUNREACH: "There is no route to that network.",
  ENODEV: "There is no such device.",
  ENOENT: "There is no file or directory of that name.",
  ENOEXEC: "It is no program that this kernel can run.",
  ENOMEM: "There is no memory for this.",
  ENOSPC: "The filesystem is full.",
  ENOSYS: "This kernel does not have that call.",
  ENOTCONN: "It is not connected.",
  ENOTDIR: "A part of the path is not a directory.",
  ENOTEMPTY: "The directory is not empty.",
  ENOTSOCK: "It is not a socket.",
  ENOTTY: "It is not a terminal.",
  ENXIO: "Nobody is at the other end.",
  EOPNOTSUPP: "It does not know this operation.",
  EPERM: "This needs a right that the process does not have.",
  EPIPE: "Nobody reads at the other end any more.",
  EROFS: "The filesystem is mounted read-only.",
  ESPIPE: "A pipe or a socket has no position to move to.",
  ESRCH: "There is no such process.",
  ETIMEDOUT: "No answer came in time.",
  EXDEV: "The two names are on different filesystems.",
};
const everyday = /^(EAGAIN|ECHILD|EINPROGRESS|EINTR|ENOTTY|ESPIPE|ERESTART\w*)$/;

const classes: Record<Class, string> = {
  file: "access chdir chmod chown32 chown creat execveat faccessat faccessat2 fchdir fchmod fchmodat fchown32 fchownat fstat fstat64 fstatat64 fstatfs64 getcwd getdents64 lchown32 link linkat lstat64 mkdir mkdirat mount newfstatat open openat openat2 readlink readlinkat rename renameat renameat2 rmdir stat64 statfs statfs64 statx symlink symlinkat truncate64 umount2 unlink unlinkat utimensat utimensat_time64",
  data: "close close_range copy_file_range dup dup2 dup3 fadvise64 fadvise64_64 fcntl fcntl64 fdatasync fsync ftruncate64 ioctl _llseek lseek pipe pipe2 pread64 preadv pwrite64 read readv sendfile sendfile64 splice write writev",
  memory: "brk madvise mmap mmap2 mprotect mremap munmap",
  process: "clone clone3 execve exit exit_group fork kill pidfd_open pidfd_send_signal tgkill vfork wait4 waitid waitpid",
  network: "accept accept4 bind connect epoll_create1 epoll_ctl epoll_pwait epoll_wait getpeername getsockname getsockopt listen _newselect poll ppoll ppoll_time64 pselect6 pselect6_time64 recv recvfrom recvmmsg recvmmsg_time64 recvmsg select send sendmmsg sendmsg sendto setsockopt shutdown socket socketpair",
  self: "",
};
const classOf = new Map(Object.entries(classes).flatMap(([key, names]) => names.split(" ").map((name) => [name, key as Class])));

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
function size(text = "0") {
  const n = Number(text);
  return n < 1024 ? count(n, "byte") : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
}
/** The text of a quoted argument, without its quotes and without strace's three dots. */
const word = (arg = "") => (/^"((?:[^"\\]|\\.)*)"/.exec(arg)?.[1] ?? arg).replace(/\\(["\\])/g, "$1");
const has = (flags = "", flag: string) => flags.split("|").includes(flag);

function address(arg = "") {
  const path = /sun_path=(@?"(?:[^"\\]|\\.)*")/.exec(arg);
  if (path) return word(path[1].replace(/^@/, ""));
  const port = /sin6?_port=htons\((\d+)\)/.exec(arg)?.[1];
  const ip = /inet_addr\("([^"]+)"\)/.exec(arg)?.[1];
  const six = /inet_pton\(AF_INET6, "([^"]+)"/.exec(arg)?.[1];
  if (ip) return `${ip}:${port}`;
  if (six) return `[${six}]:${port}`;
  return /AF_NETLINK/.test(arg) ? "the kernel" : "";
}
function access(prot = "") {
  const can = [has(prot, "PROT_READ") && "read", has(prot, "PROT_WRITE") && "write", has(prot, "PROT_EXEC") && "run"].filter(Boolean);
  return can.length === 0 ? "not to be touched" : `to ${can.join(can.length === 3 ? ", " : " and ").replace(/, (\w+)$/, " and $1")}`;
}
const kinds: Record<string, string> = { S_IFREG: "a file", S_IFDIR: "a directory", S_IFLNK: "a symbolic link", S_IFIFO: "a pipe", S_IFSOCK: "a socket", S_IFCHR: "a character device", S_IFBLK: "a block device" };

export function explain(name: string, args: string[], result: string, error: string | null, table: Table, fork: (child: string) => void): Told {
  const ok = error === null;
  const [a = "", b = "", c = "", d = ""] = args;
  const number = /^\d+/.exec(result)?.[0] ?? "";

  // With -y strace names the file itself: 3</etc/hostname>.
  const known = (arg: string) => /^\d+<(.*)>$/.exec(arg)?.[1] ?? table.get(/^\d+/.exec(arg)?.[0] ?? "") ?? "";
  function fd(arg: string) {
    const at = /^-?\d+/.exec(arg)?.[0] ?? arg;
    const what = known(arg);
    return Number(at) < 3 && what.startsWith("standard") ? `${what} (${at})` : what ? `descriptor ${at} (${what})` : `descriptor ${at}`;
  }
  const short = (arg: string) => known(arg) || `descriptor ${/^-?\d+/.exec(arg)?.[0] ?? arg}`;
  const set = (at: string, what: string) => {
    if (ok && at) table.set(at, what);
  };
  // Calls whose names end in "at" have the directory before the path.
  const at = name === "newfstatat" || /at2?(_time64)?$/.test(name) || name === "statx" || name === "fstatat64";
  const path = word(at ? b : a);

  let target = "";
  let says = "";
  let answer = "";

  switch (name) {
    case "execve":
      target = word(a);
      says = `Asks the kernel to replace the program in this process by ${target}.`;
      answer = "It worked: from here on the new program runs.";
      break;
    case "open": case "openat": case "openat2": case "creat": {
      const flags = name === "openat2" ? /flags=([^,}]+)/.exec(c)?.[1] ?? "" : name === "openat" ? c : b;
      target = path;
      const how = has(flags, "O_DIRECTORY") ? "to list it" : has(flags, "O_PATH") ? "only as a place, not to read it" : has(flags, "O_RDWR") ? "to read and write" : has(flags, "O_WRONLY") || name === "creat" ? "to write" : "to read";
      const more = [has(flags, "O_CREAT") && "It is made if it is missing.", has(flags, "O_TRUNC") && "What was in it is thrown away.", has(flags, "O_APPEND") && "Whatever is written goes to its end."].filter(Boolean);
      says = [`Opens ${path} ${how}.`, ...more].join(" ");
      answer = `It is open. From here on ${number} stands for it.`;
      set(number, path);
      break;
    }
    case "close":
      target = short(a);
      says = `Closes ${fd(a)}.`;
      answer = "It is closed, and the number is free for the next file.";
      if (ok) table.delete(/^\d+/.exec(a)?.[0] ?? "");
      break;
    case "read": case "readv": case "pread64": case "recv": case "recvfrom": case "recvmsg":
      target = short(a);
      says = `Reads from ${fd(a)}${/^\d+$/.test(c) ? `, at most ${size(c)}` : ""}.`;
      answer = number === "0" ? (name.startsWith("recv") ? "0: the other side has closed." : "0: there is no more. This is how a program sees the end.") : `${count(Number(number), "byte")} came.`;
      break;
    case "write": case "writev": case "pwrite64": case "send": case "sendto": case "sendmsg":
      target = short(a);
      says = `Writes to ${fd(a)}.`;
      answer = `The kernel took ${count(Number(number), "byte")}.`;
      break;
    case "sendmmsg": case "recvmmsg": case "recvmmsg_time64":
      target = short(a);
      says = `${name === "sendmmsg" ? "Sends" : "Receives"} several messages at once, through ${fd(a)}.`;
      answer = `${count(Number(number), "message")}.`;
      break;
    case "statx": case "stat64": case "lstat64": case "fstat": case "fstat64": case "newfstatat": case "fstatat64": {
      const own = path === "" || name.startsWith("fstat") && !at;
      target = own ? short(a) : path;
      says = `Asks what the kernel knows about ${own ? fd(a) : path}: its type, mode, size and times.`;
      const mode = /st[x]?_mode=(S_IF\w+)\|(0\d+)/.exec(args.join());
      const bytes = /stx?_size=(\d+)/.exec(args.join())?.[1];
      answer = mode ? `It is ${kinds[mode[1]] ?? "there"}, mode ${mode[2].slice(-4)}${mode[1] === "S_IFREG" && bytes ? `, ${size(bytes)}` : ""}.` : "It is there.";
      break;
    }
    case "access": case "faccessat": case "faccessat2": {
      const want = at ? c : b;
      target = path;
      says = want === "F_OK" ? `Asks if ${path} exists.` : `Asks if this user may ${[has(want, "R_OK") && "read", has(want, "W_OK") && "write", has(want, "X_OK") && "run"].filter(Boolean).join(" and ")} ${path}.`;
      answer = "Yes.";
      break;
    }
    case "readlink": case "readlinkat":
      target = path;
      says = `Asks where the symbolic link ${path} points.`;
      answer = `It points to ${word(at ? c : b)}.`;
      break;
    case "getdents64":
      target = short(a);
      says = `Reads names from the directory ${known(a) || `at ${fd(a)}`}.`;
      answer = number === "0" ? "0: there are no more names." : `${/(\d+) entries/.exec(b)?.[1] ?? "Some"} names came.`;
      break;
    case "getcwd":
      says = "Asks which directory it is in.";
      target = word(a);
      answer = `In ${target}.`;
      break;
    case "chdir": target = path; says = `Goes to the directory ${path}.`; answer = "It is there now."; break;
    case "mkdir": case "mkdirat": target = path; says = `Makes the directory ${path}.`; answer = "It is made."; break;
    case "rmdir": case "unlink": case "unlinkat": target = path; says = `Removes the name ${path}.`; answer = "It is gone."; break;
    case "rename": case "renameat": case "renameat2": case "link": case "linkat": case "symlink": case "symlinkat": {
      const to = word(/^(renameat|linkat)/.test(name) ? d : name === "symlinkat" ? c : b);
      const from = name === "symlinkat" ? word(a) : path;
      target = to;
      says = name.startsWith("rename") ? `Gives ${from} the name ${to}.` : `Makes ${to}, ${name.startsWith("sym") ? "a symbolic link" : "a second name"} for ${from}.`;
      answer = "It is done.";
      break;
    }
    case "chmod": case "fchmodat": case "fchmod": target = name === "fchmod" ? short(a) : path; says = `Changes the mode of ${target} to ${at ? c : b}.`; answer = "It is changed."; break;
    case "chown": case "chown32": case "lchown32": case "fchownat": case "fchown32": target = name === "fchown32" ? short(a) : path; says = `Changes the owner of ${target}.`; answer = "It is changed."; break;
    case "statfs": case "statfs64": case "fstatfs64": target = name.startsWith("f") ? short(a) : path; says = `Asks about the filesystem that ${target} is on.`; break;
    case "_llseek": case "lseek":
      target = short(a);
      says = `Moves the position in ${fd(a)}${/SEEK_END/.test(args.at(-1)!) ? `, counted from the end` : ""}.`;
      answer = `The next read or write starts at byte ${/^\[(\d+)\]/.exec(c)?.[1] ?? number}.`;
      break;
    case "dup": case "dup2": case "dup3": {
      const to = number || b;
      target = `${short(a)}, ${short(to)}`;
      says = name === "dup" ? `Asks for a second number for ${fd(a)}.` : `Makes ${b} stand for the same as ${fd(a)}. A shell does this for > and |.`;
      if (name !== "dup") target = `${b} becomes ${short(a)}`;
      else target = short(a);
      answer = `From here on ${to} is the same as ${/^\d+/.exec(a)?.[0]}.`;
      set(to, known(a));
      break;
    }
    case "pipe": case "pipe2": {
      const ends = /\[(\d+)[^,]*, (\d+)/.exec(a);
      says = "Asks for a pipe.";
      target = ends ? `${ends[1]} and ${ends[2]}` : "";
      answer = ends ? `What is written to ${ends[2]} can be read from ${ends[1]}.` : "";
      if (ends) {
        set(ends[1], "the reading end of a pipe");
        set(ends[2], "the writing end of a pipe");
      }
      break;
    }
    case "fcntl": case "fcntl64":
      target = short(a);
      says = b.startsWith("F_DUPFD") ? `Asks for a second number for ${fd(a)}.` : b === "F_SETLK" || b === "F_SETLKW" ? `Locks a part of ${fd(a)}.` : `Asks for, or changes, the settings of ${fd(a)}.`;
      if (b.startsWith("F_DUPFD")) {
        answer = `From here on ${number} is the same.`;
        set(number, known(a));
      }
      break;
    case "ioctl":
      target = short(a);
      says = /^TCGETS/.test(b) ? `Asks for the terminal settings of ${fd(a)}. Programs do this to learn if it is a terminal.`
        : b === "TIOCGWINSZ" ? `Asks how many lines and columns the terminal at ${fd(a)} has.`
          : b === "TIOCGPGRP" ? `Asks which job the terminal at ${fd(a)} listens to.`
          : b === "FIONREAD" ? `Asks how many bytes are waiting at ${fd(a)}.` : `A request that only this kind of device knows, ${b}, to ${fd(a)}.`;
      answer = b === "FIONREAD" ? `${/\d+/.exec(c)?.[0]} bytes.` : /^TCGETS/.test(b) ? "It is a terminal." : "";
      break;
    case "fadvise64": case "fadvise64_64": target = short(a); says = `Tells the kernel how ${fd(a)} will be read, so that it can read ahead.`; break;
    case "fsync": case "fdatasync": target = short(a); says = `Waits until everything written to ${fd(a)} is on the disk.`; answer = "It is on the disk."; break;
    case "sendfile": case "sendfile64": case "copy_file_range": case "splice": target = short(name.startsWith("send") ? b : a); says = "Lets the kernel copy from one descriptor to another, without a visit to the program."; answer = `${size(number)} copied.`; break;

    case "brk":
      says = a === "NULL" ? "Asks where its heap ends, the memory that grows as needed." : `Moves the end of its heap to ${a}, for more memory or less.`;
      target = a === "NULL" ? "" : a;
      answer = `The heap ends at ${result}.`;
      break;
    case "mmap": case "mmap2": {
      const [, , , flags = "", from = ""] = [a, b, c, d, args[4]];
      const fresh = has(flags, "MAP_ANONYMOUS");
      target = fresh ? `${size(b)} of fresh memory` : short(from);
      says = fresh ? `Asks for ${size(b)} of fresh memory, ${access(c)}.` : `Puts ${size(b)} of ${fd(from)} into memory, ${access(c)}. The pages are read from the disk when they are first used.`;
      answer = `It is at ${result}.`;
      break;
    }
    case "munmap": target = size(b); says = `Gives ${size(b)} of memory at ${a} back.`; answer = "It is gone from the program's memory."; break;
    case "mprotect": target = size(b); says = `Changes what may be done with ${size(b)} at ${a}: ${access(c)}.`; answer = "The kernel will see to it."; break;

    case "clone": case "clone3": case "fork": case "vfork": {
      const thread = /CLONE_THREAD/.test(a + b);
      says = thread ? "Starts a new thread of this program." : "Makes a child: a second process that goes on from the same place.";
      answer = `The new ${thread ? "thread" : "process"} is ${number}.`;
      if (ok && number) fork(number);
      break;
    }
    case "wait4": case "waitpid": case "waitid": {
      says = a === "-1" || name === "waitid" ? "Waits for a child to end." : `Waits for its child ${a} to end.`;
      const status = /WEXITSTATUS\(s\) == (\d+)/.exec(b)?.[1];
      const signal = /WTERMSIG\(s\) == (\w+)/.exec(b)?.[1];
      answer = number === "0" && args.join().includes("WNOHANG") ? "None has ended." : `Process ${number} has ended${status ? ` with status ${status}` : signal ? ` by ${signal}` : ""}.`;
      break;
    }
    case "exit": case "exit_group": target = a; says = `Ends the program with status ${a}.`; answer = "There is no answer: nothing is left to return to."; break;
    case "kill": case "tgkill": target = args.at(-1)!; says = b === "0" ? `Asks if process ${a} exists.` : `Sends the signal ${args.at(-1)} to process ${name === "kill" ? a : b}.`; answer = b === "0" ? "Yes." : "It is sent."; break;

    case "socket": {
      const local = /AF_UNIX/.test(a);
      const kind = local ? "a socket to a program on this computer" : /NETLINK/.test(a) ? "a socket to the kernel itself" : `a ${/STREAM/.test(b) ? "TCP" : /DGRAM/.test(b) ? "UDP" : "raw"} socket${/INET6/.test(a) ? ", with IPv6" : ""}`;
      target = kind.replace(/^a /, "");
      says = `Asks for ${kind}.`;
      answer = `From here on ${number} stands for it.`;
      set(number, kind);
      break;
    }
    case "connect": case "bind": {
      target = address(b);
      const udp = known(a).includes("UDP");
      says = name === "bind" ? `Takes the address ${target} for ${fd(a)}.` : udp ? `Says where the packets of ${fd(a)} go: to ${target}. For UDP nothing is sent yet.` : `Connects ${fd(a)} to ${target}.`;
      answer = name === "bind" ? "The address is taken." : udp ? "Noted." : "They are connected.";
      if ((ok || error === "EINPROGRESS") && target) table.set(/^\d+/.exec(a)![0], name === "bind" ? `the socket at ${target}` : `the ${udp ? "UDP socket" : "connection"} to ${target}`);
      break;
    }
    case "listen": target = short(a); says = `Tells the kernel to accept connections for ${fd(a)}.`; answer = "It listens."; break;
    case "accept": case "accept4": {
      const from = address(b);
      target = short(a);
      says = `Takes the next connection from ${fd(a)}. If there is none, it waits here.`;
      answer = `A connection${from ? ` from ${from}` : ""}. From here on ${number} stands for it.`;
      if (!known(a)) set(/^\d+/.exec(a)?.[0] ?? "", "the socket it listens on");
      set(number, from ? `the connection from ${from}` : "the connection it accepted");
      break;
    }
    case "shutdown": target = short(a); says = `Ends the conversation on ${fd(a)}.`; break;
    case "getsockname": case "getpeername": target = address(b) || short(a); says = `Asks for the address of ${name === "getsockname" ? "this" : "the other"} end of ${fd(a)}.`; answer = `It is ${target}.`; break;
    case "setsockopt": target = short(a); says = `Sets ${c || "an option"} on ${fd(a)}.`; break;
    case "getsockopt": {
      target = short(a);
      says = c === "SO_ERROR" ? `Asks how the attempt to connect ${fd(a)} went.` : `Asks for ${c} of ${fd(a)}.`;
      const failed = /\[(E\w+)\]/.exec(d)?.[1];
      if (c === "SO_ERROR" && failed) error = failed;
      else if (c === "SO_ERROR") answer = "It worked.";
      break;
    }
    case "poll": case "ppoll": case "ppoll_time64": case "select": case "_newselect": case "pselect6": case "pselect6_time64": case "epoll_wait": case "epoll_pwait": {
      const watched = [...a.matchAll(/fd=(\d+(?:<[^>]*>)?)/g)].map(([, one]) => one);
      const longest = name === "poll" ? c : name.startsWith("epoll") ? d : "";
      target = watched.length === 1 ? short(watched[0]) : watched.length ? `${watched.length} descriptors` : "";
      says = `Waits until something happens at ${watched.length === 1 ? fd(watched[0]) : watched.length ? `one of ${watched.length} descriptors` : "one of its descriptors"}${longest === "-1" ? ", however long it takes" : longest === "0" ? ", or looks and goes on at once" : /^\d+$/.test(longest) ? `, at most ${count(Number(longest) / 1000, "second")}` : ""}.`;
      answer = /Timeout/.test(result) || number === "0" ? (longest === "0" ? "Nothing yet." : "Timeout: nothing came.") : /revents=\w*POLLERR/.test(result) ? "Something came: an error." : "Something is there.";
      break;
    }

    case "clock_nanosleep": case "clock_nanosleep_time64": case "nanosleep": {
      const time = /tv_sec=(\d+), tv_nsec=(\d+)/.exec(args.join());
      target = time ? `${Number((Number(time[1]) + Number(time[2]) / 1e9).toFixed(3))} s` : "";
      says = `Asks to sleep${target ? ` for ${target}` : ""}.`;
      answer = "The time is over.";
      break;
    }
    case "futex": case "futex_time64": says = /WAKE/.test(b) ? "Wakes threads that wait for a lock." : "Waits for a lock that another thread holds."; break;
    case "getrandom": says = `Asks the kernel for ${size(b)} of random numbers.`; answer = "They came."; break;
    case "uname": says = "Asks for the name and version of the system."; answer = /sysname="(\w+)", nodename="([^"]+)"/.exec(args.join())?.slice(1).join(", ") ?? ""; if (answer) answer += "."; break;
    case "getpid": case "gettid": case "getppid": says = name === "getppid" ? "Asks for the number of its parent." : "Asks for its own number."; answer = `${number}.`; break;
    case "getpgrp": case "getpgid": case "getsid": says = `Asks for the number of its ${name === "getsid" ? "session" : "process group"}.`; answer = `${number}.`; break;
    case "getuid": case "getuid32": case "geteuid": case "geteuid32": says = "Asks as which user it runs."; answer = `User ${number}${number === "0" ? ", root" : ""}.`; break;
    case "getgid": case "getgid32": case "getegid": case "getegid32": says = "Asks for its group."; answer = `Group ${number}.`; break;
    case "setuid32": case "setresuid32": case "setreuid32": case "setgid32": case "setresgid32": case "setregid32": case "setgroups32": target = a; says = `Changes the ${/uid/.test(name) ? "user" : "group"} it runs as.`; break;
    case "getrlimit": case "ugetrlimit": case "prlimit64": case "setrlimit": target = args.find((arg) => arg.startsWith("RLIMIT_")) ?? ""; says = `Asks for, or sets, a limit of the process: ${target}.`; break;
    case "rt_sigaction": target = a; says = `Says what is to happen when ${a} arrives.`; break;
    case "rt_sigprocmask": says = "Says which signals are to wait for a while."; break;
    case "rt_sigreturn": case "sigreturn": says = "Goes back to where the signal had interrupted it."; break;
    case "rt_sigsuspend": case "pause": says = "Waits for a signal."; break;
    case "set_thread_area": case "set_tid_address": case "set_robust_list": case "rseq": case "arch_prctl": says = "Part of every start: the C library gets its thread ready."; answer = name === "set_tid_address" ? `Its number is ${number}.` : "It is done."; break;
    case "prctl": target = a; says = `Asks for, or changes, a setting of the process: ${a}.`; break;
  }
  says ||= `Its manual page explains it: man 2 ${name.replace(/^_/, "").replace(/_time64$|(?<=[a-z])(32|64)$/, "")}.`;

  let harmless = false;
  if (error) {
    const missing = error === "ENOENT";
    harmless = everyday.test(error);
    let why = errors[error] ?? (error.startsWith("ERESTART") ? "A signal arrived while it waited." : "");
    if (missing && /^\/etc\/ld\.so\./.test(target)) [harmless, why] = [true, `${why} That is normal: hardly any system has one.`];
    else if (missing && /\/nscd\/socket$/.test(target)) [harmless, why] = [true, `${why} That is normal: it belongs to nscd, a store of names that few systems have.`];
    else if (missing && /\/locale\//.test(target)) [harmless, why] = [true, `${why} That is normal: the C library tries several names for a language.`];
    answer = `${error}: ${why}`;
  } else if (/^\?/.test(result) && !/^exit/.test(name)) answer = "It had not answered when the trace ended.";
  else answer ||= result === "0" ? "0: it is done." : `${result}.`;
  return { class: classOf.get(name) ?? "self", target, says, answer, error, harmless };
}
