answer_other() {
  journalctl -q --since "2027-01-05 03:10" --until "2027-01-05 03:11" |
    sed -n 's/.*Failed to start \(.*\)\.service.*/\1\n\1.service/p'
}

answer_first() {
  local night
  night=$(journalctl -q -t station-backup _UID=0 -g ' 0 bytes$' -o short-iso | head -n 1 | cut -c 1-10)
  for form in "%-d %B" "%F" "%-d %b" "%B %-d" "%b %-d" "%-d %B %Y"; do date -d "$night" "+$form"; done
}

answer_culprit() {
  find /var/tmp -type f -size +50M -printf '%p\n%f\n'
}

# A setting of journald, as its files add up. They are read in the order in which cat-config prints them, and the last
# value counts. Lines outside of the section [Journal] do not.
journal_setting() {
  systemd-analyze cat-config --no-pager systemd/journald.conf | awk -v name="$1" '
    /^# \// { section = "" }
    /^\[/ { section = $1 }
    section == "[Journal]" && $0 ~ "^[ \t]*" name "[ \t]*=" { value = $0; sub(/^[^=]*=[ \t]*/, "", value) }
    END { print value }'
}

check_journal() {
  local own=/etc/systemd/journald.conf.d free value bytes file line started newest first

  stage "The test file is deleted"
  [[ ! -e /var/tmp/disktest ]] ||
    fail "The file \`/var/tmp/disktest\` is still there, and it takes up $(($(stat -c %s /var/tmp/disktest) / 1048576)) MB. Delete it with \`sudo rm /var/tmp/disktest\`."
  free=$(df --output=avail -B 1M / | tail -n 1)
  ((free > 100)) ||
    fail "The file \`/var/tmp/disktest\` is deleted, but only $((free)) MB are free on the disk. There should be more than 200. Perhaps you moved the file to another place, or something else has filled the disk. \`sudo find / -xdev -size +50M\` lists all large files."

  stage "The journal has a limit of 64 MB or less"
  value=$(journal_setting SystemMaxUse)
  if [[ -z $value ]]; then
    value=$(journal_setting RuntimeMaxUse)
    [[ -z $value ]] ||
      fail "You have set \`RuntimeMaxUse=$value\`. This setting is for a journal in \`/run\`, which is in memory. The journal of gull is on the disk, in \`/var/log/journal\`, and the setting for it is \`SystemMaxUse=\`."
    file=$(grep -ls '^[[:space:]]*SystemMaxUse' $own/* | head -n 1)
    [[ -z $file || $file == *.conf ]] ||
      fail "Your setting is in the file \`$file\`, but \`journald\` reads only files whose names end in \`.conf\`. Rename the file with \`sudo mv\`."
    [[ -z $file ]] ||
      fail "The file \`$file\` contains \`SystemMaxUse=\`, but not in the section \`[Journal]\`, so \`journald\` ignores the line. Write \`[Journal]\` into a line of its own above it."
    fail "\`journald\` does not find the setting \`SystemMaxUse=\` in any of its files, so the journal may still grow to a tenth of the disk. Write the setting into the file \`$own/size.conf\`."
  fi
  bytes=$(numfmt --from=iec "$value" 2>/dev/null) ||
    fail "\`journald\` does not understand the size \`$value\`, so it ignores your limit. Write a number and the letter M without a space, for example \`64M\`."
  ((bytes <= 64 * 1024 * 1024)) || fail "The limit is \`$value\`, which is more than 64 MB. Change it to \`64M\`."

  # journald reads its files when it starts, and then says how large the journal is and how large it may get.
  stage "journald uses the new limit"
  line=$(journalctl -q -u systemd-journald -g '^System Journal' -n 1 -o cat | sed 's/ (.*) / /')
  started=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value systemd-journald)
  read -r newest file < <(stat -c '%Z %n' /etc/systemd/journald.conf $own/*.conf 2>/dev/null | sort -rn)
  if [[ $line != *"max $(numfmt --to=iec "$bytes"),"* ]] && ((newest > ${started#@})); then
    fail "You changed the file \`$file\` at $(date -d "@$newest" +%T), but \`journald\` has been running since $(date -d "$started" +%T), and it reads its settings only when it starts. Restart it with \`sudo systemctl restart systemd-journald\`."
  fi

  stage "The messages from December are still there"
  if [[ -z $(journalctl -q -t station-backup --until 2026-12-27 -n 1) ]]; then
    first=$(journalctl -q --system -n +1 -o short-iso | cut -c 1-10)
    fail "The oldest message of the system is from $(date -d "$first" "+%-d %B %Y"), so the messages from December have been deleted. This happens if the limit is lower than the size of the journal, or if you run \`journalctl\` with an option that begins with \`--vacuum\`. There is no copy of these messages. If you want them back, choose \"Reset the machine\" in the menu above the terminal, and do the task again with \`64M\`."
  fi
  [[ $line != *"max $(numfmt --to=iec "$bytes"),"* ]] || note "When \`journald\` started, it wrote this into the journal: \`$line\`"
}
