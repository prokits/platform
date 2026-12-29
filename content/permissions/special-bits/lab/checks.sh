answer_tmp_mode() {
  mode /tmp
}

check_audit() {
  local sample=/usr/local/lib/catalogue report line
  stage "The program sudo still works"
  [[ -u /usr/bin/sudo && -x /usr/bin/sudo && $(stat -c %u /usr/bin/sudo) == 0 ]] ||
    fail "The program \`/usr/bin/sudo\` has lost its setuid permission, so nobody can use it any more. Only \`$sample\` should be changed. Choose \"Reset the machine\" in the menu above the terminal, and try again."

  stage "The program that belongs to no package has no setuid"
  if [[ -u $sample ]]; then
    fail "The program \`$sample\` still has setuid. Its permissions are $(stat -c %A "$sample"). The \`s\` in the place of the first \`x\` should disappear."
  fi
  # A scan of the whole system can take longer than a check may take.
  if ! report=$(find /usr/local /srv /opt /home /root /var/tmp \
      -xdev -type f -perm -4000 -exec dpkg -S {} + 2>&1); then
    while IFS= read -r line; do
      case $line in
        'dpkg-query: no path found matching pattern '*)
          fail "The file \`${line#*pattern }\` has setuid, but it belongs to no package. If it is one of your copies from this lesson, delete it with \`sudo rm\`. Otherwise switch setuid off with \`sudo chmod u-s\`." ;;
      esac
    done <<< "$report"
    fail "The check could not find out for every program with setuid which package it belongs to. Press the button again after a moment."
  fi
  note "No program outside the packages has setuid any more."
}

check_charts() (
  local dir=/srv/charts bits person file group
  stage "The directory exists and belongs to the group devs"
  [[ -d $dir && ! -L $dir ]] ||
    fail "There is no directory \`$dir\` yet. You create it with \`sudo mkdir $dir\`."
  group=$(stat -c %G "$dir")
  [[ $group == devs ]] ||
    fail "The directory \`$dir\` belongs to the group \`$group\`, and it should belong to \`devs\`. The command \`chgrp\` changes the group."

  # Remove only the files that this check has created, also when a stage fails.
  probes=()
  trap 'rm -f -- "${probes[@]}"' EXIT

  stage "Amara and Tomas can create files, and other users cannot"
  bits=$(stat -c %A "$dir")
  for person in amara tomas; do
    file=$(as "$person" mktemp "$dir/.$person.XXXXXX" 2>/dev/null) ||
      fail "The user \`$person\` could not create a file in \`$dir\`. The permissions are \`$bits\`. The group needs \`r\`, \`w\` and \`x\`."
    probes+=("$file")
  done
  as nobody test ! -w "$dir" ||
    fail "Every user on gull can create and delete files in \`$dir\`. The permissions are \`$bits\`. Take the \`w\` away from the others."
  as nobody bash -c '[[ -r $1 && -x $1 ]]' _ "$dir" ||
    fail "Other users cannot list \`$dir\` or go into it. The permissions are \`$bits\`. The others need \`r\` and \`x\`."

  stage "New files belong to the group devs"
  for file in "${probes[@]}"; do
    group=$(stat -c %G "$file")
    person=$(stat -c %U "$file")
    [[ $group == devs ]] ||
      fail "The check created a file as \`$person\`, and it belongs to the group \`$group\` instead of \`devs\`. The directory needs setgid, which you switch on with \`chmod g+s\`."
  done
  [[ -g $dir ]] ||
    fail "The directory \`$dir\` has no setgid. New files would get the main group of the user who creates them."

  stage "Nobody can delete the files of somebody else"
  if as tomas rm -f -- "${probes[0]}" 2>/dev/null; then
    fail "The user \`tomas\` was able to delete a file that belongs to \`amara\`. The directory needs the sticky bit, which you switch on with \`chmod +t\`."
  fi
  if as amara rm -f -- "${probes[1]}" 2>/dev/null; then
    [[ ! -k $dir ]] ||
      fail "The user \`amara\` was able to delete a file that belongs to \`tomas\`, although the sticky bit is on. The reason is that \`$dir\` belongs to \`$(stat -c %U "$dir")\`, and the owner of the directory may always delete files in it. Give the directory to \`root\` with \`chown\`."
    fail "The user \`amara\` was able to delete a file that belongs to \`tomas\`. The directory needs the sticky bit, which you switch on with \`chmod +t\`."
  fi
  note "The check created a file as \`amara\` and a file as \`tomas\`. Both files belong to \`devs\`, and neither of the two could delete the file of the other."
)
