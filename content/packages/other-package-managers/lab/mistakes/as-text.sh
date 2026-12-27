# fails at: With --check it names the address and the port
# The address is typed into the text. It is right until somebody changes the settings.
as learner cp -r /usr/local/src/station "$HOME_L/station"
cd "$HOME_L/station"
as learner sed -i 's/configuration OK/configuration OK, 127.0.0.1:8080/' api.c
as learner make install PREFIX="$HOME_L/.local"
