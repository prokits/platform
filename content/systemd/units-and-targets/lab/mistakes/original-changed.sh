# fails at: The web site waits until the database is ready
cp "$HOME_L"/units/*.service /run/systemd/system/
sed -i '/^Wants=/a After=db.service' "$HOME_L/units/web.service"
systemctl start web
