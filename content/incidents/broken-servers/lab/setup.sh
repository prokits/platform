# after: boot-and-kernel/rescue-modes web-and-tls/https
# on: gull
# Three broken servers, one at a time: sudo ~/broken 1, 2 or 3. "sudo ~/broken 0" repairs the current one.
give "$HOME_L/broken" 755 <<'END'
#!/bin/bash
# Break gull: sudo ~/broken 1, sudo ~/broken 2 or sudo ~/broken 3.
# Each number first repairs the fault before it. 0 only repairs.
#
# You may read this file. But then you know the reason before
# you have looked for it.
[ "$(id -u)" = 0 ] || { echo "Please use sudo: sudo ~/broken $1"; exit 1; }
D=/var/lib/course/broken
mkdir -p "$D"

is_broken() {
  case $1 in
  1) systemctl -q is-active sensor-debug ;;
  2) ! grep -q '^[^#]*iif "\?lo"\? accept' /etc/nftables.conf ;;
  3) grep -q '^nameserver 10.20.0.9' /etc/resolv.conf ;;
  esac
}
repair() {
  for n in 1 2 3; do is_broken "$n" && rm -f "$D/started-$n"; done
  systemctl stop sensor-debug 2> /dev/null
  for f in nftables.conf resolv.conf hosts; do
    [ ! -e "$D/$f" ] || cmp -s "$D/$f" "/etc/$f" || cp "$D/$f" "/etc/$f"
  done
  systemctl reload nftables
}

case $1 in
[0-3])
  # Remember how the files were at the beginning.
  for f in nftables.conf resolv.conf hosts; do
    [ -e "$D/$f" ] || cp "/etc/$f" "$D/$f"
  done
  repair ;;
*) echo "Usage: sudo ~/broken 1, 2 or 3. Repair it with: sudo ~/broken 0"; exit 1 ;;
esac

case $1 in
0) echo "Everything is repaired." ; exit ;;
1) systemd-run -q --unit=sensor-debug --description="Show what the sensor says" \
     sh -c 'cat /dev/ttyS1 > /tmp/sensor.log' ;;
2) sed -i '/^ *# 2\./d; /iif "lo" accept/d' /etc/nftables.conf
   systemctl reload nftables ;;
3) printf 'search station.internal\nnameserver 10.20.0.9\nnameserver 10.20.0.1\n' > /etc/resolv.conf
   sed -i '/^127\.0\.1\.1/d' /etc/hosts ;;
esac
touch "$D/started-$1"
echo "Server $1 is broken now."
END
