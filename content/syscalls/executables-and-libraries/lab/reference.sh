# The library goes where every program finds it, and ldconfig writes the list of the loader anew.
install -m 644 "$HOME_L/programs/lib/libunits.so" /usr/local/lib/
/sbin/ldconfig
