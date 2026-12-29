# The API of the station does not start any more. A file with the settings of the new gale alerts was put in /etc/station/api.d yesterday
# evening. Only root may read it, the service runs as `station`, and its only message does not name a file.
file=/etc/station/api.d/40-alerts.conf
if [[ ! -e /var/lib/course/alerts ]]; then
  mkdir -p /var/lib/course
  install -m 600 /dev/stdin $file <<'END'
# Gale alerts go to the harbour office by text message.
alert_url = https://sms.station.internal/send
alert_token = 7f3c-91ab-e20d-55b8
END
  touch -d '2027-01-11 17:52' $file
  sha $file > /var/lib/course/alerts
  systemctl restart --no-block station-api
fi
