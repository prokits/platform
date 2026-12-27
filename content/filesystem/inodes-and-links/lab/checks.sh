answer_remaining() {
  stat -c %h "$HOME_L/links/gust"
}

check_links() {
  local dir="$HOME_L/links" target count

  stage "gust and kept name the same inode"
  [[ -f $dir/gust && ! -L $dir/gust ]] || fail "There is no regular file called \`gust\` in \`~/links\`."
  [[ ! -L $dir/kept ]] || fail "\`kept\` is a symbolic link. It has its own inode."
  [[ -f $dir/kept ]] || fail "There is no regular file called \`kept\` in \`~/links\`."
  [[ $dir/gust -ef $dir/kept ]] || fail "\`gust\` and \`kept\` have different inodes. A copy can have identical contents."

  stage "out/live is a symbolic link to gust"
  [[ -L $dir/out/live ]] || fail "\`out/live\` is missing or is not a symbolic link."
  target=$(as "$L" realpath -e "$dir/out/live" 2>/dev/null) || fail "The link \`out/live\` does not resolve. A relative target starts in \`out\`."
  [[ $target == "$(realpath -e "$dir/gust")" ]] || fail "\`out/live\` leads to \`$target\`. It would miss a replacement of \`gust\`."

  stage "Exactly two hard links"
  count=$(stat -c %h "$dir/gust")
  [[ $count == 2 ]] || fail "\`gust\` has $count hard links. There is another name besides \`gust\` and \`kept\`."
}
