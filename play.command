#!/bin/bash
# Launches Nihongo Quest in the default browser by serving app/dist and the
# local accounts/progress API (server.py) on a free localhost port. Works from
# any working directory and when double-clicked. Progress is stored in
# data/nihongo.sqlite3 next to this file.
# Press Ctrl+C (or close the Terminal window) to stop the server.

set -u

SCRIPT_DIR="$(cd -- "$(dirname -- "$0")" && pwd -P)"
APP_DIR="$SCRIPT_DIR/app/dist"
DATA_DIR="${NQ_DATA_DIR:-$SCRIPT_DIR/data}"
SERVER_SCRIPT="$SCRIPT_DIR/server.py"
SERVER_PID=""

cleanup() {
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null
    wait "$SERVER_PID" 2>/dev/null
  fi
  SERVER_PID=""
}

on_signal() {
  cleanup
  trap - EXIT INT TERM HUP
  exit 0
}

trap cleanup EXIT
trap on_signal INT TERM HUP

if [ ! -f "$APP_DIR/index.html" ]; then
  echo "Nihongo Quest: cannot find the game at $APP_DIR" >&2
  echo "Make sure the 'app' folder sits next to play.command." >&2
  exit 1
fi

if [ ! -f "$SERVER_SCRIPT" ]; then
  echo "Nihongo Quest: cannot find server.py next to play.command." >&2
  exit 1
fi

# Find a usable Python 3 (double-clicked Terminal windows may have a minimal PATH).
PYTHON=""
for candidate in "$(command -v python3 2>/dev/null)" /usr/local/bin/python3 /opt/homebrew/bin/python3 /usr/bin/python3; do
  if [ -n "$candidate" ] && [ -x "$candidate" ] && "$candidate" -c 'import http.server, sqlite3, hashlib; assert hasattr(hashlib, "scrypt")' >/dev/null 2>&1; then
    PYTHON="$candidate"
    break
  fi
done

if [ -z "$PYTHON" ]; then
  echo "Nihongo Quest: Python 3 was not found on this Mac." >&2
  echo "Install it from https://www.python.org/downloads/ and try again." >&2
  exit 1
fi

# Ask the OS for a free port on 127.0.0.1.
PORT="$("$PYTHON" - <<'PY'
import socket
s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
s.bind(("127.0.0.1", 0))
print(s.getsockname()[1])
s.close()
PY
)"

if [ -z "$PORT" ]; then
  echo "Nihongo Quest: could not find a free local port." >&2
  exit 1
fi

# Serve the prebuilt game and local account API on localhost only.
mkdir -p "$DATA_DIR" 2>/dev/null
"$PYTHON" "$SERVER_SCRIPT" --port "$PORT" --static-dir "$APP_DIR" --data-dir "$DATA_DIR" >/dev/null 2>&1 &
SERVER_PID=$!

# Wait until the server is accepting connections (up to ~8 seconds).
READY=0
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40; do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    break
  fi
  if "$PYTHON" - "$PORT" >/dev/null 2>&1 <<'PY'
import socket, sys
s = socket.create_connection(("127.0.0.1", int(sys.argv[1])), timeout=0.3)
s.close()
PY
  then
    READY=1
    break
  fi
  sleep 0.2
done

if [ "$READY" -ne 1 ]; then
  echo "Nihongo Quest: the local server did not start." >&2
  cleanup
  exit 1
fi

URL="http://127.0.0.1:$PORT/"
open "$URL" >/dev/null 2>&1 || echo "Nihongo Quest: could not open a browser automatically. Open $URL manually."

echo ""
echo "  Nihongo Quest is running at $URL"
echo "  Keep this window open while you play. Press Ctrl+C to stop."
echo ""

wait "$SERVER_PID" 2>/dev/null
