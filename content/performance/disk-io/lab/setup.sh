# after: boot-and-kernel/rescue-modes
# An old, slow disk, a service that writes one line per second to it, and a service that searches in a large file on it.
[[ -e /usr/local/bin/gauge-log ]] || {
  cat > /usr/local/bin/gauge-log <<'END'
#!/usr/bin/python3
"""Write the water level to the disk once per second.

Every line has to be on the disk before the program continues.
O_DSYNC tells the kernel to wait for the disk after each write.
"""
import os, time

flags = os.O_WRONLY | os.O_CREAT | os.O_APPEND | os.O_DSYNC
file = os.open("/srv/gauge/levels.csv", flags, 0o644)
while True:
    level = 2.4 + (time.time() % 600) / 1000
    line = f"{time.strftime('%F %T')},{level:.2f}\n"
    start = time.monotonic()
    os.write(file, line.encode())
    took = time.monotonic() - start
    print(f"line written in {took:.3f} s", flush=True)
    time.sleep(max(0, 1 - took))
END
  cat > /usr/local/bin/tide-search <<'END'
#!/bin/bash
# Search for storm tides in the old records, with eight processes.
# For this course, each process only reads at random places.

# The kernel of gull has a mistake: in the first five minutes after
# the start, a limit for a disk can stop it. So we wait.
while read -r up _ < /proc/uptime; (( ${up%.*} <= 300 )); do sleep 1; done

for i in 1 2 3 4 5 6 7 8; do
  while true; do seek /srv/gauge/tides 100 > /dev/null; done &
done
wait
END
  chmod 755 /usr/local/bin/gauge-log /usr/local/bin/tide-search
}
[[ -e /etc/systemd/system/old-disk.service ]] || {
  echo nbd > /etc/modules-load.d/nbd.conf
  echo 'options nbd nbds_max=1' > /etc/modprobe.d/nbd.conf
  cat > /etc/systemd/system/old-disk.service <<'END'
[Unit]
Description=The old hard disk from the harbour office
DefaultDependencies=no
After=systemd-modules-load.service local-fs.target
Conflicts=shutdown.target

[Service]
ExecStart=/usr/local/sbin/hdd /dev/nbd0 /var/tmp/old-disk.img 256
ExecStartPost=/bin/sleep 0.3

[Install]
WantedBy=multi-user.target
END
  cat > /etc/systemd/system/srv-gauge.mount <<'END'
[Unit]
Description=The files on the old hard disk
Requires=old-disk.service
After=old-disk.service

[Mount]
What=/dev/nbd0
Where=/srv/gauge
Type=ext4

[Install]
WantedBy=multi-user.target
END
  cat > /etc/systemd/system/gauge-log.service <<'END'
[Unit]
Description=Write the water level to the disk once per second
Requires=srv-gauge.mount
After=srv-gauge.mount

[Service]
ExecStart=/usr/local/bin/gauge-log
User=station

[Install]
WantedBy=multi-user.target
END
  cat > /etc/systemd/system/tide-search.service <<'END'
[Unit]
Description=Search for storm tides in the old records
Requires=srv-gauge.mount
After=srv-gauge.mount

[Service]
ExecStart=/usr/local/bin/tide-search
DynamicUser=yes

[Install]
WantedBy=multi-user.target
END
  for unit in old-disk.service srv-gauge.mount gauge-log.service tide-search.service; do
    ln -sf "/etc/systemd/system/$unit" "/etc/systemd/system/multi-user.target.wants/$unit"
  done
}
[[ -e /var/tmp/old-disk.img ]] || {
  mkdir -p /var/tmp/gauge /srv/gauge
  yes '1953-02-01 03:00,4.55' | head -c 40M > /var/tmp/gauge/tides
  chown -R station: /var/tmp/gauge
  truncate -s 256M /var/tmp/old-disk.img
  mkfs.ext4 -q -F -b 4096 -E nodiscard,lazy_itable_init=0,lazy_journal_init=0,root_owner="$(id -u station):$(id -g station)" -d /var/tmp/gauge /var/tmp/old-disk.img
  rm -r /var/tmp/gauge
}
modprobe nbd nbds_max=1
systemctl start old-disk srv-gauge.mount gauge-log tide-search
