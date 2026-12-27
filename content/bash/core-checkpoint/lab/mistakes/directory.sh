# fails at: A writable output directory
as learner chmod u+x dispatch/post
as learner sed -i '2i PATH=/usr/local/bin:$PATH' dispatch/post
