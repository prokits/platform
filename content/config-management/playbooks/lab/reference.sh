# on: desk
# Ansible logs in to gull, so it needs a key that opens without questions.
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"
# on: gull
let_in "$PUBLIC"
# on: desk
cd "$HOME_L/station" || exit 1
as "$L" tee site.yml > /dev/null <<'END'
- name: Weather station
  hosts: servers
  become: true
  gather_facts: false
  tasks:
    - name: The team has a shared directory
      file:
        path: /srv/team
        state: directory
        owner: root
        group: devs
        mode: "3775"

    - name: The settings of the station are correct
      copy:
        src: files/station.conf
        dest: /etc/station/station.conf
        mode: "0644"

    - name: The program ncdu is installed
      apt:
        name: ncdu
        state: present

    - name: Old readings are archived every night
      systemd_service:
        name: station-archive.timer
        state: started
        enabled: true
END
# The first run changes gull. The second one shows that nothing is left to do. Together they take one to three minutes, so
# they run by themselves, and the parts below wait for them.
rm -f /run/reference.done
at=$(agent_socket)
setsid bash -c 'runuser -u "$0" -- env HOME="$1" ${2:+SSH_AUTH_SOCK="$2"} bash -c "ansible-playbook site.yml && ansible-playbook site.yml" > /run/reference.txt 2>&1 < /dev/null; echo $? > /run/reference.done' \
  "$L" "$HOME_L" "$at" > /dev/null 2>&1 < /dev/null &
# on: desk
wait_for 80 test -e /run/reference.done || true
# on: desk
wait_for 80 test -e /run/reference.done || true
# on: desk
wait_for 80 test -e /run/reference.done || true
# on: desk
wait_for 80 test -e /run/reference.done || true
[[ $(cat /run/reference.done 2> /dev/null) == 0 ]] || { echo "Ansible has not finished:"; tail -n 20 /run/reference.txt; exit 1; }
grep -A 1 'PLAY RECAP' /run/reference.txt
