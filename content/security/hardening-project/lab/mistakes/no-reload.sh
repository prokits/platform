# check: logins
# fails at: The running SSH server uses the current settings
# Everything is right in the files. The sshd that runs has not read them.
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\nAllowUsers learner\n' > /etc/ssh/sshd_config.d/00-station.conf
rm /root/.ssh/authorized_keys /home/pat/.ssh/authorized_keys
usermod -L pat && chage -E 0 pat
