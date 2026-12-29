# fails at: A wrong password is refused
cat > /etc/pam.d/practice <<'END'
auth	requisite			pam_faillock.so preauth
auth	sufficient			pam_unix.so
auth	optional			pam_faillock.so authfail
auth	required			pam_permit.so
account	required			pam_unix.so
END
printf 'deny = 5\nunlock_time = 900\n' >> /etc/security/faillock.conf
