# fails at: The practice rules are removed
# amara's rule is right, and the practice rules still lie beside it.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(root) NOPASSWD: /usr/bin/systemctl restart station-collect.service
amara ALL=(root) NOPASSWD: /usr/bin/journalctl -u station-collect.service --no-pager
RULES
chmod 440 /etc/sudoers.d/amara
install -m 440 "$HOME_L/practice-rules" /etc/sudoers.d/practice
