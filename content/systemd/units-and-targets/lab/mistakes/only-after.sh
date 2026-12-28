# fails at: The web site asks for the database
cp "$HOME_L"/units/*.service /run/systemd/system/
sed -i 's/^Wants=/After=/' /run/systemd/system/web.service
systemctl start web
