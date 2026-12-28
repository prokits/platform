# fails at: gull: with your settings `sshd` asks nobody for a password
# A block for pat stands above the rest. Everything below a Match belongs to it, up to the end of the file.
groupadd ssh-users && usermod -aG ssh-users learner
rm /etc/ssh/sshd_config.d/10-image.conf
printf 'Match User pat\n    X11Forwarding no\n\nPasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat
