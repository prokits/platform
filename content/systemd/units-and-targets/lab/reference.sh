# Wants= starts the database together with the web site. After= makes the web site wait until the database is ready.
cp "$HOME_L"/units/db.service /run/systemd/system/
cat > /run/systemd/system/web.service <<'UNIT'
# Stands for a web site that needs the database.
[Unit]
Wants=db.service
After=db.service

[Service]
Type=oneshot
ExecStart=/bin/true
UNIT
systemctl start web
