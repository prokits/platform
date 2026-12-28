#!/bin/bash
# Runs in a privileged container; see image.sh.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive LC_ALL=C
INSTALLED="2027-01-06 07:40:00 UTC"
day=${INSTALLED%% *}

rm -f /etc/apt/sources.list.d/*
printf 'deb http://deb.debian.org/debian trixie main\n' > /etc/apt/sources.list.d/now.list
apt-get update -q > /dev/null && apt-get install -y -q --no-install-recommends zerofree > /dev/null

cp /d/root.img /tmp/root.img
mkdir -p /r /a && mount -o loop,noatime /tmp/root.img /r && mount -o loop,ro,noload /admin.img /a
for d in dev proc sys; do mount --bind /$d /r/$d; done
trap 'umount /r/dev /r/proc /r/sys /r /a 2>/dev/null || true' EXIT

# --- Nothing of the station, and nobody but the learner ---------------------------------------------------------------
rm -rf /r/etc/station /r/var/lib/station /r/var/www /r/var/backups/station /r/usr/local/src/station \
  /r/etc/cron.d/station-backup /r/usr/local/sbin/station-backup /r/usr/local/bin/station-* /r/usr/local/share/man/man8/station-* /r/usr/local/man/man8/station-*
rm -f /r/var/spool/cron/crontabs/pat
chroot /r userdel -r pat 2> /dev/null
for f in passwd shadow group gshadow subuid subgid; do cp -p /r/etc/$f /r/etc/$f-; done
find /r/home/learner -mindepth 1 -maxdepth 1 -name 'about-*' -delete

# --- What an installation makes anew ----------------------------------------------------------------------------------
echo c2d47f0be6a94d1f8e35b70a19c6e2d8 > /r/etc/machine-id
rm -f /r/etc/ssh/ssh_host_* && chroot /r ssh-keygen -A
sed -i 's/@buildkitsandbox/@gull/' /r/etc/ssh/ssh_host_*.pub
# A container image throws apt's caches away and keeps every newly installed service off. A server does neither.
rm -f /r/etc/apt/apt.conf.d/docker-* /r/etc/dpkg/dpkg.cfg.d/docker-apt-speedup /r/usr/sbin/policy-rc.d
cp -p /a/etc/dpkg/dpkg.cfg.d/lab /r/etc/dpkg/dpkg.cfg.d/lab

# --- The clock ----------------------------------------------------------------------------------------------------------
# Debian's installer brings a program that keeps the clock right, and switches it on. The Core disk has neither.
cat /r/etc/resolv.conf > /tmp/resolv.conf && cat /etc/resolv.conf > /r/etc/resolv.conf
mv /r/etc/apt/sources.list.d/course.sources /tmp/
printf 'deb http://deb.debian.org/debian trixie main\ndeb http://deb.debian.org/debian trixie-updates main\ndeb http://security.debian.org/debian-security trixie-security main\n' > /r/etc/apt/sources.list.d/build.list
printf '#!/bin/sh\nexit 101\n' > /r/usr/sbin/policy-rc.d && chmod 755 /r/usr/sbin/policy-rc.d
rm -f /r/etc/systemd/system/systemd-timesyncd.service
chroot /r apt-get update -q > /dev/null
chroot /r apt-get install -y -q --no-install-recommends "systemd-timesyncd=$(chroot /r dpkg-query -W -f '${Version}' systemd)"
chroot /r systemctl enable systemd-timesyncd
rm -f /r/usr/sbin/policy-rc.d /r/etc/apt/sources.list.d/build.list
mv /tmp/course.sources /r/etc/apt/sources.list.d/ && cat /tmp/resolv.conf > /r/etc/resolv.conf

# --- The package source of the later machine, with its signature --------------------------------------------------------
rm -rf /r/srv/mirror && cp -a /a/srv/mirror /r/srv/mirror
cp -a /a/usr/share/keyrings/course-archive.pgp /r/usr/share/keyrings/
cp -a /a/etc/apt/sources.list.d/course.sources /r/etc/apt/sources.list.d/
rm -rf /r/var/lib/apt/lists/* /r/var/cache/apt/archives/*.deb /r/var/cache/apt/*.bin
chroot /r apt-get update -q
# Ansible's module for packages needs this one, and it must not go when somebody tidies up.
chroot /r apt-mark manual python3 python3-apt > /dev/null
# Exporting the image lost the capability that lets ping work for everybody.
setcap cap_net_raw+ep /r/usr/bin/ping

# --- Dates --------------------------------------------------------------------------------------------------------------
sed -i -E "s/^([^:]*:[^:]*):[0-9]+:/\1:$(( $(date -u -d $day +%s) / 86400 )):/" /r/etc/shadow
for log in dpkg.log apt/history.log apt/term.log alternatives.log; do
  [ -f /r/var/log/$log ] && sed -i -E "s/20[0-9]{2}-[0-9]{2}-[0-9]{2}/$day/" /r/var/log/$log
done
# What the build of the Core disk made carries dates of March 2025 or of the build. Files from packages keep their own.
find /r -xdev \( -newermt 2026-12-01 -o \( -newermt "2025-03-14 15:00:00 UTC" -not -newermt "2025-03-14 16:30:00 UTC" \) \) -not -path '/r/srv/*' -exec touch -h -d "$INSTALLED" {} +

chroot /r apt list --upgradable 2>/dev/null; chroot /r dpkg-query -W python3 python3-apt; chroot /r apt-cache policy nginx restic | grep -B1 -A1 Installed
for f in /r/etc/ssh/ssh_host_*.pub; do ssh-keygen -l -f $f; done
grep -rIl -i 'station-\|/station\|pat:' /r/etc /r/home /r/usr/local /r/var/spool /r/var/lib/dpkg/statoverride 2>/dev/null || true
df -h /r
umount /r/dev /r/proc /r/sys /r /a
e2fsck -fn /tmp/root.img | tail -2; zerofree /tmp/root.img
cp /tmp/root.img /d/root.img
