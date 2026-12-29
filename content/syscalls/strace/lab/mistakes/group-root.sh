# check: repair
# fails at: Nobody else can read the token
chmod 640 /etc/station/api.d/40-alerts.conf
usermod -aG root station
systemctl restart station-api
