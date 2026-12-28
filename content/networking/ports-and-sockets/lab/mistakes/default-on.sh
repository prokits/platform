# fails at: gull: nginx offers the page of the station on this port
# The site that came with nginx listens on every address. Now desk gets a page, and not the station's.
ln -s ../sites-available/default /etc/nginx/sites-enabled/default
systemctl restart nginx
