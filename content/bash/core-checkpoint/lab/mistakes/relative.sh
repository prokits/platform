# fails at: It works in every directory
as learner chmod u+x nightly/save-summary
as learner sed -i "s|^day-summary |/usr/local/bin/day-summary |; s|~/nightly|nightly|" nightly/save-summary
chown learner nightly/out
