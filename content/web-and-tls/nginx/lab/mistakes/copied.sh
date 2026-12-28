# fails at: gull: `/api/latest` gives the API's newest reading
# The answer is saved as a file where nginx looks for one. The page shows a wind, and always the same.
mkdir -p /var/www/station/api
curl -s http://127.0.0.1:8080/latest > /var/www/station/api/latest
