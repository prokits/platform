# fails at: The accounts and their groups are right
# A shell for `station`, to look around as that account. Nobody took it away again.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(root) NOPASSWD: /usr/bin/systemctl restart station-collect.service
amara ALL=(root) NOPASSWD: /usr/bin/journalctl -u station-collect.service --no-pager
RULES
chmod 440 /etc/sudoers.d/amara
usermod -s /bin/bash station
