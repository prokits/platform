#!/bin/bash
# Runs in a privileged container; see image.sh.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive LC_ALL=C
# One Debian snapshot behind: real packages, real changelogs, real fixes in between.
SNAPSHOT=20260915T000000Z
BEHIND="openssh-server openssh-client openssh-sftp-server openssl libssl3t64 curl libcurl4t64 tzdata jq libjq1 sudo"
WAITING="nginx nginx-common restic needrestart gettext-base libintl-perl libmodule-find-perl libproc-processtable-perl
  libsort-naturally-perl libterm-readkey-perl cowsay figlet sl ncdu chrony wireguard-tools"

cp /d/root.img /tmp/root.img
mkdir -p /r && mount -o loop /tmp/root.img /r
for d in dev proc sys; do mount --bind /$d /r/$d; done
trap 'umount /r/dev /r/proc /r/sys /r 2>/dev/null || true' EXIT

# --- Packages ------------------------------------------------------------------------------------------------------
sources() {
  printf 'deb http://deb.debian.org/debian trixie main\ndeb http://deb.debian.org/debian trixie-updates main\ndeb http://security.debian.org/debian-security trixie-security main\n'
  printf 'deb-src http://deb.debian.org/debian trixie main\n'
}
rm -f /etc/apt/sources.list.d/*
sources > /etc/apt/sources.list.d/now.list
apt-get update -q && apt-get install -y -q --no-install-recommends apt-utils gnupg zerofree dpkg-dev > /dev/null

rm -rf /r/srv/mirror && mkdir -p /r/srv/mirror/pool /r/srv/mirror/source
(cd /r/srv/mirror/pool && apt-get download -q $BEHIND $WAITING)
(cd /r/srv/mirror/source && apt-get source -q --download-only hello)

mv /r/etc/apt/sources.list.d/course.sources /tmp/
cp /r/etc/resolv.conf /tmp/resolv.conf && cat /etc/resolv.conf > /r/etc/resolv.conf
printf '#!/bin/sh\nexit 101\n' > /r/usr/sbin/policy-rc.d && chmod 755 /r/usr/sbin/policy-rc.d
printf 'deb [check-valid-until=no] http://snapshot.debian.org/archive/debian/%s trixie main\ndeb [check-valid-until=no] http://snapshot.debian.org/archive/debian-security/%s trixie-security main\n' $SNAPSHOT $SNAPSHOT > /r/etc/apt/sources.list.d/build.list
cp -a /r/var/log/dpkg.log /tmp/dpkg.log
rm -f /r/etc/systemd/system/systemd-timesyncd.service  # Core masks it; here it is installed, and off until 8.7
chroot /r apt-get update -q
older=()
for p in $BEHIND; do
  have=$(chroot /r dpkg-query -W -f '${Version}' $p); best=
  for v in $(chroot /r apt-cache madison $p | awk '{ print $3 }'); do
    dpkg --compare-versions $v lt $have && { [ -z "$best" ] || dpkg --compare-versions $v gt $best; } && best=$v
  done
  older+=("$p=${best:?no older version of $p}")
done
echo "installed: ${older[*]}"
chroot /r apt-get install -y -q --no-install-recommends --allow-downgrades "${older[@]}" systemd-timesyncd
chroot /r systemctl disable systemd-timesyncd
rm -f /r/usr/sbin/policy-rc.d /r/etc/apt/sources.list.d/build.list
cat /tmp/resolv.conf > /r/etc/resolv.conf

cd /r/srv/mirror
apt-ftparchive packages pool > Packages && gzip -kn Packages
apt-ftparchive sources source > Sources && gzip -kn Sources
apt-ftparchive -o APT::FTPArchive::Release::Origin=Course -o APT::FTPArchive::Release::Label=Course \
  -o APT::FTPArchive::Release::Suite=course -o APT::FTPArchive::Release::Codename=course \
  -o APT::FTPArchive::Release::Description='Packages for the Foundations of Linux course' release . > /tmp/Release && mv /tmp/Release Release
export GNUPGHOME=/tmp/gpg && mkdir -m 700 $GNUPGHOME
gpg -q --batch --passphrase '' --quick-gen-key 'Foundations of Linux package source <packages@station.internal>' ed25519 sign never
gpg -q --batch --clearsign -o InRelease Release && gpg -q --batch -abs -o Release.gpg Release
gpg --export > /r/usr/share/keyrings/course-archive.pgp
cd /
printf 'Types: deb deb-src\nURIs: file:/srv/mirror\nSuites: ./\nSigned-By: /usr/share/keyrings/course-archive.pgp\n' > /r/etc/apt/sources.list.d/course.sources
rm -rf /r/var/lib/apt/lists/* /r/var/cache/apt/archives/*.deb /r/var/cache/apt/*.bin
chroot /r apt-get update
chroot /r apt list --upgradable 2>/dev/null

# --- The station's backups ------------------------------------------------------------------------------------------
install -m 755 /admin/files/station-backup /r/usr/local/sbin/station-backup
work=/tmp/backup && mkdir -p $work/var/lib/station/readings $work/etc
cp -a /r/etc/station $work/etc/
mkdir /tmp/days && for m in 2026-11; do zcat /data/readings/$m.csv.gz | awk -F'[T,]' 'NR == 1 { head = $0; next } { f = "/tmp/days/" $1 ".csv"; if (!(f in seen)) { print head > f; seen[f] = 1 } print > f }'; done
cp /data/readings/2026-1?-??.csv /tmp/days/
for n in $(seq 11 25); do
  day=2026-12-$n; r=$work/var/lib/station/readings; rm -f $r/*
  for m in 2025-12 2026-{01..10}; do cp -p /data/readings/$m.csv.gz $r/; done
  first=$(date -u -d "$day -29 days" +%F)
  # November's archive as it was on that day: only the days that were more than 30 days old.
  zcat /data/readings/2026-11.csv.gz | awk -v first="$first" 'NR == 1 || substr($0, 1, 10) < first' | gzip -9n > $r/2026-11.csv.gz
  touch -d "$day 00:05:00 UTC" $r/2026-11.csv.gz
  d=$first; while [ "$d" != "$day" ]; do cp /tmp/days/$d.csv $r/; touch -d "$d 23:59:50 UTC" $r/$d.csv; d=$(date -u -d "$d +1 day" +%F); done
  awk 'NR == 1 || substr($0, 12, 8) < "03:00:00"' /tmp/days/$day.csv > $r/$day.csv; touch -d "$day 02:59:50 UTC" $r/$day.csv
  chown -R 1001:1001 $work/var/lib/station
  f=/r/var/backups/station/station-$day.tar.gz
  tar -C $work -c var/lib/station etc/station | gzip -c > $f && chmod 644 $f && touch -d "$day 03:00:21 UTC" $f
done
ls -l /r/var/backups/station | tail -3

# A speed test of the disk that nobody deleted. It is all zeros, so it costs nothing to publish.
dd if=/dev/zero of=/r/var/tmp/disktest bs=1M count=190 status=none && touch -d "2025-03-14 17:02:00 UTC" /r/var/tmp/disktest
sed -i 's|^df -h$|dd if=/dev/zero of=/var/tmp/disktest bs=1M count=190\ndf -h|' /r/home/pat/.bash_history
chown 1001:1001 /r/var/tmp/disktest

# --- Quiet and dates -----------------------------------------------------------------------------------------------
rm -f /r/etc/cron.d/sysstat
echo 9f1c6a2be4d14c0b8d5a7e3f20c1b6d8 > /r/etc/machine-id
# Until the history has been made: see lab/admin/history.mjs.
mkdir -p /r/etc/systemd/system/cron.service.d /r/etc/ssh/sshd_config.d /r/etc/systemd/journald.conf.d
printf '[Service]\nExecStart=\nExecStart=/usr/bin/unshare -m /usr/local/lib/course/past-cron\n' > /r/etc/systemd/system/cron.service.d/build.conf
printf 'PerSourcePenalties no\n' > /r/etc/ssh/sshd_config.d/build.conf
printf '[Journal]\nSystemMaxUse=600M\nSystemKeepFree=1M\n' > /r/etc/systemd/journald.conf.d/build.conf
install -m 755 /admin/files/past-cron /r/usr/local/lib/course/past-cron
# The server is started again at 08:57 on the 29th, so it has stored nothing after that yet.
f=/r/var/lib/station/readings/2026-12-29.csv
awk 'NR == 1 || substr($0, 12, 8) < "08:56:30"' $f > /tmp/day && cat /tmp/day > $f && touch -d "2026-12-29 08:56:20 UTC" $f

# The accounts are as old as the server. Exporting the image lost the capability that lets ping work for everybody.
sed -i -E "s/^([^:]*:[^:]*):[0-9]+:/\1:$(( $(date -u -d 2025-03-14 +%s) / 86400 )):/" /r/etc/shadow
setcap cap_net_raw+ep /r/usr/bin/ping
touch -d "2026-12-25 03:00:21 UTC" /r/var/backups/station

today=$(date -u +%F)
for log in /r/var/log/dpkg.log /r/var/log/apt/history.log /r/var/log/apt/term.log /r/var/log/alternatives.log; do
  [ -f $log ] || continue
  if [ $log = /r/var/log/dpkg.log ]; then lines=$(wc -l < /tmp/dpkg.log); else lines=0; fi
  sed -i -E "$((lines + 1)),\$s/$today/2026-09-16/" $log; touch -d "2026-09-16 07:31:00 UTC" $log
done
find /r -xdev -newermt 2026-12-27 -not -path '/r/var/lib/station/*' -not -path '/r/var/backups/*' -exec touch -h -d "2026-09-16 07:31:00 UTC" {} +
find /r/srv/mirror -exec touch -h -d "2026-12-22 05:10:00 UTC" {} +
touch -d "2026-11-27 16:42:00 UTC" /r/home/pat/.bash_history /r/home/pat
touch -d "2026-11-27 16:38:00 UTC" /r/usr/local/sbin/station-backup
df -h /r; df -B1M --output=avail /r
umount /r/dev /r/proc /r/sys /r
e2fsck -fn /tmp/root.img | tail -2; zerofree /tmp/root.img
cp /tmp/root.img /d/root.img
