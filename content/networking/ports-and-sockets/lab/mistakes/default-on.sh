# fails at: gull: nginx gives out the station's page there
# The site that came with nginx listens on every address. Now desk gets a page, and not the station's.
ln -s ../sites-available/default /etc/nginx/sites-enabled/default
systemctl restart nginx
