# check: rights
# fails at: Nobody except you can become root with `sudo`
# cat has no shell. The star still takes `/var/log/../../etc/shadow`.
echo 'tomas ALL=(root) NOPASSWD: /usr/bin/cat /var/log/*' > /etc/sudoers.d/tomas
chmod 755 /usr/local/bin/disk-report
