# check: repair
# fails at: The service can read the file, but not change it
chown station /etc/station/api.d/40-alerts.conf
systemctl restart station-api
