# fails at: Only pat and the two named users have access
setfacl -R -m u:tomas:rwX,u:amara:rwX /var/log/station
