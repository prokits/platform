# The originals of the two practice units. The learner copies them to /run/systemd/system and changes the copies.
give "$HOME_L/units/a.service" <<'UNIT'
[Service]
Type=oneshot
ExecStart=/bin/sleep 3
UNIT

give "$HOME_L/units/b.service" <<'UNIT'
[Service]
Type=oneshot
ExecStart=/bin/true

[Unit]
Wants=a.service
UNIT
