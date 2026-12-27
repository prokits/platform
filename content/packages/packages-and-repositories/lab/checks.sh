# One record for each package in the list that InRelease has the sum of.
answer_covered() {
  grep -c '^Package:' /srv/mirror/Packages
}
