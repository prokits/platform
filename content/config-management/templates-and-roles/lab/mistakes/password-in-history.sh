# fails at: Your files are in git, and the password of the vault is not
# git add . has taken everything, also the password that opens the vault.
# on: desk
cd "$HOME_L/station" || exit 1
as "$L" tee site.yml > /dev/null <<'END'
- name: Weather station
  hosts: servers
  become: true
  gather_facts: false
  roles:
    - station
    - web
END
cd roles/station || exit 1
as "$L" mkdir -p templates defaults handlers
as "$L" mv files/station.conf templates/station.conf.j2
as "$L" sed -i -e "s/^station_name = .*/station_name = {{ inventory_hostname }}/" -e "s/^interval_s = .*/interval_s = {{ interval_s }}/" templates/station.conf.j2
as "$L" tee defaults/main.yml > /dev/null <<< "interval_s: 10"
as "$L" sed -i -e "/The settings of the station/,/tags/s/copy:/template:/" -e "s/src: station.conf$/src: station.conf.j2/" tasks/main.yml
as "$L" sed -i "1i interval_s: 5" ../../group_vars/servers.yml
as "$L" sed -i "s/^  tags: settings/  tags: settings\n  notify: Restart the station/" tasks/main.yml
as "$L" tee handlers/main.yml > /dev/null <<'END'
- name: Restart the station
  systemd_service:
    name: "{{ item }}"
    state: restarted
  loop:
    - station-collect.service
    - station-api.service
END
cd ../..
as "$L" git config --global user.name learner
as "$L" git config --global user.email learner@desk
as "$L" git init -q -b main
as "$L" git add .
as "$L" git commit -q -m "The weather station as two roles"
as "$L" git rm -q --cached vault.pass
as "$L" tee .gitignore > /dev/null <<< vault.pass
as "$L" git add .
as "$L" git commit -q -m "Without the password"
# on: gull
sed -i "s/^interval_s = .*/interval_s = 5/" /etc/station/station.conf
systemctl restart station-collect
