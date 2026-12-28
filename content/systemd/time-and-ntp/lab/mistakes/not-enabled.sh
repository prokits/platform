# fails at: A program keeps the clock right, and it starts with the computer
mkdir -p /etc/systemd/timesyncd.conf.d
printf '[Time]\nNTP=ntp.station.internal\n' > /etc/systemd/timesyncd.conf.d/station.conf
systemctl start systemd-timesyncd
