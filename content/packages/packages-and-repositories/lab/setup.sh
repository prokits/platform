# after: systemd/writing-a-service systemd/the-journal
# Something to break: apt on a copy of the package source. gull's own source has to work for the lessons after this one.
give "$HOME_L/apt-copy" 755 <<'SCRIPT'
#!/bin/bash
# apt with a source, lists and downloads of its own in /tmp/copy.
# The first time, it copies the source. It needs no root, because
# nothing that belongs to gull changes.
#   ./apt-copy update
#   ./apt-copy download cowsay
c=/tmp/copy
mkdir -p $c/etc $c/lists/partial $c/cache/archives/partial
[ -d $c/mirror ] || cp -r /srv/mirror $c
sed "s|/srv/mirror|$c/mirror|" \
  /etc/apt/sources.list.d/course.sources > $c/etc/copy.sources
exec apt -o Dir::Etc::SourceList=/dev/null \
  -o Dir::Etc::SourceParts=$c/etc \
  -o Dir::State::Lists=$c/lists -o Dir::Cache=$c/cache "$@"
SCRIPT
