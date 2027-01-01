#!/bin/bash
# kodieren.sh <meister.mp4> <kennung> [zielordner]  → <kennung>-1080p.mp4, -720p.mp4, -480p.mp4 (H.264 High, Level 4.1 bzw. 3.1, yuv420p, 30 Bilder/s, AAC, faststart)
M=$1; K=$2; A=${3:-aus}; mkdir -p "$A"
G="-c:v libx264 -preset slow -profile:v high -pix_fmt yuv420p -r 30 -movflags +faststart -c:a aac -ar 48000 -ac 2"
ffmpeg -v error -y -i $M -vf "scale=1920:1080:flags=lanczos" $G -level 4.1 -crf 22 -maxrate 4M -bufsize 8M -b:a 160k $A/$K-1080p.mp4
ffmpeg -v error -y -i $M -vf "scale=1280:720:flags=lanczos"  $G -level 3.1 -crf 23 -maxrate 2.5M -bufsize 5M -b:a 128k $A/$K-720p.mp4
ffmpeg -v error -y -i $M -vf "scale=854:480:flags=lanczos"   $G -level 3.1 -crf 24 -maxrate 1.2M -bufsize 2.4M -b:a 96k $A/$K-480p.mp4
for f in 1080p 720p 480p; do ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,profile,level,width,height,pix_fmt,r_frame_rate:format=duration,size,bit_rate -of csv=p=0 $A/$K-$f.mp4 | tr '\n' ' '; echo; done
