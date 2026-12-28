# fails at: amara can restart the collector, and needs no password
# Right in every word, and sudo never reads it: a name with a dot is passed over without a message.
cat > /etc/sudoers.d/amara.conf <<'RULES'
amara ALL=(root) NOPASSWD: /usr/bin/systemctl restart station-collect.service
amara ALL=(root) NOPASSWD: /usr/bin/journalctl -u station-collect.service --no-pager
RULES
chmod 440 /etc/sudoers.d/amara.conf
