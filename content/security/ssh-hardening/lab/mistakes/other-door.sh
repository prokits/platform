# fails at: gull: with your settings `sshd` asks nobody for a password
# From a recipe for one-time codes. PAM asks for the password there, because nothing else has been set up.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\nKbdInteractiveAuthentication yes\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat
