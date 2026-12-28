# fails at: gull: the page and what belongs to it still come from the files
# The script is told where the API is. In a browser on desk, nobody listens there.
sed -i 's|fetch("/api/latest")|fetch("http://gull:8080/latest")|' /var/www/station/status.js
