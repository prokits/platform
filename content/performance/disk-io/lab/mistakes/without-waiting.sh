# fails at: Each line is still written to the disk immediately
sed -i 's/ | os.O_DSYNC$//' /usr/local/bin/gauge-log
systemctl restart gauge-log
sleep 2
