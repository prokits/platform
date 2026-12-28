# fails at: gull: with your settings `sshd` asks nobody for a password
# sshd_config includes *.conf. This file has another name, and nobody reads it.
groupadd ssh-users && usermod -aG ssh-users learner
rm /etc/ssh/sshd_config.d/10-image.conf
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station
systemctl reload ssh
chage -E 0 pat
