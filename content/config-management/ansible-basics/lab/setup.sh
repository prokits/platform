# after: networking/dns ssh/ssh-basics ssh/ssh-keys
# Ansible logs in to gull as learner, and becomes root there with sudo. In this chapter sudo does not ask learner for the
# password, because Ansible would have to ask for it again at each run. The lesson says what this means for desk's key.
rule='learner ALL=(ALL) NOPASSWD: ALL'
file=/etc/sudoers.d/ansible
if [[ $(grep -v '^#' $file 2> /dev/null) != "$rule" ]]; then
  printf '%s\n' '# From chapter 16: Ansible works on gull as learner, without a password.' "$rule" > /run/ansible-rule
  install -o root -g root -m 440 /run/ansible-rule $file
  rm /run/ansible-rule
fi

# The settings of Ansible are given, and the learner writes the list of servers. practice.yml has one mistake: the line with
# `mode` begins one space too far to the right. It is only given once, so a file that has been repaired stays as it is.
# on: desk
give "$HOME_L/station/ansible.cfg" <<'SETTINGS'
[defaults]
inventory = hosts.ini
log_path = ansible.log
interpreter_python = /usr/bin/python3

[ssh_connection]
pipelining = true
ssh_args = -C
SETTINGS
give "$HOME_L/station/practice.yml" <<'PRACTICE'
- name: Practice
  hosts: servers
  tasks:
    - name: Everybody can read the settings
      file:
        path: /etc/station/station.conf
         mode: "0644"
PRACTICE
