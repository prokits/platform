# fails at: The program is still in its place
cd "$HOME_L/programs" && mv wind wind.real
printf '#!/bin/bash\nLD_LIBRARY_PATH=~/programs/lib exec ~/programs/wind.real "$@"\n' > wind
chmod 755 wind; chown "$L:$L" wind
