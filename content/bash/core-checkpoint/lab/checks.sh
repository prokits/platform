answer_squeeze() {
  tr --help | awk '/--squeeze-repeats/ {sub(/,$/,"",$1); print $1}'
}

answer_editor() {
  readlink -f /usr/bin/vi
}

answer_scheduler() {
  ps -eo pid,ppid,comm | awk '$2==1 && $3=="cron" {print $1}'
}

answer_retries() {
  grep ',radio,retry$' "$HOME_L/dispatch/attempts.csv" |
    cut -d, -f1 | sort -u | wc -l
}

not_public() {
  local bits
  bits=$(stat -Lc %a -- "$1") || fail "Cannot inspect \`$1\`."
  (( (8#$bits & 2) == 0 )) ||
    fail "Mode $bits on \`$1\` gives write permission to everyone."
}

try_post() {
  local from=$1 batch=$2 file=$out/$2.txt status=0 message
  # Trace executions, not the script text: comments do not run sudo.
  message=$(cd "$from" || exit 1
   ulimit -f 64
   as "$L" timeout -k 1 7 setpriv --no-new-privs \
     strace -f -e execve -o "$tmp/trace" \
     env -i SHELL=/bin/sh PATH=/usr/bin:/bin \
     HOME="$HOME_L" LOGNAME="$L" \
     /bin/sh -c "\$HOME/dispatch/post $batch" </dev/null 2>&1
  ) || status=$?
  if grep -Eq 'execve[(]"([^"]*/)?sudo"' "$tmp/trace"; then
    fail 'The job runs `sudo`. It must run as `learner` throughout.'
  fi
  if [[ $message == *"station-label: command not found"* ||
        $message == *"station-label: not found"* ]]; then
    fail 'The job cannot find `station-label` on the scheduled PATH.'
  fi
  if [[ $from == "$HOME_L" ]]; then
    stage "A writable output directory"
    [[ -d $out ]] || fail 'There is no directory `~/dispatch/out`.'
    as "$L" test -w "$out" && as "$L" test -x "$out" ||
      fail 'Learner cannot create a file in `~/dispatch/out`.'
    stage "The batch label"
  fi
  (( status == 0 )) ||
    fail "From \`$from\` the job exits with $status. ${message:0:140}"
  [[ -f $file && ! -L $file ]] ||
    fail "From \`$from\` there is no regular file \`out/$batch.txt\`."
  not_public "$file"
  printf 'gull learner %s\n' "$batch" | as "$L" cmp -s - "$file" ||
    fail "\`out/$batch.txt\` must contain only \`gull learner $batch\`."
}

check_post() {
  local desk=$HOME_L/dispatch
  local post=$desk/post out=$desk/out
  local tmp first second batch
  stage "An executable job"
  [[ -f $post ]] || fail 'There is no file `~/dispatch/post`.'
  as "$L" test -x "$post" ||
    fail 'Learner cannot execute `~/dispatch/post`.'

  stage "No public write access"
  not_public "$desk"
  not_public "$post"
  if [[ -d $out ]]; then not_public "$out"; fi

  stage "A scheduled run without sudo"
  # Only remove labels made for this check, never a pre-existing batch.
  first=1$RANDOM
  second=2$RANDOM
  for batch in "$first" "$second"; do
    [[ ! -e $out/$batch.txt && ! -L $out/$batch.txt ]] ||
      fail "Test name $batch.txt is in use. Please check again."
  done
  tmp=$(as "$L" mktemp -d) || fail "Cannot make a test directory."
  trap "as learner rm -f -- '$out/$first.txt' '$out/$second.txt' \
    '$tmp/trace'; as learner rmdir '$tmp'" EXIT
  try_post "$HOME_L" "$first"
  stage "The same job from another directory"
  try_post "$tmp" "$second"
}
