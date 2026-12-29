# fails at: Five wrong passwords lock the account
sed -i '/pam_unix.so$/{/^auth/i auth	requisite	pam_faillock.so preauth
}' /etc/pam.d/practice
printf 'deny = 5\nunlock_time = 900\n' >> /etc/security/faillock.conf
