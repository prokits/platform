# fails at: out/live is a symbolic link to gust
as learner mkdir links/out
as learner ln links/gust links/kept
as learner ln -s gust links/out/live
