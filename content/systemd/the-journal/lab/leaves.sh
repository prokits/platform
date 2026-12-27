# What lesson 8.4 leaves on the server: the forgotten test file is gone, and the journal has a limit of 64 MB that journald
# works with. A limit of the learner's own stays, in whatever file it is, if it is no larger and does not cut into
# what the journal held.
own=/etc/systemd/journald.conf.d

rm -f /var/tmp/disktest

value=$(systemd-analyze cat-config --no-pager systemd/journald.conf | awk '
  /^# \// { section = "" }
  /^\[/ { section = $1 }
  section == "[Journal]" && /^[ \t]*SystemMaxUse[ \t]*=/ { value = $0; sub(/^[^=]*=[ \t]*/, "", value) }
  END { print value }')
bytes=$(numfmt --from=iec "$value" 2>/dev/null) || bytes=0
if ((bytes < 32 * 1024 * 1024 || bytes > 64 * 1024 * 1024)); then
  mkdir -p $own
  # The last value counts, so no other file may have one.
  sed -i '/^[[:space:]]*SystemMaxUse[[:space:]]*=/d' /etc/systemd/journald.conf $(find $own -name '*.conf')
  printf '[Journal]\nSystemMaxUse=64M\n' > $own/size.conf
fi

# journald reads its files when it starts.
started=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value systemd-journald)
newest=$(stat -c %Z /etc/systemd/journald.conf $own/*.conf 2>/dev/null | sort -rn | head -n 1)
if ((newest > ${started#@})); then
  systemctl restart systemd-journald
fi
true
