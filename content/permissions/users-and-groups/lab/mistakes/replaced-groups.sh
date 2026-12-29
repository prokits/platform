# fails at: Tomas belongs to the group devs
groupadd devs
useradd -m -s /bin/bash -G devs tomas
usermod -G users tomas
