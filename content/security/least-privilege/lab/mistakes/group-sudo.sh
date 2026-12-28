# fails at: Amara can restart the collector without a password
# The other quick answer. Its rule asks for a password, and amara has none. The day they get one, they are root.
usermod -aG sudo amara
