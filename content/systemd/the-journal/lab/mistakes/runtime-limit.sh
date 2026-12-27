# fails at: The journal takes 64 MB at most
rm /var/tmp/disktest
mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nRuntimeMaxUse=64M\n' > /etc/systemd/journald.conf.d/size.conf
systemctl restart systemd-journald
