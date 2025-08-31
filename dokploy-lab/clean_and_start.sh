#!/bin/bash

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)

if [ "$1" = "--clean" ]; then
    echo "[clean_and_start] --clean detected: delegating to start.sh --clean"
    "$SCRIPT_DIR/start.sh" --clean
else
    echo "[clean_and_start] No flag provided: delegating to start.sh (resume/start)"
    "$SCRIPT_DIR/start.sh"
fi