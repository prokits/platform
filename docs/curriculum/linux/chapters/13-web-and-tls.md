# Chapter 13: Web servers, reverse proxies and TLS

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the four items of `web-and-tls`, and for the interactive `<TlsChain>` that two of them share. Read with
[linux-item.md](../../../authoring/linux-item.md), [linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md) and the finished
lessons 9.2, 11.3, 11.4 and 12.4. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** nginx installed and serving one directory (9.2), opened to the network (11.3); a captured HTTP conversation
(11.4); `curl`; keys, signatures and an authority that vouches for keys (12.2, 12.4). They have not written a line of nginx's language,
and the station's page says "no data", as it has since 9.2.

**The thread.** The harbour wants the page. 13.1 speaks the language of the web by hand; 13.2 gives the page its data by putting the API
behind nginx; 13.3 says what a certificate proves and what TLS does with it; 13.4 makes an authority, a certificate and an HTTPS server.
At the end of 13.4 the lock is closed in `<DeskBrowser>`, and the page shows the wind.

**The machines.** gull with the station's API on `127.0.0.1:8080`: `/latest`, `/day/YYYY-MM-DD`, `/health` (tried). It answers HTTP/1.1
and names itself in `Server:`. The page in `/var/www/station`: `index.html`, `status.js`, `style.css`; the script asks for `/api/latest`
(tried). desk has `curl`, `nc`, `openssl`, `w3m`. 148 authorities are in desk's `/etc/ssl/certs` (tried).

**Shared interactives, built:** `<DeskBrowser>` shows the page as desk sees it, with every request it took (`gate="page"`, `"reading"`,
`"https"`). `<WireView gate="http" />` and `gate="tls"`. `<TlsChain>`, below (built).

**Lessons build on each other:** 13.1 and 13.2 `# after: networking/ports-and-sockets`; 13.3 needs only desk; 13.4 also after 13.2.
`leaves.sh`: 13.2 the site with `/api/`; 13.4 the whole of HTTPS, with the authority's key on desk in `~/ca`.

Everything marked (tried) was tried on 27 December 2026. Print it again for the lesson.

---

## `<TlsChain>`: a chain of certificates, link by link

Cards from left to right or, on a phone, from top to bottom: the server's certificate, what stands between, the root. Each card has its
subject, names, issuer, both dates, and whether it may sign others. Between two cards stands the check that joins them: this one's
signature against that one's key. Below, the four questions a client asks, each with yes or no and the reason in OpenSSL's words: is the
name in it, is it valid today, does every signature fit, does it end in something I trust?

- `source="debian"`: the recorded chain in `captures/www.debian.org-chain.txt` (say that it is a recording of 27 December 2026).
- `source="gull"`: what gull's port 443 hands out now, read from desk with `openssl s_client -showcerts`, with desk's own list of roots.
- Switches, for the recorded chain: leave the certificate in between out; another date (30 November 2026 to 28 February 2027 is the
  first one's life); another name in the address bar; take the root out of the list. The verdicts come from `openssl verify` on desk, run
  live with `-attime`, `-verify_hostname`, `-CAfile` and so on; each takes under a second (tried), and the command is shown.
- `gate`: `"breaks"` (made at least two different questions answer no), `"trusted"` (gull's chain, all four yes).

## 13.1 HTTP by hand (`http`, lesson, 14 min)

No task. `<MachineAnswer>`s from what they see, `<WireView gate="http" />` at most once.

- **Opens on** `nc gull 80` and an empty line that waits for *you*. Type `GET / HTTP/1.0`, Enter, Enter. The page comes. That is all a browser does, some eighty times for one page. The first HTTP was shorter still: `GET` and the address, and the end of the answer was the end of the connection (F-A81); the first server, with its sticker (F-A88).
- **The request apart**, with `<CommandParts>`: method, path, version, headers, empty line. `HTTP/1.1` without `Host:` (tried): `400 Bad Request`. Why does the server want to be told its own name, when the connection has already reached it? One address, many sites: predict first. `HELLO` (tried) is a 400 too.
- **The answer apart:** status line, headers, empty line, body. `Content-Type` decides what the browser does with it, not the ending of the name. `Content-Length`, or chunks: how else would the client know where the page ends if the connection stays open?
- **Status codes** by their first digit, and the ones an administrator meets: 200, 206, 301, 304, 400, 403, 404, 405, 500, 502, 503, 504. Have them made to happen, not listed: `curl -I`; a path that is not there; `curl -X DELETE` on a file (405); `curl -r 0-99` (206); `-H 'If-Modified-Since: …'` with the date the server gave (304, no body) (all tried). `<DeskBrowser>` shows the same list for a page.
- **Methods** and a promise: `GET` changes nothing, so it may be repeated, cached and prefetched; `POST` may not. The story every administrator knows, a page with "delete" links and a program that follows all links, may be told as an example, not as a fact.
- **The API** (tried): on gull `curl -i http://127.0.0.1:8080/latest`: JSON, another `Server:` header. `/health` for machines that watch. The same protocol, no page. `curl -s … | jq .wind` if 4.x has jq.
- **Who asked?** `/var/log/nginx/access.log`: one line taken apart: address, time, request, status, bytes, referrer, program. Everything in it that comes from the client can be a lie, except the address. A `<MachineAnswer>`: how many requests did one visit in `<DeskBrowser>` cause?
- **State:** HTTP forgets you after each answer. Cookies in three sentences: a header each way. Whoever reads the cookie is you: the bridge to 13.3.
- **In a `<Reveal>`:** HTTP/2 and HTTP/3: the same messages, packed in binary and several at once, over TLS and over UDP. `curl` on gull speaks what it speaks: `curl -V` lists it; do not claim more.
- **Recall:** 502 and 504: who is well, who is ill? Leave it open: the next lesson.

## 13.2 nginx as a web server and reverse proxy (`nginx`, lab, 15 min)

- **Opens on** `<DeskBrowser url="http://gull/" gate="reading" />` in its first state: the page is there and says "no data". The list below it: `/`, `style.css`, `status.js` 200, `/api/latest` **404**. So the page works, the API works, and nobody has introduced them. Why not have the page ask port 8080? (Loopback only, on purpose; and a page may not read from another origin without its permission.)
- **nginx's language:** `nginx -T | less`. Contexts within contexts: `events`, `http`, `server`, `location`; a directive ends with `;`. Which file is which (Debian: `nginx.conf` includes `sites-enabled/*`). Master as root, workers as `www-data` (tried): why two. In one paragraph, ten thousand connections (F-A82), and how common it is (F-A83).
- **Which `server` answers?** By `listen`, then by `server_name` against the `Host:` header, else the first. Try it with `curl -H 'Host: nonsense' http://gull/`.
- **Which `location`?** Exact, then longest prefix, regular expressions in between. A small interactive in the item's folder or a `<Quiz>` with four paths and four locations. `root` and `alias`: `root` adds the whole path. Draw the way from the URL to the file.
- **`try_files`, `index`, 403 and 404:** 403 is usually a directory without an index or a file `www-data` cannot read (5.x). `error.log` says which, the client is not told.
- **The proxy** (tried): `location /api/ { proxy_pass http://127.0.0.1:8080/; }`. The slash at the end: with it `/api/latest` arrives as `/latest`; without it, as `/api/latest`, and the API says 404. Whose 404 is it? Look at the `Server:` header and at both logs. This is the fault everybody makes; have it predicted.
- **What the API sees now:** all visitors come from 127.0.0.1. `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; Host $host;`. Trust such a header only from your own proxy. If `station-api` prints no headers, show it with `nc -l -s 127.0.0.1 -p 8081` in place of it.
- **Check, reload, look.** `sudo nginx -t`, `sudo systemctl reload nginx`: old workers finish their work, new ones start (`ps` before and after). A mistake in the file and `reload`: nginx goes on with the old settings and says so only in the log. `restart` with a mistake: nothing is left running. So never `restart` without `-t`.
- **502** (tried): `sudo systemctl stop station-api`, `curl -i http://gull/api/latest`: `502 Bad Gateway`; the page itself still loads. `error.log`: `connect() failed (111: Connection refused) while connecting to upstream`. 504: it accepts and says nothing; try it with `nc -l 127.0.0.1 8080` and `proxy_read_timeout 3s`. Then the answer to 13.1's question. A table: symptom, who is ill, where to look.
- **w3m** (tried) shows "no data" even now: it runs no scripts. A search engine or a screen reader of the old kind sees the same.
- **Task.** `http://gull/` in desk's browser shows the wind; `http://gull/api/…` goes to the API and everything else to the files; the API still listens on loopback only; a wrong path below `/api/` is the API's own 404. **Check** from desk with `curl`: page, script, `/api/latest` JSON, `/api/health`, `/api/nothing` with the API's `Server` or body, `/latest` not served; from gull `nginx -t`, `ss`; then, announced, it stops the API, expects 502 and the page still up, and starts it again. **Mistakes:** `proxy_pass` without the slash; everything passed to the API, so the page is gone; `location /api` that also catches `/apix`; the script changed to ask port 8080; API opened to the network; a copy of `/latest` saved as a file, which never changes (compare two readings a minute apart or the time in it); reload forgotten.
- **`leaves.sh`**: the site with `/api/` and the two headers.

## 13.3 TLS and certificates (`tls`, lesson, 15 min)

Works on desk; `# on: desk` alone is enough. **Film:** V9, "The TLS 1.3 handshake" (`/media/video/linux-tls-handshake.mp4`).
**Interactive:** `<TlsChain source="debian" gate="breaks" />`.

- **`setup.sh`** puts the recorded chain on desk as `~/debian.pem` (from the captures).
- **Opens on** the capture of 11.4: the page and, if there were one, the password. Encryption alone does not help: with whom have you agreed on a secret? In 12.1 you compared a fingerprint. Nobody does that with a bank. How can a computer be sure of a name it has never met?
- **A certificate** is a public key, names and dates, signed by somebody else (12.4 again). Take the real one apart (tried): `csplit -s -f c -b %d.pem debian.pem "/BEGIN/" "{*}"`, `openssl x509 -in c1.pem -noout -subject -issuer -dates -ext subjectAltName,basicConstraints`. The names: `CN` is ignored today, `subjectAltName` counts.
- **The chain** (tried): www.debian.org by YR1, by Root YR, by ISRG Root X1. `openssl verify c1.pem`: `error 20 … unable to get local issuer certificate`. With `-untrusted debian.pem -show_chain`: OK, depth 0 to 3. The one in between is handed over by the server and trusted by nobody; it is only a link. "It works in my browser and not with curl": servers that forget to send it; browsers have seen it elsewhere.
- **`<TlsChain>`** for the four questions and what each looks like when it fails: `error 10 at 0 depth: certificate has expired` with `-attime`, `error 62 … hostname mismatch` with `-verify_hostname gull` (both tried). Say first, then break.
- **The end of the chain** is a list on your own disk: `/etc/ssl/certs`, 148 of them here. Nobody asked you. Each of them can vouch for any name: DigiNotar, 2011 (F-A84). What has been done about it: public logs (F-A87); the certificate at hand carries the promise of two logs (tried: `openssl x509 -text`, "SCT", Nov 30 01:14:37 2026). `CA:FALSE`: why www.debian.org cannot sign for others (tried).
- **The handshake.** Four questions to answer before the film: what is secret, who proves what, when does encryption begin, what does the signature cover? Then V9. Then the same live if it fits: `<WireView gate="tls" />` belongs to 13.4, where gull has a certificate.
- **What the lock says,** and what it does not: you are talking to the computer that owns this name, and nobody in between reads along. Not that the people there are honest. A certificate for `g00gle.example` is as valid as any.
- **What stays visible:** both addresses, the name in `ClientHello`, sizes and times (F-A30; the film). TLS 1.3 needs one round trip less than 1.2. Names of old: SSL 3, TLS 1.0 and 1.1 are switched off today.
- **In a `<Reveal>`:** why a signature *and* a key exchange (forward secrecy): whoever records today and steals the key next year reads nothing. And the half against quantum computers (F-A76).
- **Recall:** somebody steals a certificate file. And if they steal the key beside it?

## 13.4 HTTPS with your own certificate authority (`https`, lab, 15 min)

- **Why your own authority:** no public one gives a certificate for `gull.station.internal`, because `.internal` belongs to everybody (F-A35). For a public name there is Let's Encrypt (F-A85): a program proves that it controls the name, over port 80 or by a DNS record, gets a certificate, and does it again by itself. `certbot --nginx` in the own-machine part. In the lab there is no internet, so you are the authority; and you see what they do.
- **Opens on** `<DeskBrowser url="https://gull.station.internal/" gate="https" />`: refused, nobody listens on 443. This is what it should show at the end.
- **Three files, two machines, and which must never travel.** On desk the authority (tried, all under half a second): `openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -days 3650 -subj "/CN=Station CA" -addext "keyUsage=critical,keyCertSign,cRLSign" -keyout ca.key -out ca.crt`. On gull the server's key and a *request* (tried): `openssl req -new -newkey ec … -keyout gull.key -out gull.csr -subj "/CN=gull.station.internal" -addext "subjectAltName=DNS:gull.station.internal,DNS:gull"`. The request goes to desk with `scp` (12.5), the certificate comes back. A figure or an `<Order>`: who makes what, what crosses the network. The key of gull has never left gull; the key of the authority is not on the server that everybody can reach. The usual tutorials make both on one machine: say what is lost.
- **Sign:** `openssl x509 -req -in gull.csr -CA ca.crt -CAkey ca.key -days 90 -copy_extensions copy -out gull.crt`. Look before you sign: `openssl req -in gull.csr -noout -text`. Leave `-copy_extensions` out and the names are gone (try it: the fault of every second tutorial).
- **nginx** (tried): `listen 443 ssl;`, `ssl_certificate`, `ssl_certificate_key`, the key 600 and root's. Why may a worker that is `www-data` use it? The master reads it before it becomes less (12.1's sshd did the same).
- **Port 80 sends people on** (tried): `return 301 https://$host$request_uri;`. HSTS in a sentence; do not switch it on for something you are still trying.
- **desk does not believe it** (tried): `curl: (60) SSL certificate problem: unable to get local issuer certificate`. `-k` makes the message go away, and with it everything 13.3 was about: whoever sits in between is accepted too. `--cacert ca.crt` for one call. For the machine: `sudo cp ca.crt /usr/local/share/ca-certificates/station-ca.crt`, `sudo update-ca-certificates` (tried: "1 added", 9 s). Browsers on a desktop often have lists of their own. By the address it still fails (tried): `no alternative certificate subject name matches target ipv4 address '10.20.0.2'`. Right so.
- **See it:** `<TlsChain source="gull" gate="trusted" />`, `<WireView gate="tls" />` while `curl` runs (one of the two to a step). `curl -v`: `TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519MLKEM768` (tried). `openssl s_client -connect gull:443 -tls1_1`: refused (tried: "no protocols available").
- **It will run out.** 90 days: 5 April 2027. Public certificates go down to 47 days by 2029 (F-A86), so renewal must run by itself. A timer that warns: `openssl x509 -checkend 1209600 -noout -in …` (exit status 1 if it ends within two weeks): a good use of 8.6. nginx reads the file at `reload`, not when it changes: the classic outage is a certificate that was renewed and never loaded.
- **Task.** From desk `https://gull.station.internal/` works with no options, with page and API; TLS 1.3; `http://` sends there with 301; the names in the certificate; the server's key readable by root alone; the authority's key not on gull. **Check** as said, with `curl` as the learner on desk, `openssl x509 -checkend 0`, `openssl verify`, and a search on gull for a private key that fits `ca.crt` in the usual places (`/etc/nginx`, `/etc/ssl`, `/root`, `/home`). **Mistakes:** `insecure` in `~/.curlrc`; the server's certificate itself put among the trusted ones; no `subjectAltName`; key 644; `CA:TRUE` in the server's certificate (self-signed with `-x509`); the redirect that loops because both servers do it; reload forgotten; API path lost in the new `server` block.
- **`leaves.sh`:** all of it, on both machines, deterministic names: `~/ca/ca.key`, `~/ca/ca.crt` on desk, `/etc/nginx/tls/gull.{key,crt}` on gull. Keep it under 15 s (`update-ca-certificates` is most of it).
- **On your own machine,** optional: `certbot` for a real name, or `mkcert`-like tools for development. Keep it short.
