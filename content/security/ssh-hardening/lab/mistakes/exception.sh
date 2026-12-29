# fails at: gull: nobody can log in with a password
# An exception for a colleague without a key, meant for one afternoon.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\nMatch User tomas\n    PasswordAuthentication yes\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat
