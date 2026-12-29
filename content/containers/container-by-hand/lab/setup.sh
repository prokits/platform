# after: boot-and-kernel/rescue-modes containers/virtual-networks
# The parts of the box. Each file has something that the learner adds during the project.
install -d -o "$L" -g "$L" "$HOME_L/box"
give "$HOME_L/box/build" 755 <<'END'
#!/bin/sh
# Create the directory of the box: everything that station-api needs.
set -e
systemctl stop box 2> /dev/null || true   # if it is running
mkdir -p /srv/box
cd /srv/box
mkdir -p bin lib proc dev tmp etc var/lib/station usr/local/bin

# One program for the shell and the small tools
cp /usr/bin/busybox bin/
for name in sh ls ps cat head id hostname mount umount mknod mkdir \
            rmdir su sleep kill ping wget; do
  ln -sf busybox bin/$name
done

# The program, and its settings
cp /usr/local/bin/station-api usr/local/bin/
cp -r /etc/station etc/

# Only one user besides root
grep -E '^(root|station):' /etc/passwd > etc/passwd
grep -E '^(root|station):' /etc/group > etc/group

# Process 1
cp ~learner/box/init bin/init

# Two empty files, where devices of gull will appear
touch dev/null dev/urandom

# Which libraries does station-api need?
END
give "$HOME_L/box/enter" 755 <<'END'
#!/bin/sh
# Runs as root in new namespaces. It changes the root directory
# to /srv/box, and then starts the program as process 1.
set -e
PATH=/usr/sbin:/usr/bin:/sbin:/bin
cd /srv/box

# The new root directory has to be a mount point.
mount --bind . .
cd /srv/box

# What the box gets from gull: the readings, but only for reading,
# and two devices.
mount --bind /var/lib/station var/lib/station
mount -o remount,bind,ro var/lib/station
mount --bind /dev/null dev/null
mount --bind /dev/urandom dev/urandom

# Change the root directory. The old one goes to /old, and then away.
mkdir -p old
pivot_root . old
cd /
mount -t proc proc /proc
umount -l /old
rmdir /old

hostname box
exec "$@"
END
give "$HOME_L/box/init" 755 <<'END'
#!/bin/sh
# Process 1 of the box. It starts the program, passes on the signal
# to stop, and waits until the program has ended.
"$@" &
trap 'kill $!' TERM
wait $!
wait $!
END
give "$HOME_L/box/box.service" <<'END'
[Unit]
Description=The API of the station, in a box
After=box-net.service
Requires=box-net.service

[Service]
NetworkNamespacePath=/run/netns/box
ExecStart=/usr/bin/unshare --mount --uts --ipc --pid --fork --kill-child=TERM \
  /usr/local/sbin/enter /bin/init /usr/local/bin/station-api

[Install]
WantedBy=multi-user.target
END
