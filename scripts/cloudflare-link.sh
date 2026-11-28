#!/bin/sh
# One command: npm run link
# Opens a temporary public Cloudflare address for the local site on port 3000.
set -u

started_next=0
next_pid=""

cleanup() {
  if [ "$started_next" = 1 ] && [ -n "$next_pid" ]; then
    kill "$next_pid" 2>/dev/null || true
  fi
}

trap cleanup EXIT INT TERM

if ! curl -sf -o /dev/null --max-time 2 http://127.0.0.1:3000/; then
  echo "Starting the site on http://127.0.0.1:3000"
  npx next dev --port 3000 >/tmp/vedora-next-link.log 2>&1 &
  next_pid=$!
  started_next=1
  i=0
  while [ "$i" -lt 60 ]; do
    if curl -sf -o /dev/null --max-time 2 http://127.0.0.1:3000/; then
      break
    fi
    if ! kill -0 "$next_pid" 2>/dev/null; then
      echo "The site did not start. See /tmp/vedora-next-link.log"
      exit 1
    fi
    i=$((i + 1))
    sleep 1
  done
fi

echo "Opening a Cloudflare link. Leave this running. Press Ctrl+C to close the link."
cloudflared tunnel --url http://127.0.0.1:3000
