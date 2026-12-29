# learner has all the old groups again, and the new one.
[[ -e /var/lib/course/rescue ]] && usermod -aG "$(tr ' ' ',' < /var/lib/course/rescue)" "$L"
usermod -aG sudo,dialout "$L"
