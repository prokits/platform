# The scheduled shell has no /usr/local/bin on its search path.
as learner chmod u+x dispatch/post
as learner sed -i 's|$(station-label |$(/usr/local/bin/station-label |' \
  dispatch/post

# Once, as administrator, give the job's account its output directory.
chown learner dispatch/out
