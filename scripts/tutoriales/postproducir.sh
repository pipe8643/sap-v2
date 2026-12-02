#!/usr/bin/env bash
set -euo pipefail

VIDEOS_DIR="${VIDEOS_DIR:-/videos}"
MUSICA="$VIDEOS_DIR/musica-suave.mp3"

echo "Generando música ambiente suave (libre de derechos)..."
ffmpeg -y -hide_banner -loglevel error \
  -f lavfi -i "sine=frequency=174.61:duration=240:sample_rate=44100" \
  -f lavfi -i "sine=frequency=220.00:duration=240:sample_rate=44100" \
  -f lavfi -i "sine=frequency=261.63:duration=240:sample_rate=44100" \
  -filter_complex "[0:a]volume=0.035[a0];[1:a]volume=0.028[a1];[2:a]volume=0.022[a2];[a0][a1][a2]amix=inputs=3:duration=longest,lowpass=f=1200,afade=t=in:st=0:d=4,afade=t=out:st=230:d=10,volume=0.7" \
  -c:a libmp3lame -q:a 4 "$MUSICA"

mezclar() {
  local rol="$1"
  local nombre="$2"
  local raw_dir="$VIDEOS_DIR/raw-$rol"
  local webm
  webm="$(ls -1t "$raw_dir"/*.webm 2>/dev/null | head -n 1 || true)"
  if [[ -z "${webm}" ]]; then
    echo "No hay grabación para $rol en $raw_dir" >&2
    return 1
  fi

  local tmp="$VIDEOS_DIR/_tmp-$rol.mp4"
  local out="$VIDEOS_DIR/$nombre"

  echo "Convirtiendo $webm -> MP4..."
  ffmpeg -y -hide_banner -loglevel error -i "$webm" \
    -c:v libx264 -pix_fmt yuv420p -r 30 -crf 20 -preset medium -an "$tmp"

  echo "Mezclando música suave -> $out"
  ffmpeg -y -hide_banner -loglevel error \
    -i "$tmp" -stream_loop -1 -i "$MUSICA" \
    -filter_complex "[1:a]volume=0.16,afade=t=in:st=0:d=2[a]" \
    -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 160k -shortest \
    -movflags +faststart "$out"

  rm -f "$tmp"
  echo "Listo: $out"
}

mezclar admin "SAP-V2-Tutorial-Administrador.mp4"
mezclar presidente "SAP-V2-Tutorial-Presidente.mp4"

echo "Tutoriales generados en $VIDEOS_DIR"
ls -lh "$VIDEOS_DIR"/*.mp4
