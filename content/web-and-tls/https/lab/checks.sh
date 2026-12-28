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

  stage "gull: nginx runs, and could start with its files as they are"
  config=$(nginx -T 2> /run/check-nginx | sed 's/#.*//')
  fault=$(sed -nE 's/^.*\[emerg\] ([0-9]+#[0-9]+: )?//p' /run/check-nginx | head -n 1)
  rm -f /run/check-nginx
  state=$(systemctl is-active nginx)
  if [[ $fault == *"key values mismatch"* ]]; then
    fail "The certificate that nginx is to show on gull does not belong to \`$(sed -nE 's/.*PrivateKey\("([^"]*)"\).*/\1/p' <<< "$fault")\`. It was signed for a request with another key: an older one, or one made on another computer."
  elif [[ -n $fault ]]; then
    fault=$(sed -E 's/ \(SSL: error:[0-9A-F]*:/ (/; s/(system library|BIO routines)::?//' <<< "$fault" | cut -c 1-200)
    [[ $state == active ]] || fail "\`nginx.service\` on gull is \`$state\`, and there is no page at all. It cannot start with its files: \`$fault\`"
    fail "nginx on gull goes on with settings that it read earlier. With its files as they are now it could not start: \`$fault\`"
  fi
  [[ $state == active ]] || fail "\`nginx.service\` on gull is \`$state\`, and there is no page at all. Its files are in order, but nobody has started it since."

  # Has a file changed since nginx last read them? That is only told if something is missing.
  value=$(($(date +%s) - $(ps -C nginx -o etimes=,args= | awk '/worker process$/ { print $1 }' | sort -n | head -n 1)))
  for file in /etc/nginx/nginx.conf /etc/nginx/conf.d/*.conf /etc/nginx/sites-enabled/*; do
    [[ -e $file ]] && (($(stat -Lc %Z "$file") > value)) && unread=$file
  done

  stage "gull: at port 443 it shows a certificate"
  if ! ss -Htln 'sport = 443' | awk '{ print $4 }' | grep -qE '^(0\.0\.0\.0|\*|10\.20\.0\.2)(%[^:]*)?:443$'; then
    value=$(ss -Htln 'sport = 443' | awk '{ print $4 }' | head -n 1)
    [[ -z $value ]] || fail "On gull, port 443 is open at \`$value\` and nowhere else. desk comes to 10.20.0.2."
    if grep -E '\blisten\b' <<< "$config" | grep -qE "$port"; then
      fail "nginx's files on gull have a \`listen\` for port 443, and nginx does not listen there.${unread:+ It has not read \`${unread##*/}\` since that was changed.}"
    fi
    [[ -z $(find "$HOME_L" -maxdepth 2 \( -name '*.csr' -o -name '*.crt' \) -print -quit) || -n $(private_keys /etc/nginx) ]] ||
      fail "Nobody on gull listens at port 443. A request or a certificate is still in your home directory, but no key belongs to it any more: a reload of the page has taken everything outside the home directories away."
    fail "Nobody on gull listens at port 443, and nginx's files do not mention it."
  fi
  said=$(timeout 8 openssl s_client -connect 10.20.0.2:443 -servername gull.station.internal -showcerts < /dev/null 2>&1)
  leaf=$(openssl x509 <<< "$said" 2> /dev/null)
  if [[ -z $leaf ]]; then
    [[ $(curl -q -s -m 5 -o /dev/null -w '%{http_code}' http://10.20.0.2:443/) != [1-5]* || $said == *"alert"* ]] ||
      fail "At port 443 gull speaks HTTP without TLS. Somebody listens there, but nobody has said that it is for TLS."
    fail "At port 443 gull shows no certificate. \`openssl s_client\` says: \`$(grep -m 1 error <<< "$said" | sed -E 's/^[0-9A-F]+:error:[0-9A-F]+://' | cut -c 1-120)\`"
  fi
  tell UNREAD "${unread:+ nginx has not read \`${unread##*/}\` since that was changed.}"
  # The files that nginx should show. If none of them has this certificate, nginx has not read them since.
  while read -r file; do
    [[ $file == /* ]] || file=/etc/nginx/$file
    [[ -f $file ]] || continue
    if [[ $(openssl x509 -in "$file" 2> /dev/null) == "$leaf" ]]; then late=''; break; fi
    late=" \`$file\` has another certificate by now, and nginx has not read it yet."
  done < <(sed -nE 's/^[[:space:]]*ssl_certificate[[:space:]]+"?([^";]+)"?;.*/\1/p' <<< "$config" | sort -u)

  stage "gull: the certificate is signed by an authority, for both names, and good today"
  text=$(openssl x509 -noout -subject -issuer -ext subjectAltName,basicConstraints -nameopt sep_comma_plus_space,utf8 <<< "$leaf" 2> /dev/null)
  names=$(sed -nE 's/^ +(DNS|IP Address):/\1:/p' <<< "$text" | sed -E 's/(DNS|IP Address)://g')
  value=$(sed -n 's/^subject=//p' <<< "$text")
  [[ $value != "$(sed -n 's/^issuer=//p' <<< "$text")" ]] ||
    fail "gull has signed its certificate itself: \`$value\` is the subject and the issuer. Nobody else vouches for it.$late"
  [[ $text != *CA:TRUE* ]] || fail "The certificate has \`CA:TRUE\`. With gull's key anybody could then sign certificates for other names, in your authority's name.$late"
  [[ -n $names ]] ||
    fail "The certificate has no list of names, no \`subjectAltName\`. \`$value\` is all it says. Some programs make do with that, for this one name, but the list is what counts, and \`gull\` is nowhere.$late"
  for name in gull.station.internal gull; do
    openssl x509 -noout -checkhost $name <<< "$leaf" | grep -q 'does match' || fail "The certificate is for \`${names//, /\` and \`}\`, and not for \`$name\`.$late"
  done
  value=$(date -d "$(openssl x509 -noout -startdate <<< "$leaf" | cut -d = -f 2)" +%s)
  ((value <= $(date +%s))) || fail "The certificate is not valid before $(date -d "@$value" '+%-d %B, %H:%M').$late"
  value=$(date -d "$(openssl x509 -noout -enddate <<< "$leaf" | cut -d = -f 2)" +%s)
  ((value > $(date +%s))) || fail "The certificate ran out on $(date -d "@$value" '+%-d %B %Y at %H:%M').$late"
  tell UNTIL "$(date -d "@$value" '+%-d %B %Y')"

  stage "gull: only root can read its private key"
  while read -r file; do
    [[ $file == /* ]] || file=/etc/nginx/$file
    [[ -f $file ]] || continue
    [[ -z $key || $(openssl pkey -in "$file" -passin pass: -pubout 2> /dev/null | sha256sum | cut -c 1-64) == "$(half_of <<< "$leaf")" ]] && key=$file
  done < <(sed -nE 's/^[[:space:]]*ssl_certificate_key[[:space:]]+"?([^";]+)"?;.*/\1/p' <<< "$config" | sort -u)
  readable() { for who in www-data "$L" amara station nobody; do ! as $who test -r "$1" 2> /dev/null || return 0; done; return 1; }
  [[ -z $key ]] || ! readable "$key" || fail "\`$who\` can read gull's private key \`$key\`. It belongs to \`$(owner "$key")\` and has the mode $(mode "$key")."
  value=$(private_keys /etc/nginx /etc/ssl /root /tmp /var/www /usr/local/share "$HOME_L")
  while read -r _ file; do
    [[ $file != "$key" ]] && readable "$file" && fail "There is a second copy of gull's private key, \`$file\`, and \`$who\` can read it."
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

  stage "desk: it asks whose certificate this is"
  if as "$L" curl -s -m 8 -o /dev/null --resolve nobody.example:443:10.20.0.2 https://nobody.example/; then
    value=$(grep -lsE '^[[:space:]]*-?-?(insecure|k)([[:space:]]|$)' "$HOME_L/.curlrc" "$HOME_L/.config/curlrc" | head -n 1)
    fail "\`curl\` on desk takes whatever comes: gull has got through as \`nobody.example\`, a name that is not in its certificate.${value:+ \`${value/#$HOME_L/\~}\` switches the checking off.}"
  fi

  stage "desk: it trusts the authority that has signed"
  as "$L" curl -sS -m 8 -o /dev/null https://gull.station.internal/ 2> /run/check-curl
  code=$?
  said=$(sed 's/^curl: ([0-9]*) //; 1q' /run/check-curl)
  if ((code == 60)); then
    name=$(openssl x509 -noout -issuer_hash <<< "$LEAF") value=
    for file in $list/"$name".*; do
      [[ -e $file ]] || continue
      signs "$file" || value=$file
    done
    [[ -z $value ]] || fail "desk trusts an authority called \`$issuer\`, but another one of that name has signed gull's certificate. The authority was made anew, and one of the two is still from before."
    for file in $own/*; do
      [[ -f $file ]] && signs "$file" && [[ $(openssl x509 -in "$file") != "$LEAF" ]] || continue
      [[ $file == *.crt ]] || fail "The authority lies in \`$file\`. In that directory only names that end in \`.crt\` count."
      fail "The authority lies in \`$file\`. But the list in \`$list\`, which programs read, has not been made anew since."
    done
    [[ $said != *"local issuer"* && $said != *"self-signed"* ]] || fail "desk knows no authority called \`$issuer\`: \`$said\`"
    fail "desk does not accept gull's certificate: \`$said\`"
  fi
  ((code == 0)) || fail "\`https://gull.station.internal/\` does not open on desk: \`$said\`"
  # curl is content with gull's own certificate on the list. That is no authority.
  if ! openssl verify -untrusted <(echo "$ALL") <(echo "$LEAF") > /dev/null 2>&1; then
    value=$(openssl x509 -noout -subject_hash <<< "$LEAF")
    for file in $list/"$value".*; do
      [[ -e $file && $(openssl x509 -in "$file") == "$LEAF" ]] || continue
      fail "desk's list has gull's own certificate, \`$(readlink -f "$file")\`, and not the authority \`$issuer\`. So desk trusts this one certificate, and the next one it will not know."
    done
    note "Only learner's \`curl\` on desk knows your authority, by a setting of its own. Other programs on desk do not, and the browser below is one of them."
  fi

  stage "desk: \`https://gull.station.internal/\` opens the page, and the API answers"
  got=$(visit https://gull.station.internal/{,status.js,api/latest,api/nothing})
  answer 1
  if [[ $CODE == 30? ]]; then
    fail "At port 443 gull sends visitors on too, to \`$WHERE\`.$([[ $WHERE != https://gull.station.internal/ ]] || echo " That is where they are already, so they go round in circles.")$UNREAD"
  fi
  [[ $CODE == 200 && $BODY == *'Weather station'* ]] || fail "\`https://gull.station.internal/\` is answered with $CODE, and not with the station's page: \`$(short)\`"
  answer 2
  [[ $CODE == 200 ]] || fail "The page opens, and its script \`/status.js\` is answered with $CODE."
  answer 3
  if [[ $BODY != *'"wind'* ]]; then
    [[ $CODE != 404 || $BODY != *'<html>'* ]] ||
      fail "\`https://gull.station.internal/api/latest\` is answered with 404, and by nginx: it looks for a file. The site that answers at port 443 has nothing that sends this path to the API.$UNREAD"
    [[ $CODE != 5* ]] || fail "\`https://gull.station.internal/api/latest\` is answered with $CODE. nginx asks for the API, and gets no answer from it."
    fail "\`https://gull.station.internal/api/latest\` is answered with $CODE, and not with a reading: \`$(short)\`"
  fi
  answer 4
  [[ $CODE == 404 && $BODY == 'not found'* ]] || fail "\`https://gull.station.internal/api/nothing\` is answered with $CODE, and not by the API: \`$(short)\`"
  [[ $VERSION == TLSv1.3 ]] || fail "gull speaks \`$VERSION\` at most. TLS 1.3 is switched off in nginx's files."
  got=$(visit https://gull/api/latest)
  answer 1
  [[ $BODY == *'"wind'* ]] || fail "Under the short name it does not work: \`https://gull/api/latest\` gives \`$({ sed 's/^curl: ([0-9]*) //; 1q' /run/check-curl; short; } | grep -m 1 .)\`"

  stage "desk: \`http://\` leads to the same address with HTTPS"
  got=$(visit http://gull/api/latest 'http://gull.station.internal/status.js?from=desk' http://gull/nowhere)
  value=0
  for url in gull/api/latest 'gull.station.internal/status.js?from=desk' gull/nowhere; do
    value=$((value + 1))
    answer $value
    [[ $CODE != 000 && -n $CODE ]] || fail "Nobody answers \`http://$url\` any more. Whoever has the old address gets no page."
    [[ $CODE != [245]* ]] || fail "\`http://$url\` is answered with $CODE, in clear text, and nobody is sent on.$UNREAD"
    [[ $CODE == 301 || $CODE == 308 ]] || fail "\`http://$url\` sends visitors on with $CODE: only for this once. Next time they ask in clear text again."
    [[ $WHERE == https://* ]] || fail "\`http://$url\` leads to \`$WHERE\`, and that is not HTTPS."
    name=${WHERE#https://}
    [[ ${name%%/*} == gull || ${name%%/*} == gull.station.internal || ${name%%/*} == *gull*:443 ]] || fail "\`http://$url\` leads to \`$WHERE\`. No computer is called \`${name%%/*}\`, or gull has no certificate for it."
    [[ /${name#*/} == "/${url#*/}" ]] || fail "\`http://$url\` leads to \`$WHERE\`. What stood after the name is lost, or is not the same."
  done

  stage "Both private keys are where they belong"
  # The authority's certificate, wherever desk has it. Its key fits what one of these files says.
  for file in $list/"$(openssl x509 -noout -issuer_hash <<< "$LEAF")".* $own/*.crt $(certificates "$HOME_L"); do
    if [[ -f $file ]] && signs "$file" && [[ $(openssl x509 -in "$file") != "$LEAF" ]]; then signer=$file; break; fi
  done
  value=$(private_keys "$HOME_L" /tmp)
  # One with a passphrase shows no public half. Then the same file on both computers says it.
  file=$({ [[ -z $signer ]] || grep "^$(half_of < "$signer") " <<< "$PRIVATE"; grep -F "$(cut -d ' ' -f 1 <<< "${value:-none}")" <<< "$PRIVATE" | grep -v "^$(half_of <<< "$LEAF") "; } | head -n 1 | cut -d ' ' -f 2-)
  [[ -z $file ]] ||
    fail "The authority's private key lies on gull, in \`$file\`. Whoever breaks into gull can sign for any name with it, and desk will believe it."
  file=$(grep "^$(half_of <<< "$LEAF") " <<< "$value" | head -n 1 | cut -d ' ' -f 2-)
  [[ -z $file ]] ||
    fail "gull's private key lies on desk, in \`${file/#$HOME_L/\~}\`. So it has travelled, and whoever gets at your home directory can pass for gull."
  rm -f /run/check-curl
  note "The certificate is good until $UNTIL. After that no program on desk opens the page, unless somebody has renewed it."
}
