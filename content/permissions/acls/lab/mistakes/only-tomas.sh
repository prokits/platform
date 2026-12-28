# fails at: Only pat, Amara and Tomas can use the directory
# Only the access for Tomas, as the lesson sets it up.
setfacl -R -m u:tomas:rX /var/log/station
setfacl -d -m u:tomas:rX /var/log/station
