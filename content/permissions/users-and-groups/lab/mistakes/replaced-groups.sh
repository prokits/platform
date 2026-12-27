# fails at: Both belong to devs
groupadd devs
useradd -m -s /bin/bash -G devs amara
useradd -m -s /bin/bash -G devs tomas
usermod -G users amara
