# Lesson 6.5: two processes that wait for a frozen filesystem, a large file, and a program that uses memory.
# The frozen filesystem of lesson 6.4 is another one, /mnt/archive.

# The file has a size of 140 MB, but it consists of one large hole, so it needs no space on the disk and the page does not
# have to download it. When somebody reads it, it fills the memory like every other file.
[[ -e /var/tmp/large-file ]] || truncate -s 140M /var/tmp/large-file

cat > /usr/local/bin/use-memory <<'PY'
#!/usr/bin/python3 -S
# Takes as many megabytes of memory as you ask for,
# and keeps them until it ends.
import sys
import time

block = bytearray(int(sys.argv[1]) * 1024 * 1024)
while True:
    time.sleep(60)
PY
chmod 755 /usr/local/bin/use-memory

mountpoint -q /mnt/load && return 0
[[ ! -e /run/load.finished ]] || return 0
mkdir -p /mnt/load
image=/run/load.img
if [[ ! -e $image ]]; then
  mkfs.ext4 -q -F "$image" 8M || return 1
fi
mount -o loop "$image" /mnt/load || return 1
fsfreeze --freeze /mnt/load || return 1

# When another lesson is opened, lib.sh is written again before the setup.sh of that lesson runs. Unfreeze the filesystem
# then too, so that no process stays in the state D when somebody leaves this lesson early.
setsid -f bash -c '
  touch /mnt/load/one &
  touch /mnt/load/two &
  writer=$!
  while [[ -d /proc/$writer ]]; do
    sleep 1
    if [[ /usr/local/lib/course/lib.sh -nt "$1" ]]; then
      fsfreeze --unfreeze /mnt/load
      wait
      umount /mnt/load
      exit
    fi
  done
  wait
  : > /run/load.finished
  umount /mnt/load
' load "${BASH_SOURCE[0]}" \
  </dev/null >/dev/null 2>&1 3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&-
