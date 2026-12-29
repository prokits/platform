# In the rescue shell, a learner first makes the filesystem writable with `mount -o remount,rw /`. Here, gull is running already.
# -a adds the groups to the list, so learner stays in the group dialout. The journal says which groups were removed.
usermod -aG sudo,ssh-users "$L"
sync
