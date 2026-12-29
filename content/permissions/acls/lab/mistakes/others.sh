# fails at: Only pat, Amara and Tomas can use the directory
d=/var/log/station
setfacl -R -m u:tomas:rX,u:amara:rwX "$d"
chmod -R o+rX "$d"
