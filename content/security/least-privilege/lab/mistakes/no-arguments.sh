# fails at: Amara cannot do anything else as root
# systemctl, and not a word about what it may be used for. So it may be used for everything.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(root) NOPASSWD: /usr/bin/systemctl
amara ALL=(root) NOPASSWD: /usr/bin/journalctl -u station-collect.service --no-pager
RULES
chmod 440 /etc/sudoers.d/amara
