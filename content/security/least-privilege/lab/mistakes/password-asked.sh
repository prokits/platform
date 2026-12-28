# fails at: amara can restart the collector, and needs no password
# The right commands, without NOPASSWD. sudo asks amara for a password that does not exist.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(root) /usr/bin/systemctl restart station-collect.service
amara ALL=(root) /usr/bin/journalctl -u station-collect.service --no-pager
RULES
chmod 440 /etc/sudoers.d/amara
