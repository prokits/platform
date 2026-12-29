# after: boot-and-kernel/rescue-modes
# The service for the display in the entrance hall. It runs as station and may not use port 17, so its first start has failed.
if [[ ! -e /etc/systemd/system/station-line.service ]]; then
  cat > /usr/local/bin/station-line <<'END'
#!/bin/sh
# Wait for the display on port 17, and answer with the newest reading.
exec socat -t 5 TCP-LISTEN:17,reuseaddr,fork \
  SYSTEM:"curl -s http\://127.0.0.1\:8080/latest; echo"
END
  chmod 755 /usr/local/bin/station-line
  cat > /etc/systemd/system/station-line.service <<'END'
[Unit]
Description=Newest reading for the display in the hall
After=station-api.service

[Service]
User=station
ExecStart=/usr/local/bin/station-line

[Install]
WantedBy=multi-user.target
END
  systemctl daemon-reload
  systemctl start station-line
fi
# A file that only its owner may read, for the experiment with root.
[[ -e $HOME_L/private.txt ]] || echo 'The spare key is in the blue box.' | as "$L" sh -c 'umask 077; cat > ~/private.txt'
