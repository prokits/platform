# Other users than the owner, amara and tomas should have no access. getfacl -e also prints what the mask leaves of an entry.
private_log() {
  local path=$1 entry rights acl
  acl=$(getfacl -cpe -- "$path") || fail "The check could not read the ACL of \`$path\`. Press the button again after a moment."
  while read -r entry rights; do
    case $entry in
      user::*|user:amara:*|user:tomas:*|user:pat:*|user:root:*) continue ;;
      user:*|group:*|other:*)
        rights=${rights:-${entry##*:}}
        [[ ${rights##*:} == --- ]] ||
          fail "The entry \`$entry\` of \`$path\` gives access to somebody who should not have it. Only pat, Amara and Tomas should be able to use the log files. Look at the list with \`sudo getfacl $path\`." ;;
    esac
  done <<< "$acl"
}

log_access() {
  local path=$1 which=$2 again=$3
  private_log "$path"
  as pat bash -c '[[ -r $1 && -w $1 ]]' _ "$path" ||
    fail "The user \`pat\` cannot read and write $which any more. The file belongs to pat, so the owner needs \`rw\`."
  as tomas bash -c ': < "$1"' _ "$path" 2>/dev/null ||
    fail "The user \`tomas\` cannot read $which. $again"
  if as tomas test -w "$path"; then
    fail "The user \`tomas\` can change $which, but Tomas should only read it. The entry for \`tomas\` should have no \`w\`. Use \`rX\` for Tomas and \`rwX\` for Amara."
  fi
  as amara bash -c ': < "$1" && : >> "$1"' _ "$path" 2>/dev/null ||
    fail "The user \`amara\` cannot read and change $which. $again"
}

check_logs() (
  local dir=/var/log/station path
  stage "The log files still belong to pat"
  [[ -d $dir && ! -L $dir ]] ||
    fail "The directory \`$dir\` does not exist any more. Choose \"Reset the machine\" in the menu above the terminal to get it back."
  [[ -f $dir/old.log && ! -L $dir/old.log ]] ||
    fail "The file \`$dir/old.log\` does not exist any more. Choose \"Reset the machine\" in the menu above the terminal to get it back."
  for path in "$dir" "$dir/old.log"; do
    [[ $(owner "$path") == pat:pat ]] ||
      fail "\`$path\` belongs to \`$(owner "$path")\`, and it should belong to \`pat:pat\`. You can change this with \`sudo chown pat:pat $path\`."
  done

  stage "Only pat, Amara and Tomas can use the directory"
  private_log "$dir"
  as pat bash -c '[[ -r $1 && -w $1 && -x $1 ]]' _ "$dir" ||
    fail "The user \`pat\` cannot use the directory \`$dir\` fully any more. The owner needs \`rwx\`."
  as tomas bash -c '[[ -r $1 && -x $1 ]]' _ "$dir" ||
    fail "The user \`tomas\` cannot list the directory \`$dir\` or go into it. Look at the entry for \`tomas\` and at the mask with \`sudo getfacl $dir\`."
  if as tomas test -w "$dir"; then
    fail "The user \`tomas\` can create and delete files in \`$dir\`, but Tomas should only read. The entry for \`tomas\` should have no \`w\`."
  fi
  as amara bash -c '[[ -r $1 && -w $1 && -x $1 ]]' _ "$dir" ||
    fail "The user \`amara\` cannot create and delete files in \`$dir\` yet. The directory needs an entry for \`amara\` with \`rwx\`, and the mask must allow it too."

  stage "Amara can change the old log file, and Tomas can read it"
  log_access "$dir/old.log" "the file \`$dir/old.log\`" "Look at the entry and at the mask with \`sudo getfacl $dir/old.log\`."

  stage "The same is true for a new log file"
  # Ask for 0666, as a program that writes a log does. mktemp would ask for 0600.
  fresh=$dir/.check-$$-$RANDOM.log
  as pat bash -c 'set -C; umask 077; : > "$1"' _ "$fresh" ||
    fail "The user \`pat\` could not create a new file in \`$dir\`."
  trap 'rm -f -- "$fresh"' EXIT
  log_access "$fresh" "a new log file that \`pat\` has created" \
    "New files get their entries from the default ACL of the directory, which you set with \`setfacl -d\`. Look at the lines that begin with \`default:\` in \`sudo getfacl $dir\`."
  note "Amara could change the old log file and a new one. Tomas could read both of them, but not change them. No other user has access."
)
