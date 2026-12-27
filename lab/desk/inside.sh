#!/bin/bash
# Runs in a privileged container; see image.sh.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive LC_ALL=C
TOOLS="nmap w3m mtr-tiny ansible-core sshpass"

rm -f /etc/apt/sources.list.d/*
printf 'deb http://deb.debian.org/debian trixie main\n' > /etc/apt/sources.list.d/now.list
apt-get update -q > /dev/null && apt-get install -y -q --no-install-recommends zerofree > /dev/null

cp /d/root.img /tmp/root.img
mkdir -p /r && mount -o loop /tmp/root.img /r
for d in dev proc sys; do mount --bind /$d /r/$d; done
trap 'umount /r/dev /r/proc /r/sys /r 2>/dev/null || true' EXIT

# --- The station and the last administrator are on gull, not here ------------------------------------------------------
rm -rf /r/etc/station /r/var/lib/station /r/var/www/station /r/var/backups/station /r/usr/local/src/station \
  /r/etc/cron.d/station-backup /r/usr/local/sbin/station-backup /r/usr/local/bin/station-* /r/usr/local/share/man/man8/station-* /r/usr/local/man/man8/station-*
rm -f /r/var/spool/cron/crontabs/pat
chroot /r userdel -r pat 2> /dev/null

# --- Who it is ---------------------------------------------------------------------------------------------------------
echo desk > /r/etc/hostname
printf '127.0.0.1\tlocalhost\n127.0.1.1\tdesk.station.internal\tdesk\n\n::1\tlocalhost ip6-localhost ip6-loopback\n' > /r/etc/hosts
sed -i "s|address 10.20.0.2/24|address 10.20.0.3/24|; s|station's network|station's network, where gull is 10.20.0.2|" /r/etc/network/interfaces
sed -i 's/So on gull it adds/So here it adds/' /r/etc/profile.d/course.sh
echo 4b7d0f8c2a9e4a31b6c5d2e1f0a39c74 > /r/etc/machine-id
echo 'learner:desk-lab' | chroot /r chpasswd
rm -f /r/etc/ssh/ssh_host_* && chroot /r ssh-keygen -A
find /r/home/learner -mindepth 1 -maxdepth 1 -name 'about-*' -delete
cp /desk/files/home/learner/* /r/home/learner/ && chown -R 1000:1000 /r/home/learner

# --- Programs ----------------------------------------------------------------------------------------------------------
cat /r/etc/resolv.conf > /tmp/resolv.conf && cat /etc/resolv.conf > /r/etc/resolv.conf
mv /r/etc/apt/sources.list.d/course.sources /tmp/
printf 'deb http://deb.debian.org/debian trixie main\ndeb http://deb.debian.org/debian trixie-updates main\ndeb http://security.debian.org/debian-security trixie-security main\n' > /r/etc/apt/sources.list.d/build.list
printf '#!/bin/sh\nexit 101\n' > /r/usr/sbin/policy-rc.d && chmod 755 /r/usr/sbin/policy-rc.d
chroot /r apt-get update -q
chroot /r apt-get install -y -q --no-install-recommends $TOOLS
rm -f /r/usr/sbin/policy-rc.d /r/etc/apt/sources.list.d/build.list
cp /tmp/course.sources /r/etc/apt/sources.list.d/ && cat /tmp/resolv.conf > /r/etc/resolv.conf
rm -rf /r/var/lib/apt/lists/* /r/var/cache/apt/archives/*.deb /r/var/cache/apt/*.bin
chroot /r apt-get update -q
# Exporting the image lost the capability that lets ping work for everybody.
setcap cap_net_raw+ep /r/usr/bin/ping

# --- Dates -------------------------------------------------------------------------------------------------------------
# The workstation was set up the day before the learner first sits down at it.
sed -i -E "s/^([^:]*:[^:]*):[0-9]+:/\1:$(( $(date -u -d 2027-01-04 +%s) / 86400 )):/" /r/etc/shadow
today=$(date -u +%F)
for log in dpkg.log apt/history.log apt/term.log alternatives.log; do [ -f /r/var/log/$log ] && sed -i "s/$today/2027-01-04/" /r/var/log/$log; done
find /r -xdev -newermt 2026-12-20 -exec touch -h -d '2027-01-04 10:12:00 UTC' {} +

chroot /r dpkg-query -W $TOOLS; df -h /r
umount /r/dev /r/proc /r/sys /r
e2fsck -fn /tmp/root.img | tail -2; zerofree /tmp/root.img
cp /tmp/root.img /d/root.img
