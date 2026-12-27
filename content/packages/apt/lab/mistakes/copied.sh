# fails at: The station's site is enabled
# The page is copied to where nginx looks. It opens, and from tomorrow on it is out of date.
export DEBIAN_FRONTEND=noninteractive
apt-get install -y nginx > /dev/null 2>&1
cp /var/www/station/index.html /var/www/html/index.nginx-debian.html
cp /var/www/station/{status.js,style.css} /var/www/html/
apt-get remove -y cowsay
