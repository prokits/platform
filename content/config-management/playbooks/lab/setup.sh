# after: networking/dns ssh/ssh-basics ssh/ssh-keys config-management/ansible-basics
# Somebody has changed three things on gull by hand, and told nobody. This happens once. Afterwards gull stays as the
# learner's playbook leaves it.
mark=/var/lib/course/playbooks/drift
if [[ ! -e $mark ]]; then
  mkdir -p "${mark%/*}"
  chmod 0755 /srv/team
  # station-api is not told, so nobody sees this one before the next start of the service.
  sed -i -E 's/^units[[:space:]]*=.*/units = imperial/' /etc/station/station.conf
  systemctl disable -q --now station-archive.timer
  touch $mark
fi
# on: desk
# The settings of gull as they were agreed. They come from the course and not from gull, because gull has been changed.
give "$HOME_L/station/files/station.conf" <<'END'
# /etc/station/station.conf
# Settings for station-collect and station-api. See station-collect(8).
station_name = gull
sensor_device = /dev/ttyS1
sensor_baud = 9600
interval_s = 10
data_dir = /var/lib/station/readings
keep_days = 30
gale_kn = 34
units = metric
api_listen = 127.0.0.1:8080
END
