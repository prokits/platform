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

  stage "The test file is gone"
  [[ ! -e /var/tmp/disktest ]] ||
    fail "\`/var/tmp/disktest\` is still there, with $(($(stat -c %s /var/tmp/disktest) / 1048576)) MB."
  free=$(df --output=avail -B 1M / | tail -n 1)
  ((free > 100)) ||
    fail "\`/var/tmp/disktest\` is gone, but only $((free)) MB are free on \`/\`. Something else holds its 217 MB."

  stage "The journal takes 64 MB at most"
  value=$(journal_setting SystemMaxUse)
  if [[ -z $value ]]; then
    value=$(journal_setting RuntimeMaxUse)
    [[ -z $value ]] ||
      fail "\`RuntimeMaxUse=$value\` limits a journal in \`/run\`, in memory. gull keeps its journal in \`/var/log/journal\`, and that has no limit of yours."
    file=$(grep -ls '^[[:space:]]*SystemMaxUse' $own/* | head -n 1)
    [[ -z $file || $file == *.conf ]] ||
      fail "journald reads the files in \`$own\` whose names end in \`.conf\`. \`${file##*/}\` is not one of them."
    [[ -z $file ]] ||
      fail "In \`${file##*/}\`, \`SystemMaxUse=\` does not stand under \`[Journal]\`. journald passes over it."
    fail "\`SystemMaxUse=\` is not set in any file that journald reads. The journal may grow to a tenth of the disk."
  fi
  bytes=$(numfmt --from=iec "$value" 2>/dev/null) ||
    fail "journald cannot read the size \`$value\`, and goes on without a limit of yours."
  ((bytes <= 64 * 1024 * 1024)) || fail "The limit is \`$value\`, which is more than 64 MB."

  # journald reads its files when it starts, and then says how large the journal is and how large it may get.
  stage "journald knows about it"
  line=$(journalctl -q -u systemd-journald -g '^System Journal' -n 1 -o cat | sed 's/ (.*) / /')
  started=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value systemd-journald)
  read -r newest file < <(stat -c '%Z %n' /etc/systemd/journald.conf $own/*.conf 2>/dev/null | sort -rn)
  if [[ $line != *"max $(numfmt --to=iec "$bytes"),"* ]] && ((newest > ${started#@})); then
    fail "\`${file##*/}\` was changed at $(date -d "@$newest" +%T), and journald has been running since $(date -d "$started" +%T). When it started, it said: \`$line\`"
  fi

  stage "December is still in the journal"
  if [[ -z $(journalctl -q -t station-backup --until 2026-12-27 -n 1) ]]; then
    first=$(journalctl -q --system -n +1 -o short-iso | cut -c 1-10)
    fail "The oldest entry of the system is from $(date -d "$first" "+%-d %B %Y"). The files with December in them have been deleted, by a limit below their size or by a vacuum. There is no copy: only \"Reset the machine\" in the terminal's menu brings them back."
  fi
  [[ $line != *"max $(numfmt --to=iec "$bytes"),"* ]] || note "In journald's own words: \`$line\`"
}
