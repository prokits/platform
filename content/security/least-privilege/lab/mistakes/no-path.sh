# fails at: The rules for `sudo` have no mistakes
# Written with an editor and not with visudo. The command has no path.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(root) NOPASSWD: systemctl restart station-collect.service
amara ALL=(root) NOPASSWD: /usr/bin/journalctl -u station-collect.service --no-pager
RULES
chmod 440 /etc/sudoers.d/amara
