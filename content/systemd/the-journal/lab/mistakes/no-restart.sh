# fails at: journald knows about it
rm /var/tmp/disktest
mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=64M\n' > /etc/systemd/journald.conf.d/size.conf
