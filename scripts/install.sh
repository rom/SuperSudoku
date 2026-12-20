#!/usr/bin/env bash
# Installs SuperSudoku as a hardened systemd service.
#
# Usage: sudo scripts/install.sh [-b BINARY] [-p PORT]
#        sudo scripts/install.sh --uninstall
#   -b BINARY  server binary          (default: ./bin/supersudoku, see 'make build')
#   -p PORT    port for a new config  (default: 8080)
#
# What it does:
#   * creates the system user "supersudoku"
#   * installs the binary to /usr/local/bin/supersudoku (root owned)
#   * creates /etc/supersudoku/config.json (if absent) with
#     dataDir=/var/lib/supersudoku
#   * installs deploy/systemd/* (service + certificate reload path unit)
#   * loads the SELinux module (SELinux enabled and devel files present) or
#     the AppArmor profile (AppArmor enabled)
#   * enables and starts supersudoku.service
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
[ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
units=(supersudoku.service supersudoku-certs-reload.path supersudoku-certs-reload.service)

if [ "${1:-}" = "--uninstall" ]; then
  systemctl disable --now supersudoku.service supersudoku-certs-reload.path 2>/dev/null || true
  for u in "${units[@]}"; do rm -f "/etc/systemd/system/$u"; done
  systemctl daemon-reload
  rm -f /usr/local/bin/supersudoku
  if [ -d /usr/local/share/doc/supersudoku ]; then rm -r /usr/local/share/doc/supersudoku; fi
  command -v semodule >/dev/null && semodule -r supersudoku 2>/dev/null || true
  if [ -f /etc/apparmor.d/usr.local.bin.supersudoku ]; then
    apparmor_parser -R /etc/apparmor.d/usr.local.bin.supersudoku 2>/dev/null || true
    rm -f /etc/apparmor.d/usr.local.bin.supersudoku
  fi
  echo "Uninstalled. Configuration (/etc/supersudoku) and scores (/var/lib/supersudoku) were kept."
  exit 0
fi

bin=$root/bin/supersudoku port=8080
while getopts "b:p:h" o; do
  case "$o" in
    b) bin=$OPTARG ;;
    p) port=$OPTARG ;;
    *) sed -n '2,17p' "$0"; exit 1 ;;
  esac
done
[ -x "$bin" ] || { echo "binary $bin not found; run 'make build' first" >&2; exit 1; }
[[ "$port" =~ ^[0-9]+$ ]] && [ "$port" -ge 1 ] && [ "$port" -le 65535 ] || { echo "invalid port" >&2; exit 1; }

if ! id supersudoku >/dev/null 2>&1; then
  useradd --system --user-group --no-create-home --home-dir /var/lib/supersudoku \
    --shell "$(command -v nologin || echo /bin/false)" --comment "SuperSudoku server" supersudoku
  echo "created system user supersudoku"
fi

install -o root -g root -m 0755 "$bin" /usr/local/bin/supersudoku.new
mv -f /usr/local/bin/supersudoku.new /usr/local/bin/supersudoku

install -d -o root -g root -m 0755 /usr/local/share/doc/supersudoku
install -m 0644 "$root"/docs/*.md /usr/local/share/doc/supersudoku/

install -d -o root -g supersudoku -m 0750 /etc/supersudoku
install -d -o root -g supersudoku -m 0750 /etc/supersudoku/tls
install -d -o supersudoku -g supersudoku -m 0700 /var/lib/supersudoku
for f in /etc/supersudoku/tls/*.pem; do [ -e "$f" ] && chown root:supersudoku "$f" && chmod 0640 "$f"; done
if [ ! -f /etc/supersudoku/config.json ]; then
  sed -e 's#"dataDir": "data",#"dataDir": "/var/lib/supersudoku",#' \
      -e "s#\"port\": 8080,#\"port\": $port,#" \
      "$root/configs/supersudoku.json" > /etc/supersudoku/config.json
  chown root:supersudoku /etc/supersudoku/config.json
  chmod 0640 /etc/supersudoku/config.json
  echo "created /etc/supersudoku/config.json"
fi
setpriv=()
command -v setpriv >/dev/null && setpriv=(setpriv --reuid=supersudoku --regid=supersudoku --init-groups --)
"${setpriv[@]}" /usr/local/bin/supersudoku -config /etc/supersudoku/config.json -check-config

for u in "${units[@]}"; do install -m 0644 "$root/deploy/systemd/$u" "/etc/systemd/system/$u"; done
if [ "$port" != 8080 ]; then
  sed -i "s/^SocketBindAllow=tcp:8080$/SocketBindAllow=tcp:$port/" /etc/systemd/system/supersudoku.service
fi

if command -v selinuxenabled >/dev/null && selinuxenabled; then
  if [ -f /usr/share/selinux/devel/Makefile ]; then
    "$root/deploy/selinux/build.sh" "$port"
  else
    echo "SELinux is enabled but selinux-policy-devel is missing; SuperSudoku runs unconfined by SELinux." >&2
  fi
elif [ -d /sys/kernel/security/apparmor ] && command -v apparmor_parser >/dev/null; then
  install -m 0644 "$root/deploy/apparmor/usr.local.bin.supersudoku" /etc/apparmor.d/usr.local.bin.supersudoku
  apparmor_parser -r /etc/apparmor.d/usr.local.bin.supersudoku
  echo "AppArmor profile loaded (supersudoku)"
fi

systemctl daemon-reload
systemctl enable supersudoku.service
systemctl restart supersudoku.service
[ -f /etc/supersudoku/tls/fullchain.pem ] && systemctl enable --now supersudoku-certs-reload.path || true
systemctl --no-pager status supersudoku.service | head -5 || true
cat <<MSG

Installed. Next steps:
  * edit /etc/supersudoku/config.json (port, TLS, defaults) and: systemctl restart supersudoku
  * security exposure report: systemd-analyze security supersudoku.service
  * logs: journalctl -u supersudoku -f
MSG
