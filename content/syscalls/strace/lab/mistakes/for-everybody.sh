# check: repair
# fails at: Nobody else can read the token
chmod 644 /etc/station/api.d/40-alerts.conf
systemctl restart station-api
