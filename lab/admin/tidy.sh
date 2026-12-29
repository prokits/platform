#!/bin/bash
# After lab/admin/history.mjs: take the traces of the build out of the later machine's disk, check it, and write zeros
# where deleted files were, so that those pieces need not be published.
set -euo pipefail
cd "$(dirname "$0")/.."
docker run --rm --privileged --platform linux/386 -v "${LAB_OUT:-$PWD/out}/admin:/d" setpoint-gull bash -euc '
  printf "deb http://deb.debian.org/debian trixie main\n" > /etc/apt/sources.list.d/now.list && rm -f /etc/apt/sources.list.d/course.sources
  apt-get update -q > /dev/null && apt-get install -y -q --no-install-recommends zerofree > /dev/null
  cp /d/root.img /tmp/root.img && e2fsck -fn /tmp/root.img | tail -n 2
  mkdir -p /r && mount -o loop,noatime /tmp/root.img /r

  # The build put older versions of some packages on the machine (lab/admin/inside.sh). The logs are silent about it.
  # logrotate has put them away since.
  cd /r/var/log
  for log in apt/history.log apt/term.log dpkg.log; do
    old=$log.1.gz; [ -e $old ] || old=$log.1; cp -p $old /tmp/log.gz; zcat -f /tmp/log.gz > /tmp/log
    case $log in
      apt/history.log) awk "BEGIN { RS = \"\"; ORS = \"\n\n\" } !/--allow-downgrades/" /tmp/log ;;
      apt/term.log) awk "/^Log started: 2026-09-16  09:/ { skip = 1 } !skip; /^Log ended:/ { skip = 0 }" /tmp/log ;;
      dpkg.log) grep -v "^2026-09-16 09:" /tmp/log ;;
      # The first entries are from the day the image was built. The server was set up on 14 March 2025.
    esac | sed "s/2026-12-27/2025-03-14/" > /tmp/new
    case $old in *.gz) gzip -9n < /tmp/new > $old ;; *) cat /tmp/new > $old ;; esac
    echo "$old: $(wc -l < /tmp/log) lines, now $(wc -l < /tmp/new)"; touch -r /tmp/log.gz $old
  done
  # The test file has grown since pat made it (lab/admin/history.mjs). The command in their history makes one of this size.
  f=/r/var/tmp/disktest; size=$(($(stat -c %s $f) / 1048576)); touch -r $f /tmp/when
  truncate -s ${size}M $f; touch -r /tmp/when $f
  h=/r/home/pat/.bash_history; touch -r $h /tmp/when; sed -i "s/disktest bs=1M count=[0-9]*/disktest bs=1M count=$size/" $h; touch -r /tmp/when $h
  grep disktest $h

  # The keys of the SSH server were made while the image was built, under that name.
  for f in $(grep -rl buildkitsandbox /r/etc); do touch -r $f /tmp/when; sed -i "s/@buildkitsandbox/@gull/" $f; touch -r /tmp/when $f; echo "$f"; done

  # The course image is made from a container image, and those tell apt to throw its caches away. A server keeps them.
  for f in /r/etc/apt/apt.conf.d/docker-*; do rm -f $f; done
  rm -f /r/etc/dpkg/dpkg.cfg.d/docker-apt-speedup
  printf "# The disk of this machine is in the memory of a browser: waiting for it after every file gains nothing.\nforce-unsafe-io\n" > /r/etc/dpkg/dpkg.cfg.d/lab
  touch -d "2025-03-14 12:00:00 UTC" /r/etc/dpkg/dpkg.cfg.d/lab /r/etc/dpkg/dpkg.cfg.d /r/etc/apt/apt.conf.d

  # The packages have been there since the day their list was signed.
  signed=$(sed -n "s/^Date: //p" /r/srv/mirror/Release)
  find /r/srv/mirror -exec touch -h -d "$signed" {} +
  cd / && umount /r

  e2fsck -fn /tmp/root.img | tail -n 2 && zerofree /tmp/root.img && cp /tmp/root.img /d/root.img'
