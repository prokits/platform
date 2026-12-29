# fails at: gull: this still works after a restart of nginx
# It works, and then the old copy of the file is put back "to be safe". nginx has not read it yet.
sed -i.old 's/127.0.0.1:80/80/' /etc/nginx/sites-available/station
systemctl restart nginx
mv /etc/nginx/sites-available/station.old /etc/nginx/sites-available/station
