#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
pandoc wiki/Home.md --metadata title=Installazione --from=gfm --to=html5 --standalone --toc --toc-depth=2 --no-highlight --template=wiki/template.html --wrap=none -o public/wiki.html
