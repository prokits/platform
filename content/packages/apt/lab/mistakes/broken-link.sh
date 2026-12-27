# fails at: The station's site is enabled
# The link is right as seen from /etc/nginx, and wrong as seen from where it lies.
export DEBIAN_FRONTEND=noninteractive
apt-get install -y nginx > /dev/null 2>&1
cp /usr/local/share/station/nginx-site.conf /etc/nginx/sites-available/station
cd /etc/nginx
ln -s sites-available/station sites-enabled/
rm sites-enabled/default
systemctl reload nginx
apt-get remove -y cowsay
