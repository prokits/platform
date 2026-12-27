import { readGroups } from "./cgroups";

// Selected branches on gull after setting MemoryMax=40M and CPUQuota=50%
// on ssh.service. The earlier counters give the CPU share over one interval.
const previous = readGroups([
  64.28,
  "/", 1, 59380000, "", "", "", "", "", "", "", 0,
  "/init.scope", 22, 11472182, "", "", "", "", "", "", "", 0,
  "/system.slice", 65, 28707453, "", "", "", "", "", "", "", 0,
  "/system.slice/cron.service", 1868, 247704, "", "", "", "", "", "", "", 0,
  "/system.slice/dbus.service", 1911, 1171568, "", "", "", "", "", "", "", 0,
  "/system.slice/ssh.service", 2040, 921271, "", "", "", "", "", "", "", 0,
  "/system.slice/system-serial\\x2dgetty.slice", 151, 295193, "", "", "", "", "", "", "", 0,
  "/system.slice/system-serial\\x2dgetty.slice/serial-getty@ttyS0.service", 2126, 295193, "", "", "", "", "", "", "", 0,
  "/system.slice/systemd-journald.service", 776, 1444141, "", "", "", "", "", "", "", 0,
  "/system.slice/systemd-logind.service", 1997, 759232, "", "", "", "", "", "", "", 0,
  "/system.slice/systemd-udevd.service", 1378, 4517641, "", "", "", "", "", "", "", 0,
  "/system.slice/systemd-udevd.service/udev", 1421, 4517641, "", "", "", "", "", "", "", 0,
  "/user.slice", 237, 4371645, "", "", "", "", "", "", "", 0,
  "/user.slice/user-1000.slice", 2164, 4371645, "", "", "", "", "", "", "", 0,
  "/user.slice/user-1000.slice/session-3.scope", 2412, 3456135, "", "", "", "", "", "", "", 0,
  "/user.slice/user-1000.slice/user@1000.service", 2245, 807376, "", "", "", "", "", "", "", 0,
  "/user.slice/user-1000.slice/user@1000.service/app.slice", 2331, 58849, "", "", "", "", "", "", "", 0,
  "/user.slice/user-1000.slice/user@1000.service/app.slice/ssh-agent.socket", 2374, 58849, "", "", "", "", "", "", "", 0,
  "/user.slice/user-1000.slice/user@1000.service/init.scope", 2288, 748527, "", "", "", "", "", "", "", 0,
].join("\0"));

export const recordedGroups = readGroups([
  64.69,
  "/", "1", 59784000, "", "", "", "", "", "", "", 58, 2, "kthreadd", 3, "rcu_gp", 4, "rcu_par_gp", 5, "slub_flushwq", 6, "netns", 7, "kworker/0:0-events", 8, "kworker/0:0H-kblockd", 9, "kworker/u4:0-ext4-rsv-conversion", 10, "mm_percpu_wq", 11, "rcu_tasks_kthread", 12, "rcu_tasks_rude_kthread", 13, "rcu_tasks_trace_kthread", 14, "ksoftirqd/0", 15, "rcu_preempt", 16, "migration/0", 17, "kworker/0:1-ata_sff", 18, "cpuhp/0", 19, "kdevtmpfs", 20, "inet_frag_wq", 21, "kauditd", 22, "khungtaskd", 23, "kworker/u4:1-ext4-rsv-conversion", 24, "oom_reaper", 25, "writeback", 26, "kworker/u4:2-ext4-rsv-conversion", 27, "kcompactd0", 28, "ksmd", 29, "kintegrityd", 30, "kblockd", 31, "blkcg_punt_bio", 32, "tpm_dev_wq", 33, "edac-poller", 34, "devfreq_wq", 35, "kworker/u4:3-events_unbound", 36, "quota_events_un", 37, "kworker/0:1H-kblockd", 38, "kswapd0", 44, "kthrotld", 48, "kworker/0:2-events", 49, "mld", 50, "ipv6_addrconf", 55, "kstrp", 60, "zswap-shrink", 61, "kworker/u5:0", 117, "ata_sff", 118, "scsi_eh_0", 119, "scsi_tmf_0", 120, "scsi_eh_1", 121, "scsi_tmf_1", 122, "kworker/u4:4", 146, "md", 155, "raid5wq", 176, "jbd2/sda-8", 177, "ext4-rsv-conver", 295, "psimon", 410, "kworker/0:3-inet_frag_wq", 421, "kworker/0:2H-kblockd", 695, "psimon",
  "/init.scope", "22", 11472182, "3862528", "max", "1", "493", "max 100000", "100", "", 1, 1, "/sbin/init",
  "/system.slice", "65", 29127917, "34918400", "max", "14", "max", "max 100000", "100", "", 0,
  "/system.slice/cron.service", "1868", 248231, "2203648", "max", "7", "493", "max 100000", "100", "", 7, 444, "/usr/sbin/cron -f", 455, "/usr/sbin/CRON -f", 456, "/usr/sbin/CRON -f", 474, "/bin/sh -c /usr/local/bin/station-collect", 475, "/bin/sh -c /usr/local/bin/station-api", 477, "/usr/local/bin/station-api", 479, "/usr/local/bin/station-collect",
  "/system.slice/dbus.service", "1911", 1171568, "1331200", "max", "1", "493", "max 100000", "100", "", 1, 445, "/usr/bin/dbus-daemon --system --address=systemd: --nofork --nopidfile --systemd-activation --syslog-only",
  "/system.slice/ssh.service", "2040", 921271, "3502080", "41943040", "1", "493", "50000 100000", "100", "", 1, 508, "sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups",
  "/system.slice/system-serial\\x2dgetty.slice", "151", 295193, "905216", "max", "0", "max", "max 100000", "100", "", 0,
  "/system.slice/system-serial\\x2dgetty.slice/serial-getty@ttyS0.service", "2126", 295193, "901120", "max", "0", "493", "", "", "", 0,
  "/system.slice/systemd-journald.service", "776", 1444141, "4956160", "max", "1", "493", "max 100000", "100", "", 1, 221, "/usr/lib/systemd/systemd-journald",
  "/system.slice/systemd-logind.service", "1997", 759232, "1298432", "max", "1", "493", "max 100000", "100", "", 1, 447, "/usr/lib/systemd/systemd-logind",
  "/system.slice/systemd-udevd.service", "1378", 4517641, "1601536", "max", "1", "max", "max 100000", "100", "", 0,
  "/system.slice/systemd-udevd.service/udev", "1421", 4517641, "", "", "", "", "", "", "", 1, 244, "/usr/lib/systemd/systemd-udevd",
  "/user.slice", "237", 4371645, "14127104", "max", "4", "max", "max 100000", "100", "", 0,
  "/user.slice/user-1000.slice", "2164", 4371645, "14123008", "max", "4", "1085", "max 100000", "100", "", 0,
  "/user.slice/user-1000.slice/session-3.scope", "2412", 3456135, "11644928", "max", "2", "max", "max 100000", "100", "", 2, 504, "login -- learner", 525, "-bash",
  "/user.slice/user-1000.slice/user@1000.service", "2245", 807376, "2469888", "max", "2", "max", "max 100000", "100", "", 0,
  "/user.slice/user-1000.slice/user@1000.service/app.slice", "2331", 58849, "4096", "max", "0", "max", "max 100000", "100", "", 0,
  "/user.slice/user-1000.slice/user@1000.service/app.slice/ssh-agent.socket", "2374", 58849, "0", "max", "0", "493", "", "", "", 0,
  "/user.slice/user-1000.slice/user@1000.service/init.scope", "2288", 748527, "81920", "max", "2", "493", "max 100000", "100", "", 2, 516, "/usr/lib/systemd/systemd --user", 518, "(sd-pam)",
].join("\0"), previous);
