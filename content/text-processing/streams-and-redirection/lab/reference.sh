# find has status 1, because it may not look into every directory.
as learner bash -c "find /etc -name '*.conf' > ~/conf-files.txt 2> ~/problems.txt; true"
