# after: boot-and-kernel/rescue-modes
# Two services that both want the whole processor.
[[ -e /usr/local/bin/forecast ]] || {
  cat > /usr/local/bin/forecast <<'END'
#!/bin/sh
# Calculate the wind of the next week, again and again.
# For this course, the program only counts.
while true; do n=$((n + 1)); done
END
  cat > /usr/local/bin/thumbs <<'END'
#!/bin/sh
# Make small pictures from the photos of the harbour camera.
# For this course, the program only counts.
while true; do n=$((n + 1)); done
END
  chmod 755 /usr/local/bin/forecast /usr/local/bin/thumbs
}
_unit() {
  [[ -e /etc/systemd/system/$1.service ]] && return
  cat > "/etc/systemd/system/$1.service" <<END
[Unit]
Description=$2

[Service]
ExecStart=/usr/local/bin/$1
DynamicUser=yes

[Install]
WantedBy=multi-user.target
END
  ln -sf "/etc/systemd/system/$1.service" "/etc/systemd/system/multi-user.target.wants/$1.service"
}
_unit forecast "Calculate the wind of the next week"
_unit thumbs "Make small pictures from the photos of the harbour camera"
systemctl start forecast thumbs
