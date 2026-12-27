# fails at: Two temporary passwords, both due for change
groupadd devs
for user in amara tomas; do
  useradd -m -s /bin/bash -G devs "$user"
  chage -d 0 "$user"
  echo "$user:lab-rain83" | chpasswd
done
