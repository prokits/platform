# check: web
# fails at: The website has a new key and a certificate for it
# The key comes from the backup, with the date that it had there. A stranger may have a copy of it.
# on: gull
mkdir -p /etc/nginx/tls
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out /etc/nginx/tls/gull.key 2> /dev/null
chmod 600 /etc/nginx/tls/gull.key
touch -d '2027-01-05 11:20' /etc/nginx/tls/gull.key
