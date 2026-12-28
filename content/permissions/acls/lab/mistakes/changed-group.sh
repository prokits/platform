# fails at: The log files still belong to pat
chgrp -R devs /var/log/station
chmod -R g+rX /var/log/station
