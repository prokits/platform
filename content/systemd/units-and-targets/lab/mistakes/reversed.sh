# fails at: The web site waits until the database is ready
cp "$HOME_L"/units/*.service /run/systemd/system/
sed -i '1a [Unit]\nAfter=web.service\n' /run/systemd/system/db.service
systemctl start web
