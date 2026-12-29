# fails at: gull: only your account is allowed to log in
# The settings name a group that does not exist, by one letter. sshd -t has nothing against it.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-user\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat
