# fails at: A new log created by pat gives the same access
setfacl -R -m u:tomas:rX,u:amara:rwX /var/log/station
