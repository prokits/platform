# fails at: Amara can change the old log file, and Tomas can read it
d=/var/log/station
setfacl -R -m u:tomas:rX,u:amara:rwX "$d"
chmod 600 "$d/old.log"
