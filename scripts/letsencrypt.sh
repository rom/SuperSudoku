#!/usr/bin/env bash
# Obtains and renews a Let's Encrypt certificate for SuperSudoku with certbot
# (or acme.sh, or lego, whichever is found first), installs it into
# /etc/supersudoku/tls and reloads the server (SIGHUP re-reads the files
# without dropping players).
#
# Usage:
#   sudo scripts/letsencrypt.sh -d supersudoku.example.com [-m admin@example.com] [options]
# Options:
#   -d DOMAIN   host name (repeatable; the first one names the certificate)
#   -m EMAIL    account e-mail for expiry notices
#   -w DIR      webroot for http-01 challenges. Configure SuperSudoku with
#               "tls": {"redirectHttpPort": 80, "acmeWebroot": DIR} so the
#               running server answers the challenges (no downtime).
#               Without -w, certbot's standalone mode is used (port 80 must be free).
#   -p PLUGIN   dns-01 plugin instead (certbot: dns-<provider>; acme.sh: dns_<provider>)
#   -P FILE     certbot DNS plugin credentials file
#   -t DIR      target directory           (default /etc/supersudoku/tls)
#   -s          Let's Encrypt staging environment (for testing)
#   -r          only install the renewal deploy hook, do not request
#
# lego (https://go-acme.github.io/lego/) is used when neither certbot nor
# acme.sh is installed; its state lives in /etc/lego and renewals run with
#   lego --path /etc/lego ... renew --renew-hook /etc/letsencrypt/renewal-hooks/deploy/supersudoku.sh
# from a timer or cron job (the script prints the exact command).
set -euo pipefail

domains=() email="" webroot="" staging=0 hook_only=0 plugin="" creds="" target=/etc/supersudoku/tls
while getopts "d:m:w:p:P:t:srh" o; do
  case "$o" in
    d) domains+=("$OPTARG") ;;
    m) email=$OPTARG ;;
    w) webroot=$OPTARG ;;
    p) plugin=$OPTARG ;;
    P) creds=$OPTARG ;;
    t) target=$OPTARG ;;
    s) staging=1 ;;
    r) hook_only=1 ;;
    *) sed -n '2,25p' "$0"; exit 1 ;;
  esac
done
[ "$(id -u)" -eq 0 ] || { echo "run as root" >&2; exit 1; }
[ ${#domains[@]} -gt 0 ] || { echo "at least one -d DOMAIN is required" >&2; exit 1; }
name_re='^(\*\.)?([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$'
for d in "${domains[@]}"; do [[ "$d" =~ $name_re ]] || { echo "invalid domain: $d" >&2; exit 1; }; done
name=${domains[0]#\*.}

install -d -m 0750 "$target"
getent group supersudoku >/dev/null 2>&1 && chgrp supersudoku "$target"

# deploy hook: copies the renewed certificate atomically and reloads the server
hook=/etc/letsencrypt/renewal-hooks/deploy/supersudoku.sh
install -d /etc/letsencrypt/renewal-hooks/deploy
cat > "$hook" <<HOOK
#!/bin/sh
# Installed by supersudoku scripts/letsencrypt.sh
set -e
live=/etc/letsencrypt/live/$name
[ -n "\${RENEWED_LINEAGE:-}" ] && [ "\$RENEWED_LINEAGE" != "\$live" ] && exit 0
chain=\$live/fullchain.pem key=\$live/privkey.pem
# lego sets LEGO_CERT_PATH / LEGO_CERT_KEY_PATH for its renew hook
[ -n "\${LEGO_CERT_PATH:-}" ] && chain=\$LEGO_CERT_PATH key=\$LEGO_CERT_KEY_PATH
umask 077
grp=root; getent group supersudoku >/dev/null 2>&1 && grp=supersudoku
install -m 0644 "\$chain" "$target/fullchain.pem.new"
install -m 0640 -g "\$grp" "\$key" "$target/privkey.pem.new"
mv -f "$target/privkey.pem.new" "$target/privkey.pem"
mv -f "$target/fullchain.pem.new" "$target/fullchain.pem"
command -v restorecon >/dev/null 2>&1 && restorecon -R "$target" || true
systemctl reload supersudoku.service 2>/dev/null || pkill -HUP -x supersudoku || true
HOOK
chmod 0755 "$hook"
echo "deploy hook installed: $hook"
[ "$hook_only" -eq 1 ] && exit 0

dargs=()
for d in "${domains[@]}"; do dargs+=(-d "$d"); done
echo "requesting a certificate for: ${domains[*]}"

if command -v certbot >/dev/null; then
  args=(certonly --non-interactive --agree-tos --keep-until-expiring --expand --cert-name "$name"
        --key-type ecdsa "${dargs[@]}")
  if [ -n "$email" ]; then args+=(-m "$email"); else args+=(--register-unsafely-without-email); fi
  [ "$staging" -eq 1 ] && args+=(--staging)
  if [ -n "$plugin" ]; then
    args+=("--$plugin")
    [ -n "$creds" ] && args+=("--$plugin-credentials" "$creds")
  elif [ -n "$webroot" ]; then
    install -d "$webroot/.well-known/acme-challenge"
    args+=(--webroot -w "$webroot")
  else
    args+=(--standalone --preferred-challenges http)
  fi
  certbot "${args[@]}"
  RENEWED_LINEAGE=/etc/letsencrypt/live/$name "$hook"
  echo "Renewal runs from certbot's systemd timer or cron job; the deploy hook reloads SuperSudoku."
elif command -v acme.sh >/dev/null || [ -x "$HOME/.acme.sh/acme.sh" ]; then
  acme=$(command -v acme.sh || echo "$HOME/.acme.sh/acme.sh")
  args=(--issue "${dargs[@]}" --keylength ec-256 --server letsencrypt)
  [ "$staging" -eq 1 ] && args+=(--staging)
  if [ -n "$plugin" ]; then args+=(--dns "$plugin")
  elif [ -n "$webroot" ]; then args+=(-w "$webroot")
  else args+=(--standalone); fi
  if [ -n "$email" ]; then "$acme" --register-account -m "$email" --server letsencrypt || true; fi
  "$acme" "${args[@]}" || [ $? -eq 2 ]   # 2 = not due for renewal
  "$acme" --install-cert -d "${domains[0]}" --ecc \
    --fullchain-file "$target/fullchain.pem" --key-file "$target/privkey.pem" \
    --reloadcmd "chgrp supersudoku $target/privkey.pem 2>/dev/null; chmod 0640 $target/privkey.pem; systemctl reload supersudoku.service || pkill -HUP -x supersudoku"
elif command -v lego >/dev/null; then
  args=(--path /etc/lego --accept-tos --key-type ec256 "${dargs[@]/#-d/--domains}")
  if [ -n "$email" ]; then args+=(--email "$email"); fi
  [ "$staging" -eq 1 ] && args+=(--server https://acme-staging-v02.api.letsencrypt.org/directory)
  if [ -n "$plugin" ]; then args+=(--dns "$plugin")
  elif [ -n "$webroot" ]; then install -d "$webroot/.well-known/acme-challenge"; args+=(--http --http.webroot "$webroot")
  else args+=(--http); fi
  lego "${args[@]}" run
  LEGO_CERT_PATH=/etc/lego/certificates/${domains[0]}.crt LEGO_CERT_KEY_PATH=/etc/lego/certificates/${domains[0]}.key "$hook"
  echo "Renew daily from a timer or cron job with:"
  printf '  lego'; printf ' %q' "${args[@]}"; printf ' renew --days 30 --renew-hook %q\n' "$hook"
else
  echo "none of certbot, acme.sh or lego found; install one of them (e.g. apt install certbot)" >&2
  exit 1
fi

cat <<MSG

Certificate installed in $target. In /etc/supersudoku/config.json set:
  "port": 443,
  "tls": { "enabled": true, "certFile": "$target/fullchain.pem", "keyFile": "$target/privkey.pem",
           "redirectHttpPort": 80, "hstsMaxAge": 31536000${webroot:+, "acmeWebroot": "$webroot"} }
then allow CAP_NET_BIND_SERVICE in supersudoku.service (docs/INSTALL.md) or
keep port 8080 behind a reverse proxy.
MSG
