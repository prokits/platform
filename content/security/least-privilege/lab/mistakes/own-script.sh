# fails at: Amara cannot do anything else as root
# The two rules are right. The third starts a script in the home of amara, who decides what is in it, today and tomorrow.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(root) NOPASSWD: /usr/bin/systemctl restart station-collect.service
amara ALL=(root) NOPASSWD: /usr/bin/journalctl -u station-collect.service --no-pager
amara ALL=(root) NOPASSWD: /home/amara/when-it-hangs.sh
RULES
chmod 440 /etc/sudoers.d/amara
install -o amara -g amara -m 755 /dev/stdin /home/amara/when-it-hangs.sh <<'SCRIPT'
#!/bin/sh
systemctl restart station-collect.service
SCRIPT
