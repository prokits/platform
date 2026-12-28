answer_squeeze() {
  tr --help | awk '/--squeeze-repeats/ {sub(/,$/,"",$1); print $1}'
}

answer_editor() {
  readlink -f /usr/bin/vi
}

answer_scheduler() {
  ps -eo pid,ppid,comm | awk '$2==1 && $3=="cron" {print $1}'
}

answer_failed() {
  grep ',radio,failed$' "$HOME_L/dispatch/attempts.csv" |
    cut -d, -f1 | sort -u | wc -l
}

not_public() {
  local bits
  bits=$(stat -Lc %a -- "$1") || fail "The check could not look at \`${1/#$HOME_L/\~}\`."
  (( (8#$bits & 2) == 0 )) ||
    fail "Every user on gull can change \`${1/#$HOME_L/\~}\`, because its mode is $bits. The job runs as learner, so only learner needs to write there. Take the right away with \`chmod o-w\`."
}

# Runs the job as cron does, for one day, starting in a certain directory.
try_job() {
  local from=$1 day=$2 file=$out/$2.txt status=0 message want
  # The trace shows whether sudo really runs. A comment with this word in the script does no harm.
  message=$(cd "$from" || exit 1
   ulimit -f 64
   as "$L" timeout -k 1 9 setpriv --no-new-privs \
     strace -f -e execve -o "$tmp/trace" \
     env -i SHELL=/bin/sh PATH=/usr/bin:/bin \
     HOME="$HOME_L" LOGNAME="$L" \
     /bin/sh -c "\$HOME/nightly/save-summary $day" </dev/null 2>&1
  ) || status=$?
  if grep -Eq 'execve[(]"([^"]*/)?sudo"' "$tmp/trace"; then
    fail "The job runs \`sudo\`. At night nobody can type a password, and the job does not need the rights of root. Repair the cause instead."
  fi
  if [[ $message == *"$out"*"Permission denied"* || $message == *"out/"*"Permission denied"* ]]; then
    fail "The job may not write into the directory \`~/nightly/out\`. It runs as learner, so look at the owner of this directory with \`ls -ld ~/nightly/out\`."
  fi
  if [[ $message == *"day-summary: command not found"* || $message == *"day-summary: not found"* ]]; then
    fail "The job does not find the program \`day-summary\`. cron looks for programs only in \`/usr/bin\` and \`/bin\`."
  fi
  ((status == 0)) ||
    fail "The check ran the job as cron does, for the day $day, in the directory \`$from\`. It ended with the exit status $status. The message was: \`${message:0:160}\`"

  [[ $from != "$HOME_L" ]] || stage "It writes the summary into a file"
  [[ -f $file && ! -L $file ]] ||
    fail "The check ran the job for the day $day in the directory \`$from\`. There was no error, but there is no file \`~/nightly/out/$day.txt\`."
  not_public "$file"
  want=$(/usr/local/bin/day-summary "$day")
  [[ $(<"$file") == "$want" ]] ||
    fail "The file \`~/nightly/out/$day.txt\` should contain \`$want\`, but it contains \`$(head -c 120 "$file")\`."
}

check_nightly() {
  local job=$HOME_L/nightly out=$HOME_L/nightly/out tmp day days=()
  stage "cron may run the script"
  [[ -f $job/save-summary ]] || fail "There is no file \`~/nightly/save-summary\` any more. Reset the machine to get it back."
  as "$L" test -x "$job/save-summary" ||
    fail "The script \`~/nightly/save-summary\` may not be run. Look at its permissions with \`ls -l ~/nightly\`."

  stage "No other user can change the job"
  not_public "$job"
  not_public "$job/save-summary"
  [[ -d $out ]] || fail "There is no directory \`~/nightly/out\` any more. Create it with \`mkdir ~/nightly/out\`."
  not_public "$out"

  stage "It runs without your settings"
  # Only days without a file, so that nothing of the learner's is overwritten or deleted.
  for day in 2026-12-{01..27}; do
    [[ -e $out/$day.txt || -L $out/$day.txt ]] || days+=("$day")
  done
  ((${#days[@]} >= 2)) || fail "The check needs two days without a file in \`~/nightly/out\`. Delete some of the files, and check again."
  tmp=$(as "$L" mktemp -d) || fail "The check could not create a directory for its test. Press the button again after a moment."
  trap "rm -f -- '$out/${days[0]}.txt' '$out/${days[1]}.txt' '$tmp/trace'; rmdir -- '$tmp'" EXIT
  try_job "$HOME_L" "${days[0]}"
  stage "It works in every directory"
  try_job "$tmp" "${days[1]}"
  note "The check ran the job twice as cron does, for two different days, and deleted the two files again."
}
