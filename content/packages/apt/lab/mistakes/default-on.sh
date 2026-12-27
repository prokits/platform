# fails at: No other site is enabled
# At 127.0.0.1 the station answers, everywhere else nginx's own page does.
export DEBIAN_FRONTEND=noninteractive
apt-get install -y nginx > /dev/null 2>&1
cp /usr/local/share/station/nginx-site.conf /etc/nginx/sites-available/station
ln -s ../sites-available/station /etc/nginx/sites-enabled/
systemctl restart nginx
apt-get remove -y cowsay
