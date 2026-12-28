# fails at: Your own program is installed in ~/.local/bin
# A PREFIX that is not a path from /, so it is taken from the directory of the source.
as learner cp -r /usr/local/src/station "$HOME_L/station"
cd "$HOME_L/station"
as learner sed -i '/configuration OK/s/OK\\n"/OK, %s:%d\\n", conf.api_address, conf.api_port/' api.c
as learner make install PREFIX=.local
