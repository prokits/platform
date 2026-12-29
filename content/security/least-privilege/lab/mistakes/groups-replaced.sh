# fails at: The accounts and their groups are right
# The group for the log, with -G and without -a: it takes the place of all the others.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(root) NOPASSWD: /usr/bin/systemctl restart station-collect.service
RULES
chmod 440 /etc/sudoers.d/amara
usermod -G systemd-journal amara
