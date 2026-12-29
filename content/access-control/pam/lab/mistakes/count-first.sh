# fails at: The right password is accepted
cat > /etc/pam.d/practice <<'END'
auth	[default=die]			pam_faillock.so authfail
auth	[success=1 default=ignore]	pam_unix.so
auth	requisite			pam_deny.so
auth	required			pam_permit.so
account	required			pam_unix.so
END
printf 'deny = 5\nunlock_time = 900\n' >> /etc/security/faillock.conf
