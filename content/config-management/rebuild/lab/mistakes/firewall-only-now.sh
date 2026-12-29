# check: base
# fails at: The firewall is on
# The rules are loaded, but the service is not enabled: after the next start, gull would be open.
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
tell SSH "$(cat "$HOME_L/station/roles/base/files/00-station.conf")"
tell SUDO "$(cat "$HOME_L/station/roles/base/files/amara")"
tell RULES "$(cat "$HOME_L/station/roles/base/files/nftables.conf")"
# on: gull
groupadd -g 1002 devs
groupadd -g 1005 ssh-users
useradd -m -u 1002 -s /bin/bash -G devs amara
useradd -m -u 1003 -s /bin/bash -G devs tomas
usermod -aG ssh-users "$L"
install -d -o root -g devs -m 3775 /srv/team
echo "$SSH" > /etc/ssh/sshd_config.d/00-station.conf
echo "$SUDO" > /etc/sudoers.d/amara
chmod 440 /etc/sudoers.d/amara
echo "$RULES" > /etc/nftables.conf
systemctl start nftables
