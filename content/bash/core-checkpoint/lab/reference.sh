as learner chmod u+x nightly/save-summary
# cron does not look into /usr/local/bin.
as learner sed -i 's|^day-summary |/usr/local/bin/day-summary |' nightly/save-summary
# Once, as root: the job runs as learner and has to write into this directory.
chown learner nightly/out
