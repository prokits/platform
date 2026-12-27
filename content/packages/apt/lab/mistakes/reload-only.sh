# fails at: The nginx that is running serves the station's page
# systemctl says nothing, and nginx goes on as before: the old address is in the way of the new one.
export DEBIAN_FRONTEND=noninteractive
apt-get install -y nginx > /dev/null 2>&1
cp /usr/local/share/station/nginx-site.conf /etc/nginx/sites-available/station
ln -s ../sites-available/station /etc/nginx/sites-enabled/
rm /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
sleep 1
apt-get remove -y cowsay
