answer_notice_group() {
  stat -c %G /srv/notice
}

# Look at effective grants, not the middle three mode bits.
private_log() {
  local path=$1 entry rights acl
  acl=$(getfacl -cpe -- "$path") || fail "Cannot read the ACL on $path."
  while read -r entry rights; do
    case $entry in
      user::*|user:amara:*|user:tomas:*|user:pat:*|user:root:*) continue ;;
      user:*|group:*|other:*)
        rights=${rights:-${entry##*:}}
        [[ ${rights##*:} == --- ]] ||
          fail "$path also grants access through \`$entry\`." ;;
    esac
  done <<< "$acl"
}

log_access() {
  local path=$1
  private_log "$path"
  as pat bash -c '[[ -r $1 && -w $1 ]]' _ "$path" ||
    fail "pat cannot both read and write $path."
  if ! as tomas bash -c ': < "$1"' _ "$path" 2>/dev/null; then
    if [[ $path == "$fresh" ]]; then
      fail "tomas could not read $path. The directory's defaults did not grant read access."
    fi
    fail "tomas could not read $path. Check the entry and its mask."
  fi
  if as tomas test -w "$path"; then
    fail "tomas can write $path as well as read it."
  fi
  as amara bash -c ': < "$1" && : >> "$1"' _ "$path" 2>/dev/null ||
    fail "amara could not open $path for both reading and writing."
  note "tomas could read $path but not write it. amara could do both."
}

check_logs() (
  local dir=/var/log/station path
  stage "The directory and old log still belong to pat:pat"
  [[ -d $dir && ! -L $dir ]] || fail "$dir is not a directory."
  [[ -f $dir/old.log && ! -L $dir/old.log ]] ||
    fail "$dir/old.log is missing or is not a regular file."
  for path in "$dir" "$dir/old.log"; do
    [[ $(owner "$path") == pat:pat ]] ||
      fail "$path belongs to $(owner "$path"), not pat:pat."
  done

  stage "Only pat and the two named users have access"
  private_log "$dir"
  as pat bash -c '[[ -r $1 && -w $1 && -x $1 ]]' _ "$dir" ||
    fail "pat lacks read, write or search on $dir."
  as tomas bash -c '[[ -r $1 && -x $1 ]]' _ "$dir" ||
    fail "tomas cannot list and search $dir. Check the entry and the mask."
  if as tomas test -w "$dir"; then
    fail "tomas can change names in $dir."
  fi
  as amara bash -c '[[ -r $1 && -w $1 && -x $1 ]]' _ "$dir" ||
    fail "amara lacks read, write or search on $dir. Check the mask too."

  stage "tomas can read the old log and amara can edit it"
  log_access "$dir/old.log"
  if [[ -f $dir/new && ! -L $dir/new ]]; then
    log_access "$dir/new"
  fi

  stage "A new log created by pat gives the same access"
  # Request 0666, as a log writer would. mktemp would request 0600.
  fresh=$dir/.check-$$-$RANDOM.log
  as pat bash -c 'set -C; umask 077; : > "$1"' _ "$fresh" ||
    fail "pat could not create $fresh."
  trap 'rm -f -- "$fresh"' EXIT
  log_access "$fresh"
)
