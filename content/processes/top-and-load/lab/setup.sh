# Keep the archive and its writers in the process states lab separate.
mountpoint -q /mnt/load && return 0
[[ ! -e /run/load.finished ]] || return 0
mkdir -p /mnt/load
image=/run/load.img
if [[ ! -e $image ]]; then
  mkfs.ext4 -q -F "$image" 8M || return 1
fi
mount -o loop "$image" /mnt/load || return 1
fsfreeze --freeze /mnt/load || return 1

# Opening another item rewrites lib.sh before its own setup.sh. Thaw
# on departure too, so even an unfinished visit leaves no D tasks.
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
