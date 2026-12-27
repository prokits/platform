# fails at: The nginx that is running serves the station's page
# The files are right, and nginx has not read them.
export DEBIAN_FRONTEND=noninteractive
apt-get install -y nginx > /dev/null 2>&1
cp /usr/local/share/station/nginx-site.conf /etc/nginx/sites-available/station
ln -s ../sites-available/station /etc/nginx/sites-enabled/
rm /etc/nginx/sites-enabled/default
nginx -t
apt-get remove -y cowsay
