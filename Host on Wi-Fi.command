#!/bin/bash
# Double-click this on a Mac to host MOTOMAD for everybody on the same Wi-Fi.
# It does what `npm run lan` does, and says plainly what is missing.
cd "$(dirname "$0")" || exit 1

stay() { echo; read -r -p "  Press ENTER to close this window. "; exit 1; }

# a window opened from the Finder may not know where Node is
for d in /opt/homebrew/bin /usr/local/bin "$HOME/.volta/bin" "$HOME/.local/share/fnm/aliases/default/bin" $(ls -d "$HOME"/.nvm/versions/node/*/bin 2>/dev/null | sort -rV); do
  command -v node >/dev/null 2>&1 && break
  [ -x "$d/node" ] && PATH="$d:$PATH"
done

echo
if ! command -v node >/dev/null 2>&1; then
  echo "  MOTOMAD needs Node.js to host a race, and it is not on this Mac."
  echo "  Get it from https://nodejs.org, install it, and double-click this file again."
  stay
fi

if [ ! -d node_modules ]; then
  echo "  The first time takes a minute: getting the parts of the game."
  npm install --no-fund --no-audit || echo "  That did not work. Is this Mac online?"
fi

echo "  Building the game."
if ! npx --no-install vite build --logLevel error; then
  if [ -f dist/index.html ]; then echo "  The new version could not be built. Taking the last one that worked."; else echo "  The game could not be built, so there is nothing to host."; stay; fi
fi

node lan/serve.mjs || stay
