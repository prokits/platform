# Run as root, because the log files belong to pat.
# First everything that exists already. The capital X gives an x only to directories.
setfacl -R -m u:tomas:rX,u:amara:rwX /var/log/station
# Then the default ACL, for the files that pat creates later.
setfacl -d -m u:tomas:rX,u:amara:rwX /var/log/station
