# Lab 3.3: inodes and links.

answer_inode() { stat -c %i "$HOME_L/links/gust"; }
answer_remaining() { stat -c %h "$HOME_L/links/gust"; }

check_shortcut() {
  local link=$HOME_L/readings target

  stage "There is a symbolic link called \`readings\` in your home directory"
  if [[ ! -L $link ]]; then
    [[ ! -d $link ]] || fail "\`~/readings\` is a directory and not a link. If you copied the readings, delete the copy with \`rm -r ~/readings\` and use \`ln -s\` instead."
    [[ ! -e $link ]] || fail "\`~/readings\` is an ordinary file and not a symbolic link."
    fail "There is no link \`~/readings\` yet. The option \`-s\` of the \`ln\` command creates a symbolic link."
  fi

  stage "The link leads to the directory with the readings"
  target=$(readlink "$link")
  [[ -e $link ]] || fail "The link contains the path \`$target\`, but there is nothing at this path.$([[ $target == /* ]] || echo " The path does not start with a slash, so it is a relative path, and it starts in your home directory.")"
  [[ $(realpath "$link") == "$READINGS" ]] || fail "The link leads to \`$(realpath "$link")\`. It should lead to \`$READINGS\`."
}
