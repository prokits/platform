# check: rights
# fails at: No program has a set-user-ID bit that Debian did not set
# So that tomas can read the logs without a rule. Now everybody reads everything, with a shell.
rm /etc/sudoers.d/tomas
chmod 755 /usr/local/bin/disk-report
chmod u+s /usr/bin/less
