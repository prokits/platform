# Three lines at the end of the file, where they come after Debian's own settings and win.
as learner tee -a ~learner/.bashrc > /dev/null << 'SETTINGS'
HISTSIZE=50000
HISTFILESIZE=50000
HISTTIMEFORMAT='%F %T '
SETTINGS
