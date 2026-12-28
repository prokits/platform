# fails at: The web site waits until the database is ready
cp "$HOME_L"/units/*.service /run/systemd/system/
echo 'After=db.service' >> /run/systemd/system/web.service
systemctl start web
