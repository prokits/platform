# fails at: gull: with your settings only you may log in
# Debian's default for root, and root on the list. Without a password, but with a key.
printf 'PasswordAuthentication no\nPermitRootLogin prohibit-password\nAllowUsers learner root\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat
