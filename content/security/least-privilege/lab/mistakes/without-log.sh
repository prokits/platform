# fails at: Amara can read the log of the collector
# amara can restart the collector, and sees nothing of why it hung.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(root) NOPASSWD: /usr/bin/systemctl restart station-collect.service
RULES
chmod 440 /etc/sudoers.d/amara
