# The first line asks whether the account is locked. The line authfail counts a wrong password, and authsucc deletes the count after a right one.
cat > /etc/pam.d/practice <<'END'
# A service for practice. No program uses this file.
auth	requisite			pam_faillock.so preauth
auth	[success=1 default=ignore]	pam_unix.so
auth	[default=die]			pam_faillock.so authfail
auth	sufficient			pam_faillock.so authsucc
account	required			pam_unix.so
account	required			pam_faillock.so
END
cat >> /etc/security/faillock.conf <<'END'
deny = 5
unlock_time = 900
END
