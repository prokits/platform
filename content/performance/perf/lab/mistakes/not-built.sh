# fails at: The program is built from the current source
as learner bash -c 'cd && gcc -g -O1 -o gusts gusts.c'
sleep 1
sed -i 's/^        if (sscanf/        *end = 0;\n        if (sscanf/' "$HOME_L/gusts.c"
