export const settings = "stty -a -F /dev/ttyS0";

// Paths and the optional allowlist arrive on stdin. find never follows a name
// to get its inode. %Y checks the referent separately, including broken links.
export const directoryQuery = `
IFS= read -r -d '' dir || exit 1
mapfile -d '' -t names
cd -- "$dir" 2>/dev/null || { printf 'missing'; exit 0; }
list() {
  if (( \${#names[@]} )); then
    for name in "\${names[@]}"; do
      [[ $name != */* && $name != . && $name != .. && ( -e $name || -L $name ) ]] && printf './%s\\0' "$name"
    done
  else
    find . -mindepth 1 -maxdepth 1 -print0
  fi
}
list | head -z -n9 | find -files0-from - -maxdepth 0 -printf '%f\\0%D:%i\\0%y\\0%n\\0%s\\0%b\\0%l\\0%Y\\0\\0' 2>/dev/null
pids=()
for pid in $(pgrep -u learner 2>/dev/null); do pids+=("/proc/$pid/fd"); done
(( \${#pids[@]} )) || exit 0
find "\${pids[@]}" -maxdepth 1 -lname '* (deleted)' -printf '%p\\0%l\\0' 2>/dev/null |
while IFS= read -r -d '' fd && IFS= read -r -d '' path; do
  last=\${path%" (deleted)"}
  [[ \${last%/*} == "$PWD" ]] || continue
  name=\${last##*/}
  if (( \${#names[@]} )); then
    for allowed in "\${names[@]}"; do [[ $name == "$allowed" ]] && break; done
    [[ $name == "$allowed" ]] || continue
  fi
  pid=\${fd#/proc/}; pid=\${pid%%/*}
  IFS= read -r comm < "/proc/$pid/comm" || continue
  stat -L --printf="%d:%i\\0%h\\0%s\\0%b\\0" "$fd" 2>/dev/null |
  while IFS= read -r -d '' id && IFS= read -r -d '' links && IFS= read -r -d '' size && IFS= read -r -d '' blocks; do
    [[ $links == 0 ]] && printf '%s\\0%s\\0f\\0%s\\0%s\\0%s\\0\\0f\\0%s %s fd %s\\0' "$name" "$id" "$links" "$size" "$blocks" "$comm" "$pid" "\${fd##*/}"
  done
done
exit 0`;

// Only the tracer needs to write into the private directory. Keep the
// pipeline's descriptors intact and return the trace separately from stdout.
// The course agent ignores SIGPIPE. Undo that before bash inherits it.
export const traceQuery = String.raw`
IFS= read -r -d '' dir || exit 1
IFS= read -r -d '' cmd || exit 1
tmp=$(mktemp -d /run/pipeline.XXXXXXXX) || exit 1
trap 'rm -rf -- "$tmp"' EXIT
chmod 711 "$tmp"
install -o learner -m 600 /dev/null "$tmp/trace" || exit 1
(
  ulimit -f 4096
  runuser -u learner -- env --default-signal=PIPE timeout -k 1 10 bash -c '
    cd -- "$1" || exit 1
    exec strace --kill-on-exit -f -ttt -y -s 1048576 -o "$2" \
      -e trace=clone,clone3,fork,vfork,read,write,close,splice,execve,exit_group bash -c -- "$3"
  ' bash "$dir" "$tmp/trace" "$cmd" </dev/null
) >"$tmp/out" 2>"$tmp/err"
status=$?
printf '%s %s %s\n' "$status" "$(stat -c %s "$tmp/out")" "$(stat -c %s "$tmp/err")"
head -c 65536 "$tmp/out"
head -c 65536 "$tmp/err"
LC_ALL=C grep -avE '^[0-9]+ +[0-9.]+ (read|close)\([1-9][0-9]*</' "$tmp/trace" | gzip -1
`;
