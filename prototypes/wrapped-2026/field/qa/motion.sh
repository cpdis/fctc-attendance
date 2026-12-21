#!/bin/bash
set -e
if test "$1" != '--encode'; then node qa/motion.mjs; fi
node qa/context-review.mjs
ffmpeg -loglevel error -y -framerate 24 -i 'qa/context/before/moving/%d.jpg' -framerate 24 -i 'qa/context/after/moving/%d.jpg' -loop 1 -framerate 24 -i qa/context/title.png -filter_complex '[0:v][1:v]hstack=inputs=2:shortest=1[lap];[2:v][lap]vstack=inputs=2:shortest=1,scale=out_range=tv,format=yuv420p' -an -c:v libx264 -preset fast -pix_fmt yuv420p -crf 17 -movflags +faststart motion.mp4
