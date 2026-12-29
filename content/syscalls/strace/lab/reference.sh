# Trace the program with the rights of the service, and find the file that it cannot read.
strace -f -u station -e trace=%file,write -o "$HOME_L/api-fail.trace" /usr/local/bin/station-api --check 2> /dev/null || true
chown "$L:$L" "$HOME_L/api-fail.trace"
# root stays the only one who can change the file. The group `station` contains only the account of the service, and it may read it.
chgrp station /etc/station/api.d/40-alerts.conf
chmod 640 /etc/station/api.d/40-alerts.conf
runuser -u station -- /usr/local/bin/station-api --check 2> /dev/null
systemctl reset-failed station-api
systemctl restart station-api
wait_for 10 curl -sf -m 2 -o /dev/null http://127.0.0.1:8080/latest
