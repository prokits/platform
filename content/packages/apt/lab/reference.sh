# First see what would be installed, and whether anything would be removed.
apt-get install -s nginx | grep -E '^(Inst|Remv)'

# In a script, use apt-get. Nobody is there to answer questions.
export DEBIAN_FRONTEND=noninteractive
apt-get install -y nginx

# A site is a file in sites-available, and a link to it in sites-enabled switches it on.
cp /usr/local/share/station/nginx-site.conf /etc/nginx/sites-available/station
ln -sf ../sites-available/station /etc/nginx/sites-enabled/station
rm -f /etc/nginx/sites-enabled/default

# Check the files for mistakes, and then restart nginx, because it reads its files only when it starts.
nginx -t && systemctl restart nginx
