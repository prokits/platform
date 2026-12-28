# Lesson 5.2: a package that was packed with the wrong permissions. Finished work is left alone.
tree=$HOME_L/release
[[ ! -e $tree && ! -L $tree ]] || return 0

give "$tree/README.txt" 666 <<'TEXT'
This package contains a few sample readings of the weather station.
To see the first or the last one, run ./first.sh or ./last.sh here.
The key is only an example for a course. Never use it for a login.
TEXT
give "$tree/first.sh" 644 <<'SCRIPT'
#!/bin/sh
head -1 docs/sample.txt
SCRIPT
give "$tree/last.sh" 644 <<'SCRIPT'
#!/bin/sh
tail -1 docs/sample.txt
SCRIPT
give "$tree/docs/sample.txt" 755 <<'TEXT'
09:00  wind 12 kn
09:10  wind 16 kn
09:20  wind 14 kn
TEXT
chmod 644 "$tree/docs"

# This key was made once, on gull, for this course. It opens nothing.
give "$tree/keys/example" 644 <<'KEY'
-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW
QyNTUxOQAAACAQhQQPpDDi+R6i84cI74Wx9l0QRi0PP2N2zth6HpnVqAAAAKhGH3IpRh9y
KQAAAAtzc2gtZWQyNTUxOQAAACAQhQQPpDDi+R6i84cI74Wx9l0QRi0PP2N2zth6HpnVqA
AAAEDSE6o5ZtmXGTI+6gV71OeuJZ1B8PXYPZi+ZiqA9J1suRCFBA+kMOL5HqLzhwjvhbH2
XRBGLQ8/Y3bO2HoemdWoAAAAH0NvdXJzZSBleGFtcGxlIG9ubHkgLSBuZXZlciB1c2UBAg
MEBQY=
-----END OPENSSH PRIVATE KEY-----
KEY
