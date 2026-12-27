# fails at: A scheduled run without sudo
as learner chmod u+x dispatch/post
as learner sed -i 's/station-label/sudo station-label/' dispatch/post
chown learner dispatch/out
