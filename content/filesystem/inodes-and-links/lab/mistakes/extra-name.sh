# fails at: Exactly two hard links
as learner mkdir links/out
as learner ln links/gust links/peak
as learner ln links/gust links/kept
as learner ln -s ../gust links/out/live
