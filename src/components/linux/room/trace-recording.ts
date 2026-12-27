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
  dns: String.raw`     0.001065 statx(AT_FDCWD, "/etc/resolv.conf", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=95, ...}) = 0
     0.001229 openat(AT_FDCWD, "/etc/host.conf", O_RDONLY|O_CLOEXEC) = 3
     0.001422 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=9, ...}) = 0
     0.001054 read(3, "multi on\n", 4096) = 9
     0.006231 read(3, "", 4096)         = 0
     0.001925 close(3)                  = 0
     0.001513 futex(0xb7f14a54, FUTEX_WAKE_PRIVATE, 2147483647) = 0
     0.003003 openat(AT_FDCWD, "/etc/resolv.conf", O_RDONLY|O_CLOEXEC) = 3
     0.001816 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=95, ...}) = 0
     0.004556 read(3, "nameserver 10.20.0.9\nsearch stat"..., 4096) = 95
     0.001992 read(3, "", 4096)         = 0
     0.001003 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=95, ...}) = 0
     0.005883 close(3)                  = 0
     0.001722 socket(AF_UNIX, SOCK_STREAM|SOCK_CLOEXEC|SOCK_NONBLOCK, 0) = 3
     0.000823 connect(3, {sa_family=AF_UNIX, sun_path="/var/run/nscd/socket"}, 110) = -1 ENOENT (No such file or directory)
     0.001112 close(3)                  = 0
     0.001573 socket(AF_UNIX, SOCK_STREAM|SOCK_CLOEXEC|SOCK_NONBLOCK, 0) = 3
     0.001763 connect(3, {sa_family=AF_UNIX, sun_path="/var/run/nscd/socket"}, 110) = -1 ENOENT (No such file or directory)
     0.001594 close(3)                  = 0
     0.001076 statx(AT_FDCWD, "/etc/nsswitch.conf", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=494, ...}) = 0
     0.001977 statx(AT_FDCWD, "/", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=STATX_ATTR_MOUNT_ROOT, stx_mode=S_IFDIR|0755, stx_size=4096, ...}) = 0
     0.000815 openat(AT_FDCWD, "/etc/nsswitch.conf", O_RDONLY|O_CLOEXEC) = 3
     0.001019 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=494, ...}) = 0
     0.000632 read(3, "# /etc/nsswitch.conf\n#\n# Example"..., 4096) = 494
     0.000681 read(3, "", 4096)         = 0
     0.001074 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=494, ...}) = 0
     0.001959 close(3)                  = 0
     0.000497 openat(AT_FDCWD, "/etc/hosts", O_RDONLY|O_CLOEXEC) = 3
     0.001909 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=99, ...}) = 0
     0.001520 _llseek(3, 0, [0], SEEK_SET) = 0
     0.001381 read(3, "127.0.0.1\tlocalhost\n127.0.1.1\tgu"..., 4096) = 99
     0.002387 read(3, "", 4096)         = 0
     0.000940 close(3)                  = 0
     0.001811 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 3
     0.004155 setsockopt(3, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.003207 connect(3, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.9")}, 16) = 0
     0.002864 poll([{fd=3, events=POLLOUT}], 1, 0) = 1 ([{fd=3, revents=POLLOUT}])
     0.001602 send(3, "\27#\1\0\0\1\0\0\0\0\0\0\4desk\7station\10intern"..., 39, MSG_NOSIGNAL) = 39
     0.003904 poll([{fd=3, events=POLLIN}], 1, 1000) = 0 (Timeout)
     1.002786 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 6
     0.001074 setsockopt(6, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.000532 connect(6, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, 16) = 0
     0.000608 poll([{fd=6, events=POLLOUT}], 1, 0) = 1 ([{fd=6, revents=POLLOUT}])
     0.001792 send(6, "\27#\1\0\0\1\0\0\0\0\0\0\4desk\7station\10intern"..., 39, MSG_NOSIGNAL) = 39
     0.004710 poll([{fd=6, events=POLLIN}], 1, 1000) = 1 ([{fd=6, revents=POLLIN}])
     0.001095 ioctl(6, FIONREAD, [137]) = 0
     0.000569 recvfrom(6, "\27#\205\200\0\1\0\0\0\1\0\0\4desk\7station\10intern"..., 1024, 0, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, [28 => 16]) = 137
     0.001159 close(3)                  = 0
     0.000956 close(6)                  = 0
     0.000858 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 3
     0.001517 setsockopt(3, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.001390 connect(3, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.9")}, 16) = 0
     0.001066 poll([{fd=3, events=POLLOUT}], 1, 0) = 1 ([{fd=3, revents=POLLOUT}])
     0.000589 send(3, "\22#\1\0\0\1\0\0\0\0\0\0\4desk\0\0\34\0\1", 22, MSG_NOSIGNAL) = 22
     0.000846 poll([{fd=3, events=POLLIN}], 1, 1000) = 0 (Timeout)
     1.054162 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 6
     0.012578 setsockopt(6, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.015287 connect(6, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, 16) = 0
     0.009240 poll([{fd=6, events=POLLOUT}], 1, 0) = 1 ([{fd=6, revents=POLLOUT}])
     0.000925 send(6, "\22#\1\0\0\1\0\0\0\0\0\0\4desk\0\0\34\0\1", 22, MSG_NOSIGNAL) = 22
     0.008687 poll([{fd=6, events=POLLIN}], 1, 1000) = 1 ([{fd=6, revents=POLLIN}])
     0.003271 ioctl(6, FIONREAD, [103]) = 0
     0.001537 recvfrom(6, "\22#\201\203\0\1\0\0\0\1\0\0\4desk\0\0\34\0\1\0\0\6\0\1\0\0\1,\0"..., 1024, 0, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, [28 => 16]) = 103
     0.003150 close(3)                  = 0
     0.001095 close(6)                  = 0
     0.009073 statx(AT_FDCWD, "/etc/resolv.conf", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=95, ...}) = 0
     0.002417 statx(AT_FDCWD, "/etc/nsswitch.conf", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=494, ...}) = 0
     0.003957 openat(AT_FDCWD, "/etc/hosts", O_RDONLY|O_CLOEXEC) = 3
     0.004720 statx(3, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFREG|0644, stx_size=99, ...}) = 0
     0.002593 _llseek(3, 0, [0], SEEK_SET) = 0
     0.001819 read(3, "127.0.0.1\tlocalhost\n127.0.1.1\tgu"..., 4096) = 99
     0.003946 read(3, "", 4096)         = 0
     0.001851 close(3)                  = 0
     0.002163 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 3
     0.004161 setsockopt(3, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.002345 connect(3, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.9")}, 16) = 0
     0.003008 poll([{fd=3, events=POLLOUT}], 1, 0) = 1 ([{fd=3, revents=POLLOUT}])
     0.007307 send(3, "\31E\1\0\0\1\0\0\0\0\0\0\4desk\7station\10intern"..., 39, MSG_NOSIGNAL) = 39
     0.005830 poll([{fd=3, events=POLLIN}], 1, 1000) = 0 (Timeout)
     1.008084 socket(AF_INET, SOCK_DGRAM|SOCK_CLOEXEC|SOCK_NONBLOCK, IPPROTO_IP) = 6
     0.000874 setsockopt(6, SOL_IP, IP_RECVERR, [1], 4) = 0
     0.000450 connect(6, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, 16) = 0
     0.000491 poll([{fd=6, events=POLLOUT}], 1, 0) = 1 ([{fd=6, revents=POLLOUT}])
     0.001041 send(6, "\31E\1\0\0\1\0\0\0\0\0\0\4desk\7station\10intern"..., 39, MSG_NOSIGNAL) = 39
     0.002503 poll([{fd=6, events=POLLIN}], 1, 1000) = 1 ([{fd=6, revents=POLLIN}])
     0.001551 ioctl(6, FIONREAD, [76])  = 0
     0.001286 recvfrom(6, "\31E\205\200\0\1\0\1\0\0\0\0\4desk\7station\10intern"..., 1024, 0, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("10.20.0.1")}, [28 => 16]) = 76
     0.000868 close(3)                  = 0
     0.001464 close(6)                  = 0
     0.002429 statx(1, "", AT_STATX_SYNC_AS_STAT|AT_NO_AUTOMOUNT|AT_EMPTY_PATH, STATX_BASIC_STATS, {stx_mask=STATX_BASIC_STATS|STATX_MNT_ID, stx_attributes=0, stx_mode=S_IFIFO|0600, stx_size=0, ...}) = 0
     0.002620 write(1, "10.20.0.3       desk.station.int"..., 38) = 38
     0.002881 exit_group(0)             = ?
     0.008437 +++ exited with 0 +++`,
};
