# check: repair
# fails at: The service is running
systemctl stop station-api
chgrp station /etc/station/api.d/40-alerts.conf
chmod 640 /etc/station/api.d/40-alerts.conf
