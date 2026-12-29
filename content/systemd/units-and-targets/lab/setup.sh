# Lesson 8.1: two small units for experiments. The learner copies them to /run/systemd/system and changes the copy.
give "$HOME_L/units/db.service" <<'UNIT'
# Stands for a database that needs three seconds to start.
[Service]
Type=oneshot
ExecStart=/bin/sleep 3
UNIT

give "$HOME_L/units/web.service" <<'UNIT'
# Stands for a web site that needs the database.
[Unit]
Wants=db.service

[Service]
Type=oneshot
ExecStart=/bin/true
UNIT
