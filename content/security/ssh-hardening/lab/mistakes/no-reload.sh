# fails at: gull: the `sshd` that runs has read these settings
# The files are right, and `sshd -T` agrees. The sshd that runs has never read them.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station.conf
chage -E 0 pat
