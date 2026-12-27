# fails at: cowsay is gone
# The file is deleted and dpkg knows nothing of it.
export DEBIAN_FRONTEND=noninteractive
apt-get install -y nginx > /dev/null 2>&1
cp /usr/local/share/station/nginx-site.conf /etc/nginx/sites-available/station
ln -s ../sites-available/station /etc/nginx/sites-enabled/
rm /etc/nginx/sites-enabled/default
systemctl restart nginx
rm /usr/games/cowsay
