# fails at: Only pat, Amara and Tomas can use the directory
setfacl -R -m u:tomas:rwX,u:amara:rwX /var/log/station
