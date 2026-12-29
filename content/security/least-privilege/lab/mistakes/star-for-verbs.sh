# fails at: Amara cannot do anything else as root
# Everything about this one unit. `edit` is part of everything.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(root) NOPASSWD: /usr/bin/systemctl * station-collect.service
amara ALL=(root) NOPASSWD: /usr/bin/journalctl -u station-collect.service --no-pager
RULES
chmod 440 /etc/sudoers.d/amara
