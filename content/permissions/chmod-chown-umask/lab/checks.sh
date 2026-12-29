# Lab 5.2: chmod, chown and umask.

answer_open_to_all() { printf '%s\n' README.txt README '~/release/README.txt' ./README.txt; }

answer_home_mode() { mode "$HOME_L"; }

check_release() {
  local tree=$HOME_L/release name bits lost
  lost="Choose \"Reset the machine\" in the menu above the terminal to get the package back."

  stage "Everybody can go into the public directories"
  [[ -d $tree ]] || fail "There is no directory \`~/release\` any more. $lost"
  for name in release release/docs; do
    [[ -d $HOME_L/$name && ! -L $HOME_L/$name ]] || fail "\`~/$name\` is missing, or it is not a directory. $lost"
    bits=$(mode "$HOME_L/$name")
    (( (8#$bits & 0555) == 0555 )) ||
      fail "The directory \`~/$name\` has the permissions $bits, so some users cannot list it or go into it. The owner, the group and the others all need \`r\` and \`x\`."
    (( (8#$bits & 0022) == 0 )) ||
      fail "The directory \`~/$name\` has the permissions $bits, so other users can create and delete files in it. Take the \`w\` away from the group and the others."
    (( (8#$bits & 07000) == 0 )) ||
      fail "The directory \`~/$name\` has the permissions $bits. The first digit stands for special permissions that this package does not need. Set it to 0, for example with \`chmod 00755\`."
  done

  # The home directory is private. So the package is tested from its own directory, as if it were in a public place.
  cd "$tree" || fail "The directory \`~/release\` cannot be opened. $lost"
  stage "Everybody can read the two texts, and only you can change them"
  for name in README.txt docs/sample.txt; do
    [[ -f $name && ! -L $name ]] || fail "The file \`~/release/$name\` is missing. $lost"
    bits=$(mode "$name")
    (( (8#$bits & 0111) == 0 )) ||
      fail "The file \`~/release/$name\` has the permissions $bits, so it is marked as a program. It is a text, so nobody needs an \`x\` for it."
    (( (8#$bits & 0022) == 0 )) ||
      fail "The file \`~/release/$name\` has the permissions $bits, so other users can change it. Take the \`w\` away from the group and the others."
    (( (8#$bits & 0444) == 0444 )) && as nobody cat -- "$name" > /dev/null 2>&1 ||
      fail "The file \`~/release/$name\` has the permissions $bits, so some users cannot read it. The owner, the group and the others all need an \`r\`."
  done

  stage "Everybody can run the two scripts, and only you can change them"
  for name in first.sh last.sh; do
    [[ -f $name && ! -L $name ]] || fail "The file \`~/release/$name\` is missing. $lost"
    bits=$(mode "$name")
    (( (8#$bits & 0022) == 0 )) ||
      fail "The script \`~/release/$name\` has the permissions $bits, so other users can change it. Take the \`w\` away from the group and the others."
    (( (8#$bits & 0555) == 0555 )) ||
      fail "The script \`~/release/$name\` has the permissions $bits, so some users cannot run it. To run a script, the owner, the group and the others all need \`r\` and \`x\`."
  done

  stage "Only you can use the directory with the key"
  [[ -d keys && ! -L keys && -f keys/example && ! -L keys/example ]] ||
    fail "The directory \`~/release/keys\` or the file \`example\` in it is missing. $lost"
  [[ $(stat -c %U keys) == "$L" && $(stat -c %U keys/example) == "$L" ]] ||
    fail "The directory \`~/release/keys\` and the key in it should belong to you. Look at the owner with \`ls -l keys\`."
  bits=$(mode keys)
  (( (8#$bits & 0077) == 0 )) ||
    fail "The directory \`~/release/keys\` has the permissions $bits, so other users can do something with it. The group and the others should have no permissions at all."
  (( (8#$bits & 0700) == 0700 )) ||
    fail "The directory \`~/release/keys\` has the permissions $bits, so you cannot use it fully yourself. The owner needs \`r\`, \`w\` and \`x\`."
  bits=$(mode keys/example)
  (( (8#$bits & 0077) == 0 )) ||
    fail "The key \`~/release/keys/example\` has the permissions $bits, so other users can do something with it. The group and the others should have no permissions at all."
  (( (8#$bits & 0400) == 0400 )) ||
    fail "The key \`~/release/keys/example\` has the permissions $bits, so you cannot read it yourself. The owner needs an \`r\`."
  (( (8#$bits & 0111) == 0 )) ||
    fail "The key \`~/release/keys/example\` has the permissions $bits, so it is marked as a program. Take the \`x\` away."
}
