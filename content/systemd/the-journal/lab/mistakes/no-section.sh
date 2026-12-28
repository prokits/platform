# fails at: The journal has a limit of 64 MB or less
rm /var/tmp/disktest
mkdir -p /etc/systemd/journald.conf.d
echo SystemMaxUse=64M > /etc/systemd/journald.conf.d/size.conf
systemctl restart systemd-journald
