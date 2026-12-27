# fails at: No public write access
as learner chmod u+x dispatch/post
as learner sed -i '2i PATH=/usr/local/bin:$PATH' dispatch/post
chmod 777 dispatch/out
