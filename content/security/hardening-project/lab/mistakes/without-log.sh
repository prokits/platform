# check: station
# fails at: amara can restart the collector and read its log without a password
# Half of what amara needs.
echo 'amara ALL=(root) NOPASSWD: /usr/bin/systemctl restart station-collect.service' > /etc/sudoers.d/amara
chmod 440 /etc/sudoers.d/amara
