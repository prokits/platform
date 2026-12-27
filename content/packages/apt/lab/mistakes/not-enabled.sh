# fails at: The station's site is enabled
# The site is written and nothing leads to it.
export DEBIAN_FRONTEND=noninteractive
apt-get install -y nginx > /dev/null 2>&1
cp /usr/local/share/station/nginx-site.conf /etc/nginx/sites-available/station
rm /etc/nginx/sites-enabled/default
systemctl restart nginx
apt-get remove -y cowsay
