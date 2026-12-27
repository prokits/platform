# fails at: Erik's account has expired
groupadd devs
for user in amara tomas; do
  useradd -m -s /bin/bash -G devs "$user"
  echo "$user:lab-rime26" | chpasswd
  chage -d 0 "$user"
done
userdel -r erik
