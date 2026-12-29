# fails at: Your own program is installed in ~/.local/bin
# Changed and built, and left where it was built.
as learner cp -r /usr/local/src/station "$HOME_L/station"
cd "$HOME_L/station"
as learner sed -i '/configuration OK/s/OK\\n"/OK, %s:%d\\n", conf.api_address, conf.api_port/' api.c
as learner make
