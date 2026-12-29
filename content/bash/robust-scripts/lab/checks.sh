check_lint() {
  local script=$HOME_L/robust/count-lines tmp out status=0 found
  stage "ShellCheck finds nothing"
  [[ -f $script ]] || fail "There is no file \`~/robust/count-lines\` any more. Reset the machine to get it back."
  found=$(as "$L" shellcheck -f gcc "$script" 2>&1 | head -n 1)
  [[ ! $found ]] ||
    fail "The check ran \`shellcheck ~/robust/count-lines\`, and it still has something to say about line $(cut -d: -f2 <<< "$found"): \`$(cut -d: -f4- <<< "$found" | cut -c2-140)\`"

  stage "It counts the lines of each file"
  tmp=$(mktemp -d) || fail "The check could not create a directory for its test. Press the button again after a moment."
  trap "rm -f -- '$tmp/sea wall.csv' '$tmp/buoy.csv'; rmdir -- '$tmp'" EXIT
  printf 'a\nb\nc\n' > "$tmp/sea wall.csv"
  printf 'a\n' > "$tmp/buoy.csv"
  chmod -R a+rX "$tmp"
  out=$(cd / && as "$L" timeout 10 bash "$script" "$tmp" 2>&1 </dev/null) || status=$?
  [[ $out == *"3 sea wall.csv"* && $out == *"1 buoy.csv"* ]] ||
    fail "The check ran the script with a directory that contains \`buoy.csv\` with one line and \`sea wall.csv\` with three lines. The script printed: \`${out:0:200}\`"

  stage "It stops if there is no such directory"
  status=0
  out=$(cd "$tmp" && as "$L" timeout 10 bash "$script" /srv/no-such-directory 2>/dev/null </dev/null) || status=$?
  [[ ! $out ]] ||
    fail "The check ran the script with a directory that does not exist. The script did not stop after the failed \`cd\`. It counted the files in the current directory instead."
  ((status != 0)) ||
    fail "The check ran the script with a directory that does not exist. The script stopped, but its exit status was 0. It should be another number, for example with \`exit 1\`."
  note "The check ran your script with a file whose name contains a space, and with a directory that does not exist."
}
