# fails at: The journal has a limit of 64 MB or less
rm /var/tmp/disktest
mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nRuntimeMaxUse=64M\n' > /etc/systemd/journald.conf.d/size.conf
systemctl restart systemd-journald
