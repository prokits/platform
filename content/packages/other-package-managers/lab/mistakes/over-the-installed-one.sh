# fails at: The station runs its installed program, as before
# "sudo make install" without a PREFIX: the change is good, and it is now the station's.
as learner cp -r /usr/local/src/station "$HOME_L/station"
cd "$HOME_L/station"
as learner sed -i '/configuration OK/s/OK\\n"/OK, %s:%d\\n", conf.api_address, conf.api_port/' api.c
make install
