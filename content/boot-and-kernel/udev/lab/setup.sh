# after: boot-and-kernel/rescue-modes
# Two commands that let a small disk appear and disappear. The kernel's own test driver makes it out of memory, but for udev it is a disk like any other.
cat > /usr/local/sbin/plug <<'END'
#!/bin/bash
# Behave as if somebody plugged in a small USB disk (8 MB).
if [[ ! -d /sys/module/scsi_debug ]]; then
  # The disk is in memory, so it is new after each start of gull.
  modprobe scsi_debug dev_size_mb=8
  udevadm settle
  mkfs.ext4 -q -L travel /dev/disk/by-id/scsi-3333*
  /usr/local/sbin/unplug
fi
for host in /sys/class/scsi_host/host*; do
  if [[ $(cat "$host/proc_name") == scsi_debug ]]; then
    echo '- - -' > "$host/scan"
  fi
done
udevadm settle
END
cat > /usr/local/sbin/unplug <<'END'
#!/bin/bash
# Behave as if somebody pulled out the small disk.
for disk in /sys/block/sd*; do
  if grep -q scsi_debug "$disk/device/model"; then
    echo 1 > "$disk/device/delete"
  fi
done
udevadm settle
END
# What should happen when the disk is there. No unit starts this service yet.
cat > /usr/local/sbin/travel-copy <<'END'
#!/bin/bash
# Copy the readings of today to the disk with the label "travel".
set -e
mount /dev/disk/by-label/travel /mnt
cp "/var/lib/station/readings/$(date +%F).csv" /mnt
umount /mnt
echo "Done. You can pull out the disk now."
END
cat > /etc/systemd/system/travel-copy.service <<'END'
[Unit]
Description=Copy the readings of today to the travel disk

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/travel-copy
END
chmod 755 /usr/local/sbin/plug /usr/local/sbin/unplug /usr/local/sbin/travel-copy
# Plugging it in for the first time creates the filesystem, and this should not happen in front of the learner.
[[ -d /sys/module/scsi_debug ]] || { /usr/local/sbin/plug; /usr/local/sbin/unplug; }
