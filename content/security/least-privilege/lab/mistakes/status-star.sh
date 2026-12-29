# fails at: Amara cannot do anything else as root
# The restart is right. The star after `status` lets in every unit, with the end of its log.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(root) NOPASSWD: /usr/bin/systemctl restart station-collect.service
amara ALL=(root) NOPASSWD: /usr/bin/systemctl status*
amara ALL=(root) NOPASSWD: /usr/bin/journalctl -u station-collect.service --no-pager
RULES
chmod 440 /etc/sudoers.d/amara
