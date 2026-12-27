# fails at: The journal takes 64 MB at most
rm /var/tmp/disktest
mkdir -p /etc/systemd/journald.conf.d
echo SystemMaxUse=64M > /etc/systemd/journald.conf.d/size.conf
systemctl restart systemd-journald
