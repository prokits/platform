# check: base
# fails at: Amara and Tomas have an account with their old number
# Without a number in the task, the new gull gives the next free ones: 1001 for Amara, and 1002 for Tomas.
# on: desk
as "$L" tee -a "$HOME_L/station/roles/base/tasks/main.yml" > /dev/null <<'END'
- name: Amara and Tomas have an account
  user:
    name: "{{ item }}"
    groups: devs
    shell: /bin/bash
  loop:
    - amara
    - tomas

- name: The team has a shared directory
  file:
    path: /srv/team
    state: directory
    owner: root
    group: devs
    mode: "3775"

- name: The rules of the firewall are in place
  copy:
    src: nftables.conf
    dest: /etc/nftables.conf
    mode: "0755"
  notify: Load the firewall

- name: The firewall is on
  systemd_service:
    name: nftables
    state: started
END
# on: gull
groupadd -g 1002 devs
groupadd -g 1005 ssh-users
useradd -m -s /bin/bash -G devs amara
useradd -m -s /bin/bash -G devs tomas
