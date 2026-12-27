# Look first: what would come, and would anything go?
apt-get install -s nginx | grep -E '^(Inst|Remv)'

# In a script it is apt-get, and nobody is there to answer questions.
export DEBIAN_FRONTEND=noninteractive
apt-get install -y nginx

# A site is a file in sites-available, and a link to it in sites-enabled switches it on.
cp /usr/local/share/station/nginx-site.conf /etc/nginx/sites-available/station
ln -sf ../sites-available/station /etc/nginx/sites-enabled/station
rm -f /etc/nginx/sites-enabled/default

# Test the files before the running server depends on them. Then start it anew, because it has read the old ones.
nginx -t && systemctl restart nginx

# cowsay has no settings of its own, so "remove" would do as well. Nothing else came with it.
apt-get purge -y cowsay
