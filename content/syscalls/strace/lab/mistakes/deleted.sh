# check: repair
# fails at: The file still has its contents
rm /etc/station/api.d/40-alerts.conf
systemctl restart station-api
