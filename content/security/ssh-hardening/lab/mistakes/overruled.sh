# fails at: gull: with your settings `sshd` asks nobody for a password
# The file is read after 10-image.conf, and the first value counts.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/station.conf
systemctl reload ssh
chage -E 0 pat
