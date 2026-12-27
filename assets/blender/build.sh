#!/bin/sh
# Rebuild a station model: assets/blender/build.sh housing
# Needs Python with Blender's module (pip install bpy); set PYTHON to use another one.
set -e
cd "$(dirname "$0")/../.."
export PREVIEW
raw="$(mktemp -d)/$1.glb"
"${PYTHON:-python3}" "assets/blender/$1.py" "$raw" 2>&1 | grep -E "TRIANGLES|Error|Traceback" || true
npx --yes @gltf-transform/cli@4.2.1 meshopt "$raw" "src/models/$1.glb" --level medium
ls -l "src/models/$1.glb"
