# fails at: The answers are still right
sed -i 's/^        if (sscanf/        *line = 0;\n        if (sscanf/' "$HOME_L/gusts.c"
as learner bash -c 'cd && gcc -g -O1 -o gusts gusts.c'
