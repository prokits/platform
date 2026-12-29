# fails at: Erik's account is closed
groupadd devs
useradd -m -s /bin/bash -G devs tomas
echo 'tomas:start-gull-1' | chpasswd
chage -d 0 tomas
usermod -L erik
