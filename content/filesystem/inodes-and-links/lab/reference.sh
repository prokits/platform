# Drop the practice name only if it still names the same inode.
if [[ ! -L links/peak && links/peak -ef links/gust ]]; then
  as learner unlink links/peak
fi

# Replace earlier attempts at these two names, even if one is a dangling link.
as learner mkdir -p links/out
as learner ln --force --no-target-directory links/gust links/kept
as learner ln --symbolic --force --no-target-directory ../gust links/out/live
