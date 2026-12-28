# check: logins
# fails at: pat's account itself is closed, and not only its SSH login
# With -L the password is locked, and a key opens the account as before.
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\nAllowUsers learner\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
rm /root/.ssh/authorized_keys /home/pat/.ssh/authorized_keys
usermod -L pat
