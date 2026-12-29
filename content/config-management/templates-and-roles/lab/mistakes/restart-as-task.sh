# fails at: A handler restarts the collector
# The restart is an ordinary task, so it happens in every run.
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
as "$L" tee -a tasks/main.yml > /dev/null <<'END'

- name: The collector knows the new settings
  systemd_service:
    name: station-collect.service
    state: restarted
  tags: settings
END
# on: gull
sed -i "s/^interval_s = .*/interval_s = 5/" /etc/station/station.conf
systemctl restart station-collect
