answer_home_mode() {
  mode "$HOME_L"
}

check_release() {
  local tree=$HOME_L/release path file bits
  stage "Everyone can enter the public directories"
  for path in release release/docs; do
    file=$HOME_L/$path
    [[ -d $file && ! -L $file ]] ||
      fail "\`~/$path\` is missing or is not a directory."
    bits=$(mode "$file")
    (( (8#$bits & 0111) == 0111 )) ||
      fail "\`~/$path\` is $bits. At least one class lacks \`x\`."
    (( (8#$bits & 07022) == 0 )) ||
      fail "\`~/$path\` is $bits. It has extra write or special bits."
  done

  # Home is private. Test the tree from its root, as if unpacked
  # somewhere public, without granting access to the rest of home.
  cd "$tree" || fail "Cannot enter \`~/release\`."
  stage "Both texts are 644 and readable by nobody"
  for path in README.txt docs/sample.txt; do
    [[ -f $path && ! -L $path ]] ||
      fail "\`$path\` is missing or is not a regular file."
    bits=$(mode "$path")
    [[ $bits == 644 ]] ||
      fail "\`$path\` is $bits. The text files need mode 644."
    as nobody cat -- "$path" >/dev/null 2>&1 ||
      fail "From \`release\`, \`nobody\` cannot read \`$path\`."
  done

  stage "You can run both scripts"
  for path in first.sh last.sh; do
    [[ -f $path && ! -L $path ]] ||
      fail "\`$path\` is missing or is not a regular file."
    bits=$(mode "$path")
    (( (8#$bits & 07022) == 0 )) ||
      fail "\`$path\` is $bits. It has extra write or special bits."
    as "$L" bash -c '[[ -r $1 && -x $1 ]]' _ "$path" ||
      fail "\`$path\` is $bits. You need both read and execute."
  done

  stage "Only you can enter keys and read the key"
  [[ -d keys && ! -L keys && $(stat -c %U keys) == "$L" ]] ||
    fail "\`keys\` must be a directory you own."
  bits=$(mode keys)
  [[ $bits == [1357]00 ]] ||
    fail "\`keys\` is $bits. Only you should have access, including x."
  [[ -f keys/example && ! -L keys/example &&
     $(stat -c %U keys/example) == "$L" ]] ||
    fail "\`keys/example\` must be a regular file you own."
  bits=$(mode keys/example)
  [[ $bits == [46]00 ]] ||
    fail "\`keys/example\` is $bits. Only owner read and write fit."
  as nobody bash -c '[[ ! -x keys ]]' ||
    fail "\`nobody\` can enter \`keys\`."
}
