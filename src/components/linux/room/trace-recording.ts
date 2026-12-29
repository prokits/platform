// Written by strace on gull, 28 December 2026.
export const recordedTraces = {
  /** station-api --check as the user station, who may not read 40-alerts.conf: 17.2. */
  api: String.raw`810   execve("/usr/local/bin/station-api", ["/usr/local/bin/station-api", "--check"], 0xbf910c30 /* 7 vars */) = 0
810   access("/etc/ld.so.preload", R_OK) = -1 ENOENT (No such file or directory)
810   openat(AT_FDCWD, "/etc/ld.so.cache", O_RDONLY|O_LARGEFILE|O_CLOEXEC) = 3
810   statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=15799, ...}) = 0
810   openat(AT_FDCWD, "/lib/i386-linux-gnu/libc.so.6", O_RDONLY|O_LARGEFILE|O_CLOEXEC) = 3
810   statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0755, stx_size=2310908, ...}) = 0
810   openat(AT_FDCWD, "/etc/station/station.conf", O_RDONLY|O_LARGEFILE) = 3
810   statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=290, ...}) = 0
810   openat(AT_FDCWD, "/etc/station/api.d", O_RDONLY|O_NONBLOCK|O_LARGEFILE|O_CLOEXEC|O_DIRECTORY) = 3
810   statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFDIR|0755, stx_size=4096, ...}) = 0
810   openat(AT_FDCWD, "/etc/station/api.d/10-cache.conf", O_RDONLY|O_LARGEFILE) = 3
810   statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=12, ...}) = 0
810   openat(AT_FDCWD, "/etc/station/api.d/40-alerts.conf", O_RDONLY|O_LARGEFILE) = -1 EACCES (Permission denied)
810   write(2, "station-api: cannot load configu"..., 39) = 39
810   +++ exited with 1 +++`,
  /** What station-api does for one request, with strace -r -p. */
  request: String.raw`     0.000000 accept4(3, NULL, NULL, SOCK_CLOEXEC) = 4
     2.274987 read(4, "GET /latest HTTP/1.1\r\nHost: 127."..., 2047) = 84
     0.002904 openat(AT_FDCWD, "/etc/localtime", O_RDONLY|O_CLOEXEC) = 5
     0.001187 statx(5, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=114, ...}) = 0
     0.000992 statx(5, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=114, ...}) = 0
     0.000919 read(5, "TZif2\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0"..., 4096) = 114
     0.001383 _llseek(5, -60, [54], SEEK_CUR) = 0
     0.001200 read(5, "TZif2\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0"..., 4096) = 60
     0.000818 close(5)                  = 0
     0.000685 openat(AT_FDCWD, "/var/lib/station/readings/2027-01-05.csv", O_RDONLY|O_LARGEFILE|O_CLOEXEC) = 5
     0.000762 statx(5, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=165139, ...}) = 0
     0.000945 _llseek(5, -1024, [164115], SEEK_END) = 0
     0.000987 read(5, "1014.3,2.0,ok\n2027-01-05T08:55:1"..., 1024) = 1024
     0.000636 close(5)                  = 0
     0.000913 write(4, "HTTP/1.1 200 OK\r\nServer: station"..., 112) = 112
     0.002720 write(4, "{\"time\":\"2027-01-05T09:00:20Z\",\""..., 136) = 136
     0.007809 close(4)                  = 0
     0.001695 accept4(3, NULL, NULL, SOCK_CLOEXEC <detached ...>`,
  /** The second half of strace -r getent hosts desk, with a first name server that does not answer: 23.2. */
  dns: String.raw`     0.000667 statx(AT_FDCWD, "/etc/resolv.conf", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=66, ...}) = 0
     0.000690 openat(AT_FDCWD, "/etc/host.conf", O_RDONLY|O_CLOEXEC) = 3
     0.000489 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=9, ...}) = 0
     0.000555 read(3, "multi on\n", 4096) = 9
     0.000440 read(3, "", 4096)         = 0
     0.000426 close(3)                  = 0
     0.000367 brk(0x20c1000)            = 0x20c1000
     0.000423 futex(0xb7fb5a54, FUTEX_WAKE_PRIVATE, 2147483647) = 0
     0.000379 openat(AT_FDCWD, "/etc/resolv.conf", O_RDONLY|O_CLOEXEC) = 3
     0.000570 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=66, ...}) = 0
     0.000676 read(3, "search station.internal\nnameserv"..., 4096) = 66
     0.000482 read(3, "", 4096)         = 0
     0.000374 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=66, ...}) = 0
     0.000580 close(3)                  = 0
     0.000456 socket(AF_UNIX, SOCK_STREAM|SOCK_CLOEXEC|SOCK_NONBLOCK, 0) = 3
     0.000472 connect(3, {sa_family=AF_UNIX, sun_path="/var/run/nscd/socket"}, 110) = -1 ENOENT (No such file or directory)
     0.000538 close(3)                  = 0
     0.000573 socket(AF_UNIX, SOCK_STREAM|SOCK_CLOEXEC|SOCK_NONBLOCK, 0) = 3
     0.001533 connect(3, {sa_family=AF_UNIX, sun_path="/var/run/nscd/socket"}, 110) = -1 ENOENT (No such file or directory)
     0.000491 close(3)                  = 0
     0.000400 statx(AT_FDCWD, "/etc/nsswitch.conf", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=494, ...}) = 0
     0.000599 statx(AT_FDCWD, "/", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=STATX_ATTR_MOUNT_ROOT, stx_mode=S_IFDIR|0755, stx_size=4096, ...}) = 0
     0.000617 openat(AT_FDCWD, "/etc/nsswitch.conf", O_RDONLY|O_CLOEXEC) = 3
     0.002291 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=494, ...}) = 0
     0.000584 read(3, "# /etc/nsswitch.conf\n#\n# Example"..., 4096) = 494
     0.000597 read(3, "", 4096)         = 0
     0.000418 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=494, ...}) = 0
     0.000670 close(3)                  = 0
     0.000429 openat(AT_FDCWD, "/etc/hosts", O_RDONLY|O_CLOEXEC) = 3
     0.000491 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=62, ...}) = 0
     0.000563 _llseek(3, 0, [0], SEEK_SET) = 0
     0.000439 read(3, "127.0.0.1\tlocalhost\n\n::1\tlocalho"..., 4096) = 62
     0.000580 read(3, "", 4096)         = 0
     0.000384 close(3)                  = 0
     0.000564 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 3
     0.000626 setsockopt(3, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.000476 connect(3, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.9")}, 16) = 0
     0.000563 poll([{fd=3, events=POLLOUT}], 1, 0) = 1 ([{fd=3, revents=POLLOUT}])
     0.000578 send(3, "\352a\1\0\0\1\0\0\0\0\0\0\4desk\7station\10intern"..., 39, MSG_NOSIGNAL) = 39
     0.001616 poll([{fd=3, events=POLLIN}], 1, 5000) = 1 ([{fd=3, revents=POLLERR}])
     3.066601 close(3)                  = 0
     0.002244 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 3
     0.005137 setsockopt(3, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.004221 connect(3, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, 16) = 0
     0.002017 poll([{fd=3, events=POLLOUT}], 1, 0) = 1 ([{fd=3, revents=POLLOUT}])
     0.001438 send(3, "\352a\1\0\0\1\0\0\0\0\0\0\4desk\7station\10intern"..., 39, MSG_NOSIGNAL) = 39
     0.006844 poll([{fd=3, events=POLLIN}], 1, 5000) = 1 ([{fd=3, revents=POLLIN}])
     0.003173 ioctl(3, FIONREAD, [137]) = 0
     0.000914 recvfrom(3, "\352a\205\200\0\1\0\0\0\1\0\0\4desk\7station\10intern"..., 1024, 0, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, [28 => 16]) = 137
     0.004267 close(3)                  = 0
     0.000839 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 3
     0.000870 setsockopt(3, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.000687 connect(3, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.9")}, 16) = 0
     0.001128 poll([{fd=3, events=POLLOUT}], 1, 0) = 1 ([{fd=3, revents=POLLOUT}])
     0.000828 send(3, "I\276\1\0\0\1\0\0\0\0\0\0\4desk\0\0\34\0\1", 22, MSG_NOSIGNAL) = 22
     0.001172 poll([{fd=3, events=POLLIN}], 1, 5000) = 1 ([{fd=3, revents=POLLERR}])
     3.065473 close(3)                  = 0
     0.002222 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 3
     0.001732 setsockopt(3, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.001815 connect(3, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, 16) = 0
     0.001577 poll([{fd=3, events=POLLOUT}], 1, 0) = 1 ([{fd=3, revents=POLLOUT}])
     0.001687 send(3, "I\276\1\0\0\1\0\0\0\0\0\0\4desk\0\0\34\0\1", 22, MSG_NOSIGNAL) = 22
     0.002749 poll([{fd=3, events=POLLIN}], 1, 5000) = 1 ([{fd=3, revents=POLLIN}])
     0.001507 ioctl(3, FIONREAD, [103]) = 0
     0.001602 recvfrom(3, "I\276\201\203\0\1\0\0\0\1\0\0\4desk\0\0\34\0\1\0\0\6\0\1\0\0\1,\0"..., 1024, 0, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, [28 => 16]) = 103
     0.001607 close(3)                  = 0
     0.001261 statx(AT_FDCWD, "/etc/resolv.conf", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=66, ...}) = 0
     0.001400 statx(AT_FDCWD, "/etc/nsswitch.conf", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=494, ...}) = 0
     0.001429 openat(AT_FDCWD, "/etc/hosts", O_RDONLY|O_CLOEXEC) = 3
     0.001096 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=62, ...}) = 0
     0.001028 _llseek(3, 0, [0], SEEK_SET) = 0
     0.000833 read(3, "127.0.0.1\tlocalhost\n\n::1\tlocalho"..., 4096) = 62
     0.001101 read(3, "", 4096)         = 0
     0.000819 close(3)                  = 0
     0.000794 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 3
     0.000864 setsockopt(3, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.000745 connect(3, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.9")}, 16) = 0
     0.000886 poll([{fd=3, events=POLLOUT}], 1, 0) = 1 ([{fd=3, revents=POLLOUT}])
     0.001156 send(3, "D\313\1\0\0\1\0\0\0\0\0\0\4desk\7station\10intern"..., 39, MSG_NOSIGNAL) = 39
     0.001313 poll([{fd=3, events=POLLIN}], 1, 5000) = 1 ([{fd=3, revents=POLLERR}])
     3.073246 close(3)                  = 0
     0.001869 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 3
     0.002448 setsockopt(3, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.001716 connect(3, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, 16) = 0
     0.001623 poll([{fd=3, events=POLLOUT}], 1, 0) = 1 ([{fd=3, revents=POLLOUT}])
     0.001222 send(3, "D\313\1\0\0\1\0\0\0\0\0\0\4desk\7station\10intern"..., 39, MSG_NOSIGNAL) = 39
     0.005532 poll([{fd=3, events=POLLIN}], 1, 5000) = 1 ([{fd=3, revents=POLLIN}])
     0.002231 ioctl(3, FIONREAD, [76])  = 0
     0.001063 recvfrom(3, "D\313\205\200\0\1\0\1\0\0\0\0\4desk\7station\10intern"..., 1024, 0, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, [28 => 16]) = 76
     0.005077 close(3)                  = 0
     0.001555 statx(1, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFCHR|0600, stx_size=0, ...}) = 0
     0.001152 ioctl(1, TCGETS, {c_iflag=ICRNL|IXON|IXOFF|IMAXBEL|IUTF8, c_oflag=NL0|CR0|TAB0|BS0|VT0|FF0|OPOST|ONLCR, c_cflag=B9600|CS8|CREAD|HUPCL|CLOCAL, c_lflag=ISIG|ICANON|ECHO|ECHOE|ECHOK|IEXTEN|ECHOCTL|ECHOKE, ...}) = 0
     0.001518 write(1, "10.20.0.3       desk.station.int"..., 38) = 38
     0.001262 exit_group(0)             = ?
     0.001879 +++ exited with 0 +++`,
};
