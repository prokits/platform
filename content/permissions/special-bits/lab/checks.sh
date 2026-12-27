answer_tmp_mode() {
  mode /tmp
}

check_team() (
  local team=/srv/team bits person file group report line
  stage "sudo still has setuid"
  [[ -u /usr/bin/sudo && -x /usr/bin/sudo &&
     $(stat -c %u /usr/bin/sudo) == 0 ]] ||
    fail "sudo is no longer a runnable setuid root program. Reload the page to restore it."

  stage "The team can write and others can only read"
  [[ -d $team && ! -L $team ]] || fail "$team is not a directory."
  group=$(stat -c %G "$team")
  [[ $group == devs ]] || fail "$team belongs to group $group, not devs."
  bits=$(mode "$team")
  (( (8#$bits & 0002) == 0 )) ||
    fail "$team is $bits. Even users outside devs have write access."
  as nobody bash -c '[[ -r $1 && -x $1 && ! -w $1 ]]' _ "$team" ||
    fail "nobody needs to list and search $team without write access."

  # Only unlink names this check created, including after a failed stage.
  probes=()
  trap 'rm -f -- "${probes[@]}"' EXIT
  for person in amara tomas; do
    file=$(as "$person" mktemp "$team/.$person.XXXXXX" 2>/dev/null) ||
      fail "$person could not create a file in $team (mode $bits)."
    probes+=("$file")
  done

  stage "New files belong to devs"
  for file in "${probes[@]}"; do
    group=$(stat -c %G "$file")
    person=$(stat -c %U "$file")
    [[ $group == devs ]] ||
      fail "$person created $file with group $group instead of devs."
  done
  [[ -g $team ]] ||
    fail "$team lacks setgid. A creator with a different primary group would keep it."

  stage "Neither member can remove the other's file"
  if as tomas rm -f -- "${probes[0]}" 2>/dev/null; then
    fail "tomas removed amara's file ${probes[0]}."
  fi
  if as amara rm -f -- "${probes[1]}" 2>/dev/null; then
    fail "amara removed tomas's file ${probes[1]}."
  fi
  note "amara and tomas each created a file in $team. Neither could remove the other's."

  # A cold scan of the entire system can outlast the check timer.
  stage "No unpackaged setuid file in the local trees"
  if ! report=$(find /usr/local /srv /opt /home /root /var/tmp \
      -xdev -type f -perm -4000 -exec dpkg -S {} + 2>&1); then
    while IFS= read -r line; do
      case $line in
        'dpkg-query: no path found matching pattern '*)
          fail "No package claims ${line#*pattern }. It still has setuid." ;;
      esac
    done <<< "$report"
    fail "The package check could not account for every setuid file."
  fi
)
