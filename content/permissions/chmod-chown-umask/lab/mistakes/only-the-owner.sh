# fails at: Everybody can run the two scripts, and only you can change them
as learner chmod 755 release/docs
as learner chmod 644 release/README.txt release/docs/sample.txt
as learner chmod u+x release/first.sh release/last.sh
as learner chmod 700 release/keys
as learner chmod 600 release/keys/example
