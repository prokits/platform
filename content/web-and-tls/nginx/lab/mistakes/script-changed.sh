# fails at: gull: the page and its files still open
# The script is told where the API is. In a browser on desk, nobody listens there.
sed -i 's|fetch("/api/latest")|fetch("http://gull:8080/latest")|' /var/www/station/status.js
