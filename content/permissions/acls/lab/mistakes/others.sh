# fails at: Only pat and the two named users have access
d=/var/log/station
setfacl -R -m u:tomas:rX,u:amara:rwX "$d"
chmod -R o+rX "$d"
