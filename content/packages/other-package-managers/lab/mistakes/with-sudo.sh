# fails at: Your own program is installed in ~/.local/bin
# The right place, and root as the owner.
as learner cp -r /usr/local/src/station "$HOME_L/station"
cd "$HOME_L/station"
as learner sed -i '/configuration OK/s/OK\\n"/OK, %s:%d\\n", conf.api_address, conf.api_port/' api.c
make install PREFIX="$HOME_L/.local"
