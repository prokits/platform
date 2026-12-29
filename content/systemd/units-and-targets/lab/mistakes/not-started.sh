# fails at: The log shows the right order
cp "$HOME_L"/units/*.service /run/systemd/system/
systemctl start web
sleep 4
sed -i '/^Wants=/a After=db.service' /run/systemd/system/web.service
