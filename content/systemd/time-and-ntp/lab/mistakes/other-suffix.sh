# fails at: The program asks the server 10.20.0.1
# systemd reads only the names in this directory that end in .conf.
mkdir -p /etc/systemd/timesyncd.conf.d
printf '[Time]\nNTP=10.20.0.1\n' > /etc/systemd/timesyncd.conf.d/station
timedatectl set-ntp true
