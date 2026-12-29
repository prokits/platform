answer_cached() {
  local bytes
  bytes=$(fincore -b -n -o RES /var/tmp/block 2> /dev/null)
  # Until the learner has read a part of it, the answer is what the command in the question brings in.
  if ((${bytes:-0} >= 15000000 && bytes <= 30000000)); then echo $((bytes / 1048576)); else echo 20; fi
}

check_swap() {
  local file size
  stage "The swap file is in use"
  file=$(swapon --show=NAME,TYPE --noheadings --raw | awk '$2 == "file" { print $1; exit }')
  [[ -n $file ]] || fail "gull does not use a swap file at the moment: \`swapon --show\` does not list any. Create the file with \`dd\`, prepare it with \`mkswap\`, and switch it on with \`swapon\`."
  size=$(stat -c %s "$file")
  ((size >= 60 * 1024 * 1024 && size <= 140 * 1024 * 1024)) || fail "The swap file \`$file\` has $((size / 1024 / 1024)) MB. It should have about 64 MB."
  stage "Only root can read the swap file"
  [[ $(stat -c %U "$file") == root ]] || fail "The swap file \`$file\` belongs to \`$(stat -c %U "$file")\`. It can contain passwords and keys from the memory of any program, so it should belong to root."
  [[ $(mode "$file") == 600 ]] || fail "The swap file \`$file\` has the mode $(mode "$file"). It can contain passwords and keys from the memory of any program, so only root should be able to read it."
  stage "The swap file is used again after a restart"
  # The same thing that happens at the start of the system: switch on everything that /etc/fstab names.
  swapoff "$file"
  swapon -a 2> /dev/null
  if ! swapon --show=NAME --noheadings --raw | grep -qxF "$file"; then
    swapon "$file"
    grep -q "^[^#]*swap" /etc/fstab || fail "The file \`/etc/fstab\` does not contain a line for the swap file yet. So gull will not use it after the next restart."
    fail "The file \`/etc/fstab\` contains a line about swap, but \`swapon -a\` does not switch on \`$file\` with it. The line needs the path of the file, \`none\` for the directory, and \`swap\` for the type."
  fi
}

check_swappiness() {
  local value
  stage "The kernel uses the value 20"
  value=$(sysctl -n vm.swappiness)
  [[ $value == 20 ]] || fail "At the moment, the value of \`vm.swappiness\` is $value."
  stage "The value is set again after a restart"
  # The program that reads /etc/sysctl.d at the start of the system.
  sysctl -qw vm.swappiness=60
  /usr/lib/systemd/systemd-sysctl 2> /dev/null
  value=$(sysctl -n vm.swappiness)
  sysctl -qw vm.swappiness=20
  [[ $value == 20 ]] || fail "After a restart, the value of \`vm.swappiness\` would be $value. The settings for the kernel are read from files in \`/etc/sysctl.d\` whose names end with \`.conf\`."
}
