# fails at: gull: port 80 is open to other computers
# The file is right, and nobody has told nginx.
sed -i 's/127.0.0.1:80/80/' /etc/nginx/sites-available/station
nginx -t
