# fails at: Tomas has a temporary password
groupadd devs
useradd -m -s /bin/bash -G devs tomas
chage -d 0 tomas
echo 'tomas:start-gull-1' | chpasswd
