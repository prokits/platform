import { readProcesses } from "./processes";

// The login branch on gull after `sleep 60 &`. Start times are ticks since boot.
export const recordedProcesses = readProcesses([
  1798534747, 59,
  1, 0, 39, "S", "root", "systemd", "/sbin/init", 1, "/", "/usr/lib/systemd/systemd", 0, 8,
  0, "/dev/null", 1, "/dev/null", 2, "/dev/null", 3, "/dev/kmsg", 4, "anon_inode:[eventpoll]",
  5, "anon_inode:[signalfd]", 6, "anon_inode:inotify", 7, "/sys/fs/cgroup",
  506, 1, 4357, "S", "root", "login", "login -- learner", 1, "/", "/usr/bin/login", 0, 1, 7, "/run/systemd/sessions/3.ref",
  526, 506, 4673, "S", "learner", "bash", "-bash", 1, "/home/learner", "/usr/bin/bash", 1088, 4,
  0, "/dev/ttyS0", 1, "/dev/ttyS0", 2, "/dev/ttyS0", 255, "/dev/ttyS0",
  669, 526, 5425, "S", "learner", "sleep", "sleep 60", 1, "/home/learner", "/usr/bin/sleep", 1088, 3,
  0, "/dev/ttyS0", 1, "/dev/ttyS0", 2, "/dev/ttyS0", "",
].join("\0"));
