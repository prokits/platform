# after: boot-and-kernel/rescue-modes
# The software of a new sensor has brought a timer. Every minute, it writes its own default value into the settings of the station.
if [[ ! -e /etc/systemd/system/sensor-defaults.timer ]]; then
  cat > /usr/local/bin/sensor-defaults <<'END'
#!/bin/sh
# Default values for the new wind sensor.
# Installed together with the software of the sensor.
file=/etc/station/station.conf
if ! grep -q '^gale_kn = 40$' "$file"; then
  new=$(sed 's/^gale_kn.*/gale_kn = 40/' "$file")
  printf '%s\n' "$new" > "$file"
fi
END
  chmod 755 /usr/local/bin/sensor-defaults
  cat > /etc/systemd/system/sensor-defaults.service <<'END'
[Unit]
Description=Default values for the new wind sensor

[Service]
Type=oneshot
ExecStart=/usr/local/bin/sensor-defaults
END
  cat > /etc/systemd/system/sensor-defaults.timer <<'END'
[Unit]
Description=Default values for the new wind sensor, every minute

[Timer]
OnActiveSec=5
OnUnitActiveSec=60
AccuracySec=1

[Install]
WantedBy=timers.target
END
  sed -i 's/^gale_kn.*/gale_kn = 40/' /etc/station/station.conf
  systemctl daemon-reload
  systemctl enable -q --now sensor-defaults.timer
fi
