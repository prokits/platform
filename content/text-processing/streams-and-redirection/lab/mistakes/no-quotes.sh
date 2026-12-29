# fails at: The file conf-files.txt contains the list
# Without quotes the shell puts the name of a file in the current directory in place of the pattern.
as learner bash -c "cd /etc && find /etc -name host.conf > ~/conf-files.txt 2> ~/problems.txt; true"
