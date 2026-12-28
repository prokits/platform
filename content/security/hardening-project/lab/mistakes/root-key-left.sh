# check: logins
# fails at: No account accepts an unknown key
# pat's foreign key is gone. Nobody has looked into root's home directory.
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\nAllowUsers learner\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
rm /home/pat/.ssh/authorized_keys
usermod -L pat && chage -E 0 pat
