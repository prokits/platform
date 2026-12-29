# What lesson 16.1 leaves behind:
#
#   desk  ~/station/ansible.cfg and ~/station/hosts.ini, with gull in the group `servers`. `ansible servers -m ping`, typed in
#         ~/station, reaches gull.
#   gull  /etc/sudoers.d/ansible: learner may use sudo without a password, only for this chapter.
#
# Files of the learner's own stay if they say the same, in whatever words.
rule='learner ALL=(ALL) NOPASSWD: ALL'
file=/etc/sudoers.d/ansible
if [[ -d /etc/sudoers.d && $(grep -v '^#' $file 2> /dev/null) != "$rule" ]]; then
  printf '%s\n' '# From chapter 16: Ansible works on gull as learner, without a password.' "$rule" > /run/ansible-rule
  install -o root -g root -m 440 /run/ansible-rule $file
  rm /run/ansible-rule
fi

# on: desk
dir=$HOME_L/station
[[ -d $dir ]] || install -d -o "$L" -g "$L" "$dir"
# The value of a setting in ansible.cfg, and the hosts of the group `servers`.
setting() { sed -nE "s/^[[:space:]]*$1[[:space:]]*=[[:space:]]*(.*[^[:space:]])[[:space:]]*$/\1/p" "$dir/ansible.cfg" 2> /dev/null | tail -n 1; }
members() { awk '/^[[:space:]]*\[/ { inside = ($0 ~ /^[[:space:]]*\[servers\][[:space:]]*$/); next } inside && NF && !/^[[:space:]]*[#;]/ { print $1 }' "$dir/hosts.ini" 2> /dev/null; }

if [[ $(setting inventory) != ?(./)hosts.ini || $(setting log_path) != ?(./)ansible.log ]]; then
  [[ ! -e $dir/ansible.cfg ]] || mv --backup=numbered "$dir/ansible.cfg" "$dir/ansible.cfg.yours"
  give "$dir/ansible.cfg" <<'SETTINGS'
[defaults]
inventory = hosts.ini
log_path = ansible.log
interpreter_python = /usr/bin/python3

[ssh_connection]
pipelining = true
ssh_args = -C
SETTINGS
fi
if [[ $(members) != gull ]]; then
  [[ ! -e $dir/hosts.ini ]] || mv --backup=numbered "$dir/hosts.ini" "$dir/hosts.ini.yours"
  give "$dir/hosts.ini" <<'HOSTS'
[servers]
gull
HOSTS
fi
true
