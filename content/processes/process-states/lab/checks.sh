answer_limit() {
  local shell
  shell=$(pgrep -o -t ttyS0 -x bash)
  awk '/^Max processes/ {print $3}' "/proc/$shell/limits"
}

check_states() {
  local dev blocked zombies probe i
  stage "The archive is still mounted"
  dev=$(findmnt -n -o SOURCE --mountpoint /mnt/archive) ||
    fail "Nothing is mounted on \`/mnt/archive\`. The directory underneath is not the archive."
  [[ $dev == /dev/loop* &&
     $(<"/sys/block/${dev##*/}/loop/backing_file") == /run/station-archive.img ]] ||
    fail "\`$dev\` is not the archive image that was mounted here."

  stage "No uninterruptible waits"
  # A short disk wait can be normal. Check /proc again before failing.
  if pgrep -r D . >/dev/null; then
    sleep 1
    if blocked=$(pgrep -r D -l .); then
      fail "Still in D: $blocked. A pending signal cannot finish this wait."
    fi
  fi

  stage "No zombies"
  if zombies=$(pgrep -r Z -l .); then
    fail "PID ${zombies%% *} is still in Z. Its parent has not collected its exit status."
  fi

  stage "Pat can write to the archive"
  # Even if someone froze it again without a waiting cp, do not
  # start a writer. This journalled ext4 image clears needs_recovery
  # on freeze and sets it on thaw. Read the device, not the mount.
  dumpe2fs -h "$dev" 2>/dev/null | grep -qw needs_recovery ||
    fail "The archive journal is inactive. The file system may still be frozen or read-only."

  # An unnamed file disappears on close, even on error. Do not wait
  # for a live writer: a timeout signal alone cannot wake a D task.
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
    fail "A test write as \`pat\` did not finish within three seconds."
  fi
  wait "$probe" ||
    fail "The archive is mounted, but \`pat\` cannot create and write a file there."
}
