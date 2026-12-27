# fails at: tomas can read the old log and amara can edit it
d=/var/log/station
setfacl -R -m u:tomas:rX,u:amara:rwX "$d"
chmod 600 "$d/old.log"
