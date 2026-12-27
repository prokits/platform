# fails at: The same job from another directory
as learner chmod u+x dispatch/post
as learner sed -i '2i PATH=/usr/local/bin:$PATH
s|$HOME/dispatch|dispatch|' dispatch/post
chown learner dispatch/out
