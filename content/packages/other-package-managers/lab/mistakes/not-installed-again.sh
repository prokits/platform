# fails at: With --check it names the address and the port
# Installed first, to see whether it works. Then changed and built, and not installed again.
as learner cp -r /usr/local/src/station "$HOME_L/station"
cd "$HOME_L/station"
as learner make install PREFIX="$HOME_L/.local"
as learner sed -i '/configuration OK/s/OK\\n"/OK, %s:%d\\n", conf.api_address, conf.api_port/' api.c
as learner make
