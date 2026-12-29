# after: boot-and-kernel/rescue-modes
# A small program that Tomas is testing. It runs in namespaces of its own, so it does not disturb the station.
if [[ ! -e /etc/systemd/system/tide-box.service ]]; then
  cat > /usr/local/bin/tide-box <<'END'
#!/bin/sh
# Tomas: a first test for a tide service. It answers on a port of its own.
hostname tidepool
ip link set lo up
trap 'kill $!; exit 0' TERM
socat TCP-LISTEN:4117,fork,reuseaddr SYSTEM:"echo High water at 14\:52" &
wait
END
  chmod 755 /usr/local/bin/tide-box
  cat > /etc/systemd/system/tide-box.service <<'END'
[Unit]
Description=Test of the tide service, in a box

[Service]
ExecStart=/usr/bin/unshare --uts --pid --net --fork --mount-proc --kill-child=TERM /usr/local/bin/tide-box

[Install]
WantedBy=multi-user.target
END
  systemctl daemon-reload
  systemctl enable -q --now tide-box
fi
# Process 1 of the learner's own box. It does not listen to the signal TERM yet.
give "$HOME_L/box.sh" 755 <<'END'
#!/bin/sh
# The first process of my box.
hostname box
while true; do
  sleep 1
done
END
