# gull is asked first: does nginx answer at port 443, what does its certificate say, and who can read its key? Then desk asks
# as a visitor does, and at last the private keys of both computers are compared.
#
# What counts is what gull shows at its port, and not what lies in a file. nginx may not have read the file yet.

# Private keys in the files that are named or in these directories: "SUM PATH", one to a line, where SUM is that of the public
# half. If a key has a passphrase, nobody here can ask it for its public half, and SUM is that of the file. OpenSSH's own format
# is for ssh. Homes of other people are left alone.
private_keys() {
  find "$@" -maxdepth 3 -type f -size -20k -exec grep -lsE -e '-----BEGIN ([A-Z]+ )?PRIVATE KEY-----' {} + 2> /dev/null | sort -u | head -n 20 |
    while read -r path; do
      half=$(openssl pkey -in "$path" -passin pass: -pubout 2> /dev/null) || half=$(cat "$path")
      echo "$(sha256sum <<< "$half" | cut -c 1-64) $path"
    done
}
half_of() { openssl x509 -noout -pubkey 2> /dev/null | sha256sum | cut -c 1-64; }

check_https() {
  local config fault state said leaf text names name key='' unread='' late='' value file who
  local port='(^|[^0-9])443([^0-9]|$)'

  stage "gull: nginx is running, and its settings are correct"
  config=$(nginx -T 2> /run/check-nginx | sed 's/#.*//')
  fault=$(sed -nE 's/^.*\[emerg\] ([0-9]+#[0-9]+: )?//p' /run/check-nginx | head -n 1)
  rm -f /run/check-nginx
  state=$(systemctl is-active nginx)
  if [[ $fault == *"key values mismatch"* ]]; then
    fail "The certificate on gull does not belong to the private key \`$(sed -nE 's/.*PrivateKey\("([^"]*)"\).*/\1/p' <<< "$fault")\`. It was created for another private key, for example for an older one. Create a new request with the key that gull has now, and sign it on desk."
  elif [[ -n $fault ]]; then
    fault=$(sed -E 's/ \(SSL: error:[0-9A-F]*:/ (/; s/(system library|BIO routines)::?//' <<< "$fault" | cut -c 1-200)
    [[ $state == active ]] || fail "nginx is not running on gull, so nobody can open the page. It cannot start, because there is a mistake in its settings. \`sudo nginx -t\` says: \`$fault\`"
    fail "nginx is still running on gull, but only with its old settings. There is a mistake in the new ones, so it could not start again. \`sudo nginx -t\` says: \`$fault\`"
  fi
  [[ $state == active ]] || fail "nginx is not running on gull, so nobody can open the page. Its settings are correct, so you can start it with \`sudo systemctl start nginx\`."

  # Has a file changed since nginx last read them? That is only told if something is missing.
  value=$(($(date +%s) - $(ps -C nginx -o etimes=,args= | awk '/worker process$/ { print $1 }' | sort -n | head -n 1)))
  for file in /etc/nginx/nginx.conf /etc/nginx/conf.d/*.conf /etc/nginx/sites-enabled/*; do
    [[ -e $file ]] && (($(stat -Lc %Z "$file") > value)) && unread=$file
  done

  stage "gull: port 443 shows a certificate"
  if ! ss -Htln 'sport = 443' | awk '{ print $4 }' | grep -qE '^(0\.0\.0\.0|\*|10\.20\.0\.2)(%[^:]*)?:443$'; then
    value=$(ss -Htln 'sport = 443' | awk '{ print $4 }' | head -n 1)
    [[ -z $value ]] || fail "nginx only listens on \`$value\`, and desk cannot reach this address. In the line with \`listen\`, write only the port: \`listen 443 ssl;\`"
    if grep -E '\blisten\b' <<< "$config" | grep -qE "$port"; then
      fail "The settings on gull contain a line with \`listen\` for port 443, but nginx does not listen on this port yet.${unread:+ You have changed the file \`${unread##*/}\`, but nginx has not read it again since then.} Run \`sudo systemctl reload nginx\`."
    fi
    [[ -z $(find "$HOME_L" -maxdepth 2 \( -name '*.csr' -o -name '*.crt' \) -print -quit) || -n $(private_keys /etc/nginx) ]] ||
      fail "No program on gull listens on port 443, and gull has no private key. There is still a request or a certificate in your home directory. So you have probably reloaded the page, and this has removed all your files outside the home directories. Go back to the step in which you create a key and a request."
    fail "No program on gull listens on port 443. The settings of nginx do not contain a line with \`listen 443 ssl;\` yet."
  fi
  said=$(timeout 8 openssl s_client -connect 10.20.0.2:443 -servername gull.station.internal -showcerts < /dev/null 2>&1)
  leaf=$(openssl x509 <<< "$said" 2> /dev/null)
  if [[ -z $leaf ]]; then
    [[ $(curl -q -s -m 5 -o /dev/null -w '%{http_code}' http://10.20.0.2:443/) != [1-5]* || $said == *"alert"* ]] ||
      fail "A program on gull listens on port 443, but it uses HTTP without TLS. In the settings of nginx, the word \`ssl\` is probably missing in the line \`listen 443 ssl;\`."
    fail "gull does not send a certificate on port 443. \`openssl s_client\` says: \`$(grep -m 1 error <<< "$said" | sed -E 's/^[0-9A-F]+:error:[0-9A-F]+://' | cut -c 1-120)\`"
  fi
  tell UNREAD "${unread:+ You have changed the file \`${unread##*/}\`, but nginx has not read it again since then. Run \`sudo systemctl reload nginx\`.}"
  # The files that nginx should show. If none of them has this certificate, nginx has not read them since.
  while read -r file; do
    [[ $file == /* ]] || file=/etc/nginx/$file
    [[ -f $file ]] || continue
    if [[ $(openssl x509 -in "$file" 2> /dev/null) == "$leaf" ]]; then late=''; break; fi
    late=" The file \`$file\` already contains another certificate, but nginx has not read it yet. Run \`sudo systemctl reload nginx\`."
  done < <(sed -nE 's/^[[:space:]]*ssl_certificate[[:space:]]+"?([^";]+)"?;.*/\1/p' <<< "$config" | sort -u)

  stage "gull: the certificate is signed by an authority, valid today, and has both names"
  text=$(openssl x509 -noout -subject -issuer -ext subjectAltName,basicConstraints -nameopt sep_comma_plus_space,utf8 <<< "$leaf" 2> /dev/null)
  names=$(sed -nE 's/^ +(DNS|IP Address):/\1:/p' <<< "$text" | sed -E 's/(DNS|IP Address)://g')
  value=$(sed -n 's/^subject=//p' <<< "$text")
  [[ $value != "$(sed -n 's/^issuer=//p' <<< "$text")" ]] ||
    fail "gull has signed its certificate itself, because \`$value\` is both the owner and the authority. The certificate has to be signed with the key of your authority on desk.$late"
  [[ $text != *CA:TRUE* ]] || fail "The certificate of gull contains \`CA:TRUE\`. This makes gull an authority, so its key could sign certificates for other names. Create a new request without this line, and sign it again.$late"
  [[ -n $names ]] ||
    fail "The certificate does not contain a list of names (\`subjectAltName\`). It only contains \`$value\`. Sign the request again with the option \`-copy_extensions copy\`, and copy the new certificate to gull.$late"
  for name in gull.station.internal gull; do
    openssl x509 -noout -checkhost $name <<< "$leaf" | grep -q 'does match' || fail "The certificate is valid for \`${names//, /\` and \`}\`, but not for \`$name\`. Create a new request with both names, and sign it.$late"
  done
  value=$(date -d "$(openssl x509 -noout -startdate <<< "$leaf" | cut -d = -f 2)" +%s)
  ((value <= $(date +%s))) || fail "The certificate is only valid from $(date -d "@$value" '+%-d %B, %H:%M'), so it is not valid yet.$late"
  value=$(date -d "$(openssl x509 -noout -enddate <<< "$leaf" | cut -d = -f 2)" +%s)
  ((value > $(date +%s))) || fail "The certificate expired on $(date -d "@$value" '+%-d %B %Y at %H:%M').$late"
  tell UNTIL "$(date -d "@$value" '+%-d %B %Y')"

  stage "gull: only root can read the private key"
  while read -r file; do
    [[ $file == /* ]] || file=/etc/nginx/$file
    [[ -f $file ]] || continue
    [[ -z $key || $(openssl pkey -in "$file" -passin pass: -pubout 2> /dev/null | sha256sum | cut -c 1-64) == "$(half_of <<< "$leaf")" ]] && key=$file
  done < <(sed -nE 's/^[[:space:]]*ssl_certificate_key[[:space:]]+"?([^";]+)"?;.*/\1/p' <<< "$config" | sort -u)
  readable() { for who in www-data "$L" amara station nobody; do ! as $who test -r "$1" 2> /dev/null || return 0; done; return 1; }
  [[ -z $key ]] || ! readable "$key" || fail "The user \`$who\` can read the private key of gull, \`$key\`. The file belongs to \`$(owner "$key")\` and has the mode $(mode "$key"). It should belong to root and have the mode 600. nginx can still read it, because its master runs as root."
  value=$(private_keys /etc/nginx /etc/ssl /root /tmp /var/www /usr/local/share "$HOME_L")
  while read -r _ file; do
    [[ $file != "$key" ]] && readable "$file" && fail "The file \`$file\` is a second copy of gull's private key, and the user \`$who\` can read it. Delete this copy."
  done < <(grep "^$(half_of <<< "$leaf") " <<< "$value")

  tell LEAF "$leaf"
  tell ALL "$(sed -n '/-BEGIN CERT/,/-END CERT/p' <<< "$said")"
  tell VERSION "$(sed -nE 's/^New, (TLSv[0-9.]+), .*/\1/p' <<< "$said" | head -n 1)"
  tell PRIVATE "$value"
  # desk looks for private keys in the same way.
  tell FUNCTIONS "$(declare -f private_keys half_of)"
}

# on: desk

# As learner, with their own settings. The answers of several addresses come in one go, each after its CODE|WHERE.
visit() {
  local url all=()
  for url in "$@"; do all+=(-o - "$url"); done
  as "$L" curl -sS -m 12 -w $'\n\036%{http_code}|%{redirect_url}\n' "${all[@]}" 2> /run/check-curl
}
# The answer with this number: BODY, CODE and WHERE.
answer() {
  BODY=$(awk -v n="$1" 'BEGIN { i = 1 } /^\036/ { i++; next } i == n' <<< "$got")
  IFS='|' read -r CODE WHERE <<< "$(grep -a $'^\036' <<< "$got" | sed -n "$1p" | tr -d '\036')"
}
short() { { sed -nE 's|.*<title>(.*)</title>.*|\1|p' <<< "$BODY"; grep . <<< "$BODY"; } | head -n 1 | cut -c 1-80; }

check_https() {
  local got code said issuer signer='' file value name list=/etc/ssl/certs own=/usr/local/share/ca-certificates url
  local BODY CODE WHERE
  eval "$FUNCTIONS"
  issuer=$(openssl x509 -noout -issuer -nameopt sep_comma_plus_space,utf8 <<< "$LEAF" | sed 's/^issuer=//; s/^CN=//')
  # Does the key in this certificate belong to the signature on gull's?
  signs() { openssl verify -partial_chain -no-CApath -no-CAstore -CAfile "$1" <(echo "$LEAF") > /dev/null 2>&1; }
  certificates() { find "$@" -maxdepth 3 -type f -size -20k -exec grep -ls -e '-----BEGIN CERTIFICATE-----' {} + 2> /dev/null | head -n 20; }

  stage "desk: \`curl\` checks the certificate"
  if as "$L" curl -s -m 8 -o /dev/null --resolve nobody.example:443:10.20.0.2 https://nobody.example/; then
    value=$(grep -lsE '^[[:space:]]*-?-?(insecure|k)([[:space:]]|$)' "$HOME_L/.curlrc" "$HOME_L/.config/curlrc" | head -n 1)
    fail "\`curl\` on desk does not check certificates any more. The check has used the name \`nobody.example\`, which is not in gull's certificate, and \`curl\` has accepted it.${value:+ A line in the file \`${value/#$HOME_L/\~}\` switches the check of certificates off. Delete this line.}"
  fi

  stage "desk: it trusts your authority"
  as "$L" curl -sS -m 8 -o /dev/null https://gull.station.internal/ 2> /run/check-curl
  code=$?
  said=$(sed 's/^curl: ([0-9]*) //; 1q' /run/check-curl)
  if ((code == 60)); then
    name=$(openssl x509 -noout -issuer_hash <<< "$LEAF") value=
    for file in $list/"$name".*; do
      [[ -e $file ]] || continue
      signs "$file" || value=$file
    done
    [[ -z $value ]] || fail "desk trusts an authority with the name \`$issuer\`, but gull's certificate was signed by another one with the same name. You have probably created the authority twice. Copy the current \`ca.crt\` to \`$own\` again and run \`sudo update-ca-certificates --fresh\`. If this does not help, sign the request again."
    for file in $own/*; do
      [[ -f $file ]] && signs "$file" && [[ $(openssl x509 -in "$file") != "$LEAF" ]] || continue
      [[ $file == *.crt ]] || fail "The certificate of your authority is in the file \`$file\`. But in this directory, the name of a file has to end with \`.crt\`. Rename the file, and run \`sudo update-ca-certificates\` again."
      fail "The certificate of your authority is in the right directory, \`$own\`. But the programs on desk use the list in \`$list\`, and it has not been updated yet. Run \`sudo update-ca-certificates\`."
    done
    [[ $said != *"local issuer"* && $said != *"self-signed"* ]] || fail "desk does not know the authority \`$issuer\` yet. \`curl\` says: \`$said\` Copy \`ca.crt\` to \`$own/station-ca.crt\`, and run \`sudo update-ca-certificates\`."
    fail "desk does not accept the certificate of gull. \`curl\` says: \`$said\`"
  fi
  ((code == 0)) || fail "desk cannot open \`https://gull.station.internal/\`. \`curl\` says: \`$said\`"
  # curl is content with gull's own certificate on the list. That is no authority.
  if ! openssl verify -untrusted <(echo "$ALL") <(echo "$LEAF") > /dev/null 2>&1; then
    value=$(openssl x509 -noout -subject_hash <<< "$LEAF")
    for file in $list/"$value".*; do
      [[ -e $file && $(openssl x509 -in "$file") == "$LEAF" ]] || continue
      fail "You have added the certificate of gull to desk's list, \`$(readlink -f "$file")\`, and not the certificate of the authority \`$issuer\`. So desk will not trust the next certificate of gull. Delete this file, copy \`ca.crt\` to \`$own/station-ca.crt\`, and run \`sudo update-ca-certificates --fresh\`."
    done
    note "Only your own \`curl\` on desk trusts your authority, because of one of your settings. Other programs do not trust it yet, for example the browser in the last step. For all programs, copy \`ca.crt\` to \`$own/station-ca.crt\`, and run \`sudo update-ca-certificates\`."
  fi

  stage "desk: \`https://gull.station.internal/\` opens the page, and the API works"
  got=$(visit https://gull.station.internal/{,status.js,api/latest,api/nothing})
  answer 1
  if [[ $CODE == 30? ]]; then
    fail "On port 443, gull does not send the page either. It redirects visitors to \`$WHERE\`.$([[ $WHERE != https://gull.station.internal/ ]] || echo " This is the address that they have just used, so they never reach the page.") The line with \`return\` should only be in the \`server\` block for port 80.$UNREAD"
  fi
  [[ $CODE == 200 && $BODY == *'Weather station'* ]] || fail "\`https://gull.station.internal/\` does not open the page of the station. The status is $CODE, and the answer is: \`$(short)\`$UNREAD"
  answer 2
  [[ $CODE == 200 ]] || fail "The page opens, but its program \`/status.js\` does not. The status is $CODE.$UNREAD"
  answer 3
  if [[ $BODY != *'"wind'* ]]; then
    [[ $CODE != 404 || $BODY != *'<html>'* ]] ||
      fail "The page opens, but \`https://gull.station.internal/api/latest\` returns the status 404, because nginx looks for a file. In the \`server\` block for port 443, the block \`location /api/\` is missing.$UNREAD"
    [[ $CODE != 5* ]] || fail "\`https://gull.station.internal/api/latest\` returns the status $CODE, so nginx does not get an answer from the API. Check it on gull with \`systemctl status station-api\`."
    fail "\`https://gull.station.internal/api/latest\` does not return a reading. The status is $CODE, and the answer is: \`$(short)\`$UNREAD"
  fi
  answer 4
  [[ $CODE == 404 && $BODY == 'not found'* ]] || fail "\`https://gull.station.internal/api/latest\` works, but other paths below \`/api/\` do not go to the API. For \`/api/nothing\`, the status is $CODE, and the answer is: \`$(short)\`"
  [[ $VERSION == TLSv1.3 ]] || fail "gull only uses \`$VERSION\`. TLS 1.3 is switched off in the settings of nginx. Look for a line with \`ssl_protocols\`."
  got=$(visit https://gull/api/latest)
  answer 1
  [[ $BODY == *'"wind'* ]] || fail "The long name works, but the short name does not. For \`https://gull/api/latest\`, the answer is: \`$({ sed 's/^curl: ([0-9]*) //; 1q' /run/check-curl; short; } | grep -m 1 .)\`"

  stage "desk: \`http://\` leads to the same address with \`https://\`"
  got=$(visit http://gull/api/latest 'http://gull.station.internal/status.js?from=desk' http://gull/nowhere)
  value=0
  for url in gull/api/latest 'gull.station.internal/status.js?from=desk' gull/nowhere; do
    value=$((value + 1))
    answer $value
    [[ $CODE != 000 && -n $CODE ]] || fail "gull does not answer \`http://$url\` any more, so visitors with an old link do not reach the page. Add a second \`server\` block with \`listen 80;\` that redirects them.$UNREAD"
    [[ $CODE != [245]* ]] || fail "\`http://$url\` does not redirect visitors to HTTPS. The status is $CODE, and the answer is not encrypted.$UNREAD"
    [[ $CODE == 301 || $CODE == 308 ]] || fail "\`http://$url\` redirects visitors with the status $CODE. This only counts for one request, so the browser uses \`http://\` again next time. Use the status 301, which is permanent."
    [[ $WHERE == https://* ]] || fail "\`http://$url\` leads to \`$WHERE\`, but this address does not begin with \`https://\`."
    name=${WHERE#https://}
    [[ ${name%%/*} == gull || ${name%%/*} == gull.station.internal || ${name%%/*} == *gull*:443 ]] || fail "\`http://$url\` leads to \`$WHERE\`. But gull's certificate is not valid for the name \`${name%%/*}\`. Use \`\$host\` in the line with \`return\`, because it contains the name that the visitor has used."
    [[ /${name#*/} == "/${url#*/}" ]] || fail "\`http://$url\` leads to \`$WHERE\`, so the path has changed. Use \`\$request_uri\` after the name, because it contains the path that the visitor has asked for."
  done

  stage "Both private keys are in the right place"
  # The authority's certificate, wherever desk has it. Its key fits what one of these files says.
  for file in $list/"$(openssl x509 -noout -issuer_hash <<< "$LEAF")".* $own/*.crt $(certificates "$HOME_L"); do
    if [[ -f $file ]] && signs "$file" && [[ $(openssl x509 -in "$file") != "$LEAF" ]]; then signer=$file; break; fi
  done
  value=$(private_keys "$HOME_L" /tmp)
  # One with a passphrase shows no public half. Then the same file on both computers says it.
  file=$({ [[ -z $signer ]] || grep "^$(half_of < "$signer") " <<< "$PRIVATE"; grep -F "$(cut -d ' ' -f 1 <<< "${value:-none}")" <<< "$PRIVATE" | grep -v "^$(half_of <<< "$LEAF") "; } | head -n 1 | cut -d ' ' -f 2-)
  [[ -z $file ]] ||
    fail "The private key of your authority is on gull, in the file \`$file\`. If somebody breaks into gull, they can create certificates for any name with it, and desk trusts them. Create the authority on desk, and delete this file."
  file=$(grep "^$(half_of <<< "$LEAF") " <<< "$value" | head -n 1 | cut -d ' ' -f 2-)
  [[ -z $file ]] ||
    fail "There is a copy of gull's private key on desk, in the file \`${file/#$HOME_L/\~}\`. A private key should never leave its own computer. Create a new key and a new request on gull, sign the request on desk, and delete this file."
  rm -f /run/check-curl
  note "The certificate is valid until $UNTIL. If nobody renews it before then, desk will not open the page any more."
}
