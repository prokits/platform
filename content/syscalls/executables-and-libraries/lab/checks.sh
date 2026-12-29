check_wind() {
  local file=$HOME_L/programs/wind said
  stage "The program is still in its place"
  [[ -x $file ]] || fail "There is no program \`~/programs/wind\` any more, or it is not executable."
  [[ $(head -c 4 "$file") == $'\x7fELF' ]] || fail "The file \`~/programs/wind\` is not a compiled program any more. Delete the directory \`~/programs\` and reload the page to get the old files back."
  stage "It starts without any variable"
  said=$(cd / && runuser -u "$L" -- env -i "$file" 10 2>&1) || {
    [[ $said == *'cannot open shared object file'* && -e /usr/local/lib/libunits.so ]] && fail "The library is in \`/usr/local/lib\`, but the loader does not find it there yet. It only looks into its list of libraries, and this list is from before your copy."
    fail "Without the variable \`LD_LIBRARY_PATH\`, and in another directory, the program says: ${said##*: wind: }"
  }
  stage "It calculates correctly"
  [[ $said == *'19.4 knots'* ]] || fail "The program starts, but 10 m/s should be 19.4 knots. It prints: $said"
}

answer_machine() { echo AArch64; echo ARM; echo aarch64; echo arm64; echo 'ARM aarch64'; }
answer_libraries() { objdump -p /usr/sbin/nginx | grep -c NEEDED; }
