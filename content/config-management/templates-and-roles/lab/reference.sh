# on: desk
# Ansible logs in to gull, so it needs a key that opens without questions.
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"
# on: gull
let_in "$PUBLIC"
# on: desk
cd "$HOME_L/station" || exit 1

# The playbook uses the two roles.
as "$L" tee site.yml > /dev/null <<'END'
- name: Weather station
  hosts: servers
  become: true
  gather_facts: false
  roles:
    - station
    - web
END

# The settings become a template with two variables, and the role says what is usual for one of them.
cd roles/station || exit 1
as "$L" mkdir -p templates defaults handlers
[[ ! -e files/station.conf ]] || as "$L" mv files/station.conf templates/station.conf.j2
as "$L" sed -i -e 's/^station_name = .*/station_name = {{ inventory_hostname }}/' -e 's/^interval_s = .*/interval_s = {{ interval_s }}/' templates/station.conf.j2
as "$L" tee defaults/main.yml > /dev/null <<< 'interval_s: 10'

# The task fills in the template, and calls the handler if the file on gull has changed.
as "$L" python3 - <<'PY'
file = "tasks/main.yml"
text = open(file).read()
old = """  copy:
    src: station.conf
    dest: /etc/station/station.conf
    mode: "0644"
  tags: settings
"""
new = """  template:
    src: station.conf.j2
    dest: /etc/station/station.conf
    mode: "0644"
  tags: settings
  notify: Restart the station
"""
open(file, "w").write(text.replace(old, new))
PY
as "$L" tee handlers/main.yml > /dev/null <<'END'
- name: Restart the station
  systemd_service:
    name: "{{ item }}"
    state: restarted
  loop:
    - station-collect.service
    - station-api.service
END

# The servers of this group measure every five seconds.
cd ../..
as "$L" sed -i '1i interval_s: 5' group_vars/servers.yml
rm -f /run/reference.done
at=$(agent_socket)
setsid bash -c 'runuser -u "$0" -- env HOME="$1" ${2:+SSH_AUTH_SOCK="$2"} ansible-playbook site.yml --tags settings > /run/reference.txt 2>&1 < /dev/null; echo $? > /run/reference.done' \
  "$L" "$HOME_L" "$at" > /dev/null 2>&1 < /dev/null &

# Everything goes into git, except the password of the vault and the log.
as "$L" tee .gitignore > /dev/null <<'END'
vault.pass
ansible.log
END
as "$L" git config --global user.name > /dev/null || as "$L" git config --global user.name learner
as "$L" git config --global user.email > /dev/null || as "$L" git config --global user.email learner@desk
[[ -d .git ]] || as "$L" git init -q -b main
as "$L" git add .
as "$L" git commit -q -m "Measure every five seconds"
# on: desk
wait_for 80 test -e /run/reference.done || true
# on: desk
wait_for 80 test -e /run/reference.done || true
[[ $(cat /run/reference.done 2> /dev/null) == 0 ]] || { echo "Ansible has not finished:"; tail -n 20 /run/reference.txt; exit 1; }
grep -A 1 'PLAY RECAP' /run/reference.txt
