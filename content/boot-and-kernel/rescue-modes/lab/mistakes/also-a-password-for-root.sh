# fails at: root still cannot log in with a password
echo 'root:harbour-7' | chpasswd
usermod -aG sudo,ssh-users "$L"
