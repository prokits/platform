# check: rights
# fails at: Service accounts cannot log in, and only root has the user number 0
# A shell for the account of a service, to try something, and forgotten.
rm /etc/sudoers.d/tomas
chmod 755 /usr/local/bin/disk-report
usermod -s /bin/bash station
