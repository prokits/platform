sudo apt install nginx cron
cd /usr/local/src/station
make
sudo make install
sudo mkdir -p /var/lib/station/readings
sudo chown pat:pat /var/lib/station/readings
sudo usermod -aG dialout pat
crontab -e
sudo reboot
tail -f /var/lib/station/readings/2025-03-14.csv
sudo nano /etc/station/station.conf
curl -s localhost:8080/latest
sudo nano /usr/local/sbin/station-backup
sudo chmod +x /usr/local/sbin/station-backup
df -h
exit
