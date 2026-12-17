#!/usr/bin/env bash
# Builds the uncompressed emteria.OS / Android 16 bootanimation.zip using the Ishmin Fiery Run logo
# and updates android/app/src/main/assets/boot/bootanimation.zip so it is bundled directly inside the APK.
# Target Hardware: Raspberry Pi 4B (7" DSI Ribbon IVI + 7.9" Micro-HDMI Cluster)
set -e

SRC="public/assets/aistudio/Ishmin_Firey_run_25dce96d.png"
OUT_DIR="build-bootanim"
OUT_ZIP="android/app/src/main/assets/boot/bootanimation.zip"

rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR/part0" "$OUT_DIR/part1" "android/app/src/main/assets/boot"

# 12-frame smooth fade-in on pure #000000 (1024x600 landscape, rotated 180 deg to match user_rotation=2 mount from frame 1)
for i in 0 1 2 3 4 5 6 7 8 9 10 11; do
  factor=$(python3 -c "print(f'{($i + 1) / 12.0:.3f}')")
  fname=$(printf "%04d.png" "$i")
  convert -size 1024x600 xc:'#000000' \
    \( "$SRC" -resize 740x430 -rotate 180 -evaluate multiply "$factor" \) \
    -gravity center -composite -strip -colors 256 PNG8:"$OUT_DIR/part0/$fname"
done

# Subtle 4-frame breathing loop while Android finishes booting (rotated 180 deg)
for pair in "0:0.96" "1:1.00" "2:0.96" "3:0.92"; do
  idx="${pair%%:*}"
  factor="${pair##*:}"
  fname=$(printf "%04d.png" "$idx")
  convert -size 1024x600 xc:'#000000' \
    \( "$SRC" -resize 740x430 -rotate 180 -evaluate multiply "$factor" \) \
    -gravity center -composite -strip -colors 256 PNG8:"$OUT_DIR/part1/$fname"
done

printf "1024 600 18\np 1 0 part0\np 0 0 part1\n" > "$OUT_DIR/desc.txt"

# Android bootanimation.zip MUST be stored uncompressed (ZIP_STORED / zip -0)
python3 - "$OUT_DIR" "$OUT_ZIP" << 'PYEOF'
import os, sys, zipfile
src_dir, out_zip = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_STORED) as zf:
    zf.write(os.path.join(src_dir, "desc.txt"), "desc.txt")
    for part in ("part0", "part1"):
        pdir = os.path.join(src_dir, part)
        for fn in sorted(os.listdir(pdir)):
            zf.write(os.path.join(pdir, fn), f"{part}/{fn}")
PYEOF

rm -rf "$OUT_DIR"
echo "Updated bundled APK boot animation: $OUT_ZIP"
