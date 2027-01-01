#!/bin/bash
# upright and lying videos with a red stripe at the top and a blue one at the left, so a picture that is turned wrong shows
mkdir -p /tmp/site; cd /tmp/site
make() { ffmpeg -y -loglevel error -f lavfi -i "color=$3:s=$2:r=30:d=$4" -f lavfi -i "sine=440:d=$4" -vf "drawbox=0:0:iw:ih/8:red:fill,drawbox=0:ih/8:iw/8:ih:blue:fill,drawbox=x='mod(t*200\,iw)':y=ih/2:w=60:h=60:color=white:t=fill" -c:v libx264 -profile:v baseline -pix_fmt yuv420p -g 30 -c:a aac -shortest $1; }
phone() { ffmpeg -y -loglevel error -i $1 -an -c:v libx264 -profile:v high -pix_fmt yuv420p -g 30 -bf 0 -x264-params aud=1:repeat-headers=1 -threads 1 -f h264 $2; }
make m.mp4 498x1080 green 3; phone m.mp4 phone.h264
make w.mp4 1080x498 orange 3; phone w.mp4 wide.h264
# one whole picture at the start only, as an iPhone sends it
ffmpeg -y -loglevel error -i m.mp4 -an -c:v libx264 -profile:v high -pix_fmt yuv420p -g 9999 -sc_threshold 0 -bf 0 -x264-params aud=1:repeat-headers=1 -threads 1 -f h264 once.h264
ffmpeg -y -loglevel error -f lavfi -i "color=black:s=498x1080:r=30:d=3" -c:v libx264 -profile:v high -pix_fmt yuv420p -g 9999 -bf 0 -x264-params aud=1:repeat-headers=1 -threads 1 -f h264 black.h264
