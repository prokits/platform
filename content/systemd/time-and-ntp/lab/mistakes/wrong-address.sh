# fails at: The program asks the server 10.20.0.1
mkdir -p /etc/systemd/timesyncd.conf.d
printf '[Time]\nNTP=10.20.0.11\n' > /etc/systemd/timesyncd.conf.d/station.conf
timedatectl set-ntp true
