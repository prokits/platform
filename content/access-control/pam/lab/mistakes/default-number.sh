# fails at: Four wrong passwords do not lock the account
cat > /etc/pam.d/practice <<'END'
auth	requisite			pam_faillock.so preauth
auth	[success=1 default=ignore]	pam_unix.so
auth	[default=die]			pam_faillock.so authfail
auth	sufficient			pam_faillock.so authsucc
account	required			pam_unix.so
END
echo 'unlock_time = 900' >> /etc/security/faillock.conf
