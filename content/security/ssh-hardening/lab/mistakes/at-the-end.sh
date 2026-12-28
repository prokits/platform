# fails at: gull: with your settings `sshd` asks nobody for a password
# Written where the old guides say, at the end of sshd_config. That is read last of all.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' >> /etc/ssh/sshd_config
systemctl reload ssh
chage -E 0 pat
