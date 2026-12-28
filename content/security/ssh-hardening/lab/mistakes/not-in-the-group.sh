# fails at: gull: with your settings only you may log in
# The group is there, and nobody has put learner into it. Only gull's own terminal still lets learner in.
groupadd ssh-users
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat
