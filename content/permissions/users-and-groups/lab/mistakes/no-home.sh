# fails at: Each has a home and bash
groupadd devs
useradd -s /bin/bash -G devs amara
useradd -m -s /bin/bash -G devs tomas
