# fails at: With --check it names the address and the port
# %s twice. The compiler warns that the port is a number, builds it all the same, and the program crashes.
as learner cp -r /usr/local/src/station "$HOME_L/station"
cd "$HOME_L/station"
as learner sed -i '/configuration OK/s/OK\\n"/OK, %s:%s\\n", conf.api_address, conf.api_port/' api.c
as learner make install PREFIX="$HOME_L/.local"
