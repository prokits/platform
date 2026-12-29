# Lesson 6.4: zombies, orphans and the state D.

answer_parent() {
  # The parent of the zombies of pat. If they are gone already, print the program that made them, if it is still there.
  ps -u pat -o ppid=,stat= | awk '$2 ~ /^Z/ {print $1; exit}'
  pgrep -u pat -r S,R -x station-relay
}

check_states() {
  local dev zombie parent name stuck probe i
  stage "The archive is still mounted"
  dev=$(findmnt -n -o SOURCE --mountpoint /mnt/archive) ||
    fail "Nothing is mounted on \`/mnt/archive\` any more. The directory is still there, but it is not the archive. If you used \`umount -l\`, the filesystem is only hidden, and it is still frozen. Choose \"Reset the machine\" in the menu above the terminal, and try again."
  [[ $dev == /dev/loop* &&
     $(<"/sys/block/${dev##*/}/loop/backing_file") == /run/station-archive.img ]] ||
    fail "\`/mnt/archive\` shows another filesystem now, \`$dev\`, and not the archive of pat. Choose \"Reset the machine\" in the menu above the terminal, and try again."

  stage "There are no zombies any more"
  # A process that has ended this moment is a zombie for a very short time, so look twice.
  if pgrep -r Z . >/dev/null; then
    sleep 1
    if zombie=$(pgrep -o -r Z .); then
      read -r parent < <(ps -o ppid= -p "$zombie")
      name=$(ps -o comm= -p "$parent")
      fail "The process $zombie is still a zombie. Its parent is \`$name\` with the PID $parent, and this program does not ask for the exit status. A signal to the zombie changes nothing. The zombies disappear when their parent ends."
    fi
  fi

  stage "No process is stuck in the state D"
  # A process may be in D for a moment, for example while it writes to the disk, so look twice here too.
  if pgrep -r D . >/dev/null; then
    sleep 1
    if stuck=$(pgrep -o -r D .); then
      name=$(ps -o comm= -p "$stuck")
      fail "The program \`$name\` with the PID $stuck is still in the state \`D\`. It waits inside the kernel, and a signal cannot end this wait. Is the filesystem on \`/mnt/archive\` still frozen?"
    fi
  fi

  stage "pat can write to the archive"
  # The filesystem may be frozen again although nobody waits for it, so do not start a program that writes yet. ext4 removes
  # the mark needs_recovery when it is frozen and sets it again afterwards. Read it from the device, not from the mount.
  dumpe2fs -h "$dev" 2>/dev/null | grep -qw needs_recovery ||
    fail "The filesystem on \`/mnt/archive\` does not accept any changes at the moment. It is frozen again, or it was mounted only for reading."

  # A file without a name disappears when it is closed. Do not wait for the program without a limit: if it is stuck in D, a
  # signal cannot end it.
  setpriv --reuid=pat --regid=pat --init-groups python3 -S -c '
import os
fd = os.open("/mnt/archive", os.O_TMPFILE | os.O_WRONLY, 0o600)
os.write(fd, b"test")
os.close(fd)
' </dev/null >/dev/null 2>&1 3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&- &
  probe=$!
  for i in {1..30}; do
    [[ -d /proc/$probe ]] || break
    sleep 0.1
  done
  if [[ -d /proc/$probe ]]; then
    kill -KILL "$probe" 2>/dev/null
    fail "This check tried to write to \`/mnt/archive\` as pat, and the program did not finish within three seconds. Is the filesystem frozen again?"
  fi
  wait "$probe" ||
    fail "The archive is mounted, but the user \`pat\` cannot create a file in it. Look at the owner and the permissions with \`ls -ld /mnt/archive\`."

  stage "The copy of station.conf is complete"
  [[ -e /mnt/archive/station.conf ]] ||
    fail "There is no file \`station.conf\` in \`/mnt/archive\`. The copy of pat was ended before it could create the file, so somebody has to make the copy again."
  [[ -s /mnt/archive/station.conf ]] ||
    fail "The file \`station.conf\` in \`/mnt/archive\` is empty. The signal \`KILL\` has ended \`cp\` before it could copy the contents. Make the copy again as pat."
  cmp -s /etc/station/station.conf /mnt/archive/station.conf ||
    fail "The file \`station.conf\` in \`/mnt/archive\` is not the same as the original in \`/etc/station\`. Make the copy again as pat."
}
