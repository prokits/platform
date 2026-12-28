# fails at: gull: only your account is allowed to log in
# No passwords, no root. Whoever gets a key into amara's or tomas's home directory is in.
printf 'PasswordAuthentication no\nPermitRootLogin no\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat
