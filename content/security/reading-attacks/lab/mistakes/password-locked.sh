# fails at: gull: no account takes this key any more
# The guessed password is locked, and the key still opens the account. That is what it was left for.
journalctl -u ssh --until 2027-01-05 | as "$L" tee "$HOME_L/ssh.log" > /dev/null
as "$L" tee "$HOME_L/pat_keys" < /home/pat/.ssh/authorized_keys > /dev/null
passwd -l pat
# on: desk
as "$L" mkdir "$HOME_L/incident"
with_agent scp -q gull:ssh.log gull:pat_keys "$HOME_L/incident/"
as "$L" tee "$HOME_L/incident/report.txt" <<'REPORT'
address: 10.20.0.66
account: pat
first: Dec 27 07:54:45
entered: Jan 03 04:12:48
fingerprint: SwvBqEX0I4Cbf9RV/C7dlg/iNHYXJg0wDBfq9FNCDsM
REPORT
