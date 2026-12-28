# This lesson has no task, only one question that desk answers.

# on: desk
# How many authorities desk trusts. Each has a link that ends in .pem, and a second one whose name openssl works out from
# the authority's. One file has them all once more. Whoever counts in one of these three places gets the same number.
answer_authorities() {
  cd /etc/ssl/certs || return
  {
    find . -name '*.pem' | wc -l
    find . -name '*.[0-9]' | wc -l
    grep -c 'BEGIN CERTIFICATE' ca-certificates.crt
  } | awk '!seen[$1]++ { print $1 }'
}
