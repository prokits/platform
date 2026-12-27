# Run as administrator: the logs belong to pat.
d=/var/log/station
setfacl -m u:tomas:rx,u:amara:rwx "$d"
# Spell out the file rights: an inherited x may only be masked.
setfacl -m u:tomas:r,u:amara:rw "$d/old.log"
if [[ -f $d/new && ! -L $d/new ]]; then
  setfacl -m u:tomas:r,u:amara:rw "$d/new"
fi
# Give pat's next log the same readers and writers.
setfacl -d -m u:tomas:rx,u:amara:rwx "$d"
