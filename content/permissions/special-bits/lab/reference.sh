# The program that belongs to no package. The installed programs stay as they are.
chmod u-s /usr/local/lib/catalogue

# A shared directory: 2 for setgid and 1 for the sticky bit.
mkdir -p /srv/charts
chgrp devs /srv/charts
chmod 3775 /srv/charts
