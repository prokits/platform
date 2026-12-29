# check: repair
# fails at: The service still has only the rights of the user station
mkdir -p /etc/systemd/system/station-api.service.d
printf '[Service]\nUser=root\n' > /etc/systemd/system/station-api.service.d/user.conf
systemctl daemon-reload
systemctl restart station-api
