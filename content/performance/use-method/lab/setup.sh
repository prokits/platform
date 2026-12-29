# after: boot-and-kernel/rescue-modes
# Three problems that make gull slow, one at a time: sudo ~/case 1, 2 or 3. "sudo ~/case 0" ends the current one.
install -d /usr/local/lib/case
[[ -e /usr/local/lib/case/forecast ]] || {
  printf '%s\n' '#!/bin/sh' '# A program that only computes.' 'while :; do :; done' > /usr/local/lib/case/forecast
  printf '%s\n' '#!/bin/sh' '# A program that reads at random places of a large file.' 'while :; do /usr/local/bin/seek /srv/gauge/tides 100 > /dev/null; done' > /usr/local/lib/case/search
  printf '%s\n' '#!/bin/bash' '# A visitor who connects to the API and then says nothing.' 'exec 3<> /dev/tcp/127.0.0.1/8080' 'sleep infinity' > /usr/local/lib/case/visitor
  chmod 755 /usr/local/lib/case/*
}
give "$HOME_L/case" 755 <<'END'
#!/bin/bash
# Make gull slow: sudo ~/case 1, sudo ~/case 2 or sudo ~/case 3.
# "sudo ~/case 0" ends the problem.
#
# You may read this file. But then you know the cause before
# you have looked for it.
[ "$(id -u)" = 0 ] || { echo "Please use sudo: sudo ~/case $1"; exit 1; }
L=/usr/local/lib/case
run() { systemd-run -q --collect --unit="$1" "${@:2}"; }
end() {
  systemctl stop 'case-*' 2> /dev/null
  mountpoint -q /srv/gauge && umount /srv/gauge
  systemctl stop hdd 2> /dev/null
  return 0
}
case $1 in
0) end; echo "The problem has ended." ;;
1) end
   for i in 1 2 3; do run "case-a$i" "$L/forecast"; done
   echo "Case 1 has started." ;;
2) end
   echo "Case 2 is starting. This takes a few seconds."
   mkdir -p /srv/gauge
   modprobe nbd nbds_max=1
   if [ ! -e /var/tmp/hdd.img ]; then
     truncate -s 256M /var/tmp/hdd.img
     mkfs.ext4 -q -F -b 4096 -E nodiscard /var/tmp/hdd.img
   fi
   run hdd /usr/local/sbin/hdd /dev/nbd0 /var/tmp/hdd.img 256
   sleep 1
   mount /dev/nbd0 /srv/gauge
   [ -e /srv/gauge/tides ] ||
     dd if=/dev/zero of=/srv/gauge/tides bs=1M count=40 conv=fsync status=none
   for i in 1 2 3 4 5 6 7 8; do run "case-b$i" "$L/search"; done
   echo "Case 2 has started." ;;
3) end
   run case-c "$L/visitor"
   echo "Case 3 has started." ;;
*) echo "Usage: sudo ~/case 1, 2 or 3. End it with: sudo ~/case 0" ;;
esac
END
