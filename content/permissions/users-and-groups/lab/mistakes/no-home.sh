# fails at: Tomas has a home directory and bash
groupadd devs
useradd -s /bin/bash -G devs tomas
