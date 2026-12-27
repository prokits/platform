# Skip time and wind. The daily files have no three-digit gusts.
as learner sh -c 'cat > ~/gust-pattern.txt' <<'PATTERN'
^([^,]*,){2}(3[4-9]|[4-9][0-9])\.
PATTERN
