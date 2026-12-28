# What the lessons after 14.2 find: on desk ~/incident with the journal of ssh, the key as it was found and the report, and on
# gull no account that takes this key. A reload brings the key back to gull and leaves ~/incident alone, so the second half
# is done again each time. The learner's own files are never touched, only what is missing is added.
#
# pat's password stays as it is, guessed: 14.4 closes the account.
until=2027-01-05
lines=$(journalctl -u ssh --since 2026-12-27 --until $until --no-pager -q)
let_in=$(grep ': Accepted ' <<< "$lines")
print=$(grep -oE -m 1 'SHA256:[A-Za-z0-9+/]+' <<< "$let_in")
[[ -n $print ]] || exit 0
address=$(sed -nE '1s/.* from ([0-9.]+) port .*/\1/p' <<< "$let_in")
key=/home/pat/.ssh/authorized_keys
found=
[[ ! -f $key ]] || while IFS= read -r line; do
  ssh-keygen -lf - <<< "$line" 2> /dev/null | grep -qF "$print" && found=$line
done < $key

tell LOG "$(gzip -9 <<< "$lines" | base64 -w0)"
tell KEY "$found"
tell REPORT "address: $address
account: $(sed -nE '1s/.* for ([^ ]+) from .*/\1/p' <<< "$let_in")
first: $(grep -F -m 1 "$address" <<< "$lines" | cut -c 1-15)
entered: $(head -n 1 <<< "$let_in" | cut -c 1-15)
fingerprint: $print"

# on: desk
dir=$HOME_L/incident
[[ -d $dir ]] || install -d -o "$L" -g "$L" "$dir"
# Whatever the learner has called the files, and packed or not: is it in one of them?
has() { find "$dir" -type f ! -name report.txt -exec sh -c 'xz -dcf "$1" | gzip -dcf' - {} \; 2> /dev/null | grep -qaF -- "$1"; }
if [[ -n $LOG ]] && ! { has 'Failed password for' && has 'Accepted p'; } && [[ ! -e $dir/ssh.log ]]; then
  base64 -d <<< "$LOG" | gzip -d | install -o "$L" -g "$L" -m 644 /dev/stdin "$dir/ssh.log"
fi
if [[ -n $KEY ]] && ! has "$(cut -d ' ' -f 2 <<< "$KEY")" && [[ ! -e $dir/pat_keys ]]; then
  install -o "$L" -g "$L" -m 600 /dev/stdin "$dir/pat_keys" <<< "$KEY"
fi
if [[ -n $REPORT && ! -e $dir/report.txt ]]; then
  install -o "$L" -g "$L" -m 644 /dev/stdin "$dir/report.txt" <<< "$REPORT"
fi
# The key goes from gull only if it is safe here.
tell SAFE "$([[ -n $KEY ]] && has "$(cut -d ' ' -f 2 <<< "$KEY")" && echo yes)"

# on: gull
if [[ $SAFE ]]; then
  file=/home/pat/.ssh/authorized_keys
  rest=$(grep -vF "$(cut -d ' ' -f 2 <<< "$KEY")" $file)
  if [[ -n $rest ]]; then cat <<< "$rest" > $file; else rm -f $file; fi
fi
true
