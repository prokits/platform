# fails at: The directory and old log still belong to pat:pat
chgrp -R devs /var/log/station
chmod -R g+rX /var/log/station
