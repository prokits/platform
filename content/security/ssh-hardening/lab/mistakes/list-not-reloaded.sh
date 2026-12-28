# fails at: gull: the `sshd` that runs has read these settings
# Passwords were turned off and loaded. The list came afterwards, and nobody has told sshd.
printf 'PasswordAuthentication no\nPermitRootLogin no\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
groupadd ssh-users && usermod -aG ssh-users learner
echo 'AllowGroups ssh-users' >> /etc/ssh/sshd_config.d/00-station.conf
chage -E 0 pat
