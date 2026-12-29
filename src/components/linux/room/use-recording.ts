// One second on gull, 28 December 2026: three programs that compute without end. Shortened to the lines that are read.
export const recordedUse = `==> /proc/uptime <==
99.62 12.03
==> /proc/stat <==
cpu  4121 0 3758 1203 130 0 0 0 0 0
cpu0 4121 0 3758 1203 130 0 0 0 0 0
procs_running 4
==> /proc/pressure/cpu <==
some avg10=36.88 avg60=39.71 avg300=15.63 total=56530520
full avg10=0.00 avg60=0.00 avg300=0.00 total=0
==> /proc/pressure/memory <==
some avg10=0.00 avg60=0.00 avg300=0.00 total=0
full avg10=0.00 avg60=0.00 avg300=0.00 total=0
==> /proc/pressure/io <==
some avg10=1.58 avg60=1.95 avg300=0.71 total=2761724
full avg10=0.56 avg60=0.69 avg300=0.25 total=1064167
==> /proc/vmstat <==
pswpin 0
pswpout 0
oom_kill 0
==> /proc/meminfo <==
MemTotal:         227304 kB
MemAvailable:     187824 kB
==> /proc/diskstats <==
   8       0 sda 2414 1636 164394 1817 732 409 15328 1115 0 0 2932 0 0 0 0 0 0
   8      16 sdb 129 0 3936 46 0 0 0 0 0 0 46 0 0 0 0 0 0
==> /proc/net/dev <==
Inter-|   Receive                                                |  Transmit
 face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed
    lo:       0       0    0    0    0     0          0         0        0       0    0    0    0     0       0          0
  eth0:       0       0    0    0    0     0          0         0      726       9    0    0    0     0       0          0
==> /proc/net/snmp <==
Tcp: RtoAlgorithm RtoMin RtoMax MaxConn ActiveOpens PassiveOpens AttemptFails EstabResets CurrEstab InSegs OutSegs RetransSegs InErrs OutRsts InCsumErrors
Tcp: 1 200 120000 -1 0 0 0 0 0 0 0 0 0 0 0
=== 
==> /proc/uptime <==
100.75 12.03
==> /proc/stat <==
cpu  4232 0 3759 1203 130 0 0 0 0 0
cpu0 4232 0 3759 1203 130 0 0 0 0 0
procs_running 4
==> /proc/pressure/cpu <==
some avg10=48.14 avg60=41.65 avg300=16.20 total=57656070
full avg10=0.00 avg60=0.00 avg300=0.00 total=0
==> /proc/pressure/memory <==
some avg10=0.00 avg60=0.00 avg300=0.00 total=0
full avg10=0.00 avg60=0.00 avg300=0.00 total=0
==> /proc/pressure/io <==
some avg10=1.48 avg60=1.92 avg300=0.71 total=2798133
full avg10=0.45 avg60=0.67 avg300=0.25 total=1064167
==> /proc/vmstat <==
pswpin 0
pswpout 0
oom_kill 0
==> /proc/meminfo <==
MemTotal:         227304 kB
MemAvailable:     187832 kB
==> /proc/diskstats <==
   8       0 sda 2414 1636 164394 1817 732 409 15328 1115 0 0 2932 0 0 0 0 0 0
   8      16 sdb 129 0 3936 46 0 0 0 0 0 0 46 0 0 0 0 0 0
==> /proc/net/dev <==
Inter-|   Receive                                                |  Transmit
 face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed
    lo:       0       0    0    0    0     0          0         0        0       0    0    0    0     0       0          0
  eth0:       0       0    0    0    0     0          0         0      726       9    0    0    0     0       0          0
==> /proc/net/snmp <==
Tcp: RtoAlgorithm RtoMin RtoMax MaxConn ActiveOpens PassiveOpens AttemptFails EstabResets CurrEstab InSegs OutSegs RetransSegs InErrs OutRsts InCsumErrors
Tcp: 1 200 120000 -1 0 0 0 0 0 0 0 0 0 0 0
=== 
0 0
`;
