# SuperSudoku – security

SuperSudoku is a small public web service: a static, embedded browser client
plus one endpoint that accepts writes (top-10 submissions). The hardening
goal is that even a remote code execution bug in the server could not read
other files, reach other hosts, start programs or keep a foothold – and
that the browser side cannot be framed, injected into or abused for
cross-site requests.

```
 layer      mechanism
 browser    strict CSP · frame-ancestors · same-origin score API · no third-party content
 HTTP       timeouts · body limit · rate limit · strict JSON · plausibility checks
 process    Landlock (fs + net) · seccomp · capabilities dropped · no_new_privs · user switch
 service    systemd sandboxing (ProtectSystem=strict, empty CapabilityBoundingSet, SocketBindAllow, …)
 MAC        SELinux supersudoku_t  ·  AppArmor profile supersudoku
 transport  TLS 1.2+/1.3, AEAD + forward secrecy, HSTS, reload on SIGHUP
```

## Threat model

**Assets.** The host the server runs on (and everything else on it), the
integrity of the top-10 lists, and the players' browsers.

**Attackers.**

- Anonymous remote clients on the network. They can send arbitrary HTTP
  requests, any number of them, with any content.
- Malicious web pages that a player visits in the same browser. They may
  try to frame the game (clickjacking), post scores in the player's name
  (CSRF) or inject markup.
- Players who want a better place in the top 10 than they earned. The game
  is played entirely in the browser, so the client is under their control.

**Out of scope.** A local root user, physical access, and denial of service
by volume (put a reverse proxy or the network in front for that – the
server only limits what a single request or client can cost).

**What the server must never do,** even when compromised: read files other
than its configuration, certificates and data directory; write anywhere
but the data directory; execute programs; open outbound connections or new
listening ports; gain privileges.

## Browser

Every response carries:

- `Content-Security-Policy: default-src 'self'; script-src 'self';
  style-src 'self'; img-src 'self' data: blob:; font-src 'self';
  media-src 'self' blob:; connect-src 'self'; worker-src 'self' blob:;
  manifest-src 'self'; object-src 'none'; base-uri 'none';
  form-action 'self'; frame-ancestors <configured>` – no inline scripts or
  styles, no `eval`, nothing loaded from other origins. The client is plain
  ES modules served by the game itself, with no third-party code; music and
  sound effects are synthesized with Web Audio and all artwork (characters,
  scenes, boards, films) is drawn procedurally with Canvas 2D, so there are
  no third-party requests at all;
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`,
  `Cross-Origin-Resource-Policy: same-origin`, a `Permissions-Policy` that
  turns off camera, microphone, geolocation, payment, USB and serial, and
  `X-Permitted-Cross-Domain-Policies: none`;
- `X-Frame-Options: DENY` when `frameAncestors` is `'none'`;
- `Strict-Transport-Security` when TLS is on and `hstsMaxAge` > 0.

`frameAncestors` defaults to `'self'`. The arcade launcher's gateway
rewrites it to the launcher's origin; to embed the game elsewhere list that
origin with `-frame-ancestors`. Values are validated as CSP sources, so the
setting cannot be used to inject other directives.

The client builds its DOM with `textContent` and element APIs (no
`innerHTML` with data), so player names cannot inject markup. Messages to
the arcade launcher are posted only to the launcher's own origin.

## HTTP

- Read-header (5 s), read, write and idle timeouts against slowloris;
  headers are limited to 32 KiB, URL paths to 2 KiB; NUL bytes are
  rejected.
- Static files are served from memory (embedded at build time): only `GET`
  and `HEAD`, no directory listings, no file system access at all for
  static content. Unknown `/api/` paths answer 404 JSON.
- `POST /api/scores`:
  - `Content-Type: application/json` only (a plain HTML form cannot send
    it), `Origin`, when present, must match `Host`, and `Sec-Fetch-Site`,
    when present, must be `same-origin` or `none` – cross-site requests are
    refused;
  - body ≤ `maxBodyBytes` (16 KiB), unknown JSON fields rejected;
  - per-client rate limit, `score-rate` per minute (default 6);
  - names normalised: 1–16 letters, digits, spaces and `-_.`, whitespace
    collapsed; anything else is refused.
- `GET /api/puzzle` is the only endpoint that costs real CPU, so it is
  bounded on every axis: variant and difficulty must be known ids, the seed
  an integer in 0…2⁴⁰; every generation runs under a fixed search budget
  (node counts, not wall-clock, so results stay deterministic) and a 60 s
  deadline; at most `puzzles.maxConcurrent` run at once and identical
  requests share one generation; results are kept in an LRU cache, and
  only *uncached* requests count against the per-client
  `puzzles.perMinute` limit (default 30), so normal play and the
  pre-generated campaign are never throttled.
- `X-Forwarded-For` is ignored unless the peer is in `trustedProxies` (or
  `trustProxyHeaders` is set), and then read from the right, skipping
  trusted hops, so clients cannot choose their own rate-limit key.
- The JSON writer escapes HTML; the scores file is written to a temporary
  file, `fsync`ed and renamed into place (mode 0640), so a crash never
  leaves half a file. A corrupt file is set aside and an empty list
  started.

### Score plausibility

The 40-level campaign is played in the browser, so the server cannot replay
it. It accepts a submission only when it is possible under the game's own
scoring. A submission is

```json
{ "name": "Ann", "score": 3000, "difficulty": "normal",
  "startLevel": 1, "level": 10, "seconds": 900, "wins": 11, "losses": 2 }
```

where `startLevel` is the level the run started at (runs may continue from
a later level; 0 or absent means 1) and `level` is the highest level beaten
in the run (`startLevel - 1` means nothing was beaten). The client scores
each won level `l` as

```
levelScore = max(0, round(mult[d] * ((100 + 20*l) * (boss ? 2 : 1) + 25*heartsLeft
                    + (flawless ? 100 : 0) + timeBonus)) - 20*hints)
timeBonus  = max(0, round(200 * (1 - seconds / parTime)))
```

with `boss` for levels 10, 20, 30 and 40, at most 6 hearts left, the
flawless bonus for a puzzle solved without a single mistake, a time bonus
of at most 200 and 20 points off for every hint. `wins` counts solved
levels and `losses` failed attempts (all hearts lost, the clock or the boss
won). The difficulty
multipliers are

| difficulty | super-easy | easy | normal | hard | super-hard | insane |
|---|---|---|---|---|---|---|
| `mult` | 0.5 | 0.75 | 1 | 1.5 | 2 | 3 |

The server (`internal/scores`) therefore requires:

- a known difficulty, `1 ≤ startLevel ≤ 40`, `startLevel - 1 ≤ level ≤ 40`;
- `wins ≥ level - startLevel + 1` (every level beaten needs a win),
  `0 ≤ losses ≤ 10000`;
- `seconds ≥ 10 × (level - startLevel + 1)` (no level can be won faster)
  and at most 30 days;
- `0 ≤ score ≤ MaxScore(startLevel, level, d)` where

```
levelMax(l) = (100 + 20*l) * (l % 10 == 0 ? 2 : 1) + 25*6 + 100 + 200
MaxScore(startLevel, level, d) = round(mult[d] * sum_{l = startLevel..level} levelMax(l))
```

For example a full run on Normal is worth at most `MaxScore(1, 40,
"normal") = 40 800` points, on Insane `122 400`. `scores.MaxScore` and its
unit test (`internal/scores/scores_test.go`) are the reference
implementation; `GET /api/config` publishes the multipliers
(`scoreMultipliers`) so the client never disagrees with the server.

The ranking is by score, then the highest level reached, then the earlier
date. This bounds what a cheater can claim but cannot prove that a run was
really played – the top 10 is a game feature, not an authenticated record.

## Process sandbox (Linux)

After its listening sockets are open and the scores file is loaded, the
server confines itself (`internal/sandbox`, shared with the arcade
launcher and its sibling games):

1. **User switch** – started as root, it switches to `supersudoku`
   (`-user`, `-group`), clears supplementary groups, and verifies that
   root cannot be regained. Without root the step is skipped.
2. **No core dumps** – `RLIMIT_CORE=0` and `PR_SET_DUMPABLE=0` (no ptrace
   attach by other processes of the same user either).
3. **no_new_privs** – set on every thread; executing a setuid binary can
   never gain privileges (and it is required for Landlock and seccomp).
4. **Landlock** (ABI 1–7, whatever the kernel supports):
   - files: read-only access to the certificate directories and the ACME
     webroot, read-write access to the data directory, **nothing else** –
     no `/etc`, `/home`, `/proc` of other processes, and no execute right
     anywhere;
   - network (ABI ≥ 4): no TCP `bind` or `connect` at all – the already
     open listeners keep working, but no new port can be opened and no
     outbound connection made;
   - scopes (ABI ≥ 6): no abstract UNIX sockets and no signals to
     processes outside the sandbox.
5. **Capabilities** – all dropped from the effective, permitted,
   inheritable, ambient and (when possible) bounding sets, including
   `CAP_NET_BIND_SERVICE` once ports 80/443 are bound.
6. **seccomp** – a BPF filter applied to all threads (TSYNC). Foreign
   architectures are killed, the x32 ABI is refused, `clone3` reports
   `ENOSYS` (so the runtime falls back to `clone`), and the following fail
   with `EPERM`: `execve`/`execveat`, `ptrace`, `process_vm_*`, `kcmp`,
   `pidfd_getfd`, module loading, `kexec`, `reboot`, `mount` and the new
   mount API, `chroot`, `pivot_root`, `unshare`, `setns`, `bpf`,
   `perf_event_open`, `userfaultfd`, the keyring, `io_uring`,
   `open_by_handle_at`, `acct`, `quotactl`, `swapon/off`, `syslog`, NUMA
   memory policy calls, clock and host name changes, every identity change
   (`set*uid`, `set*gid`, `setgroups`, `capset`, `personality`) and further
   Landlock changes.

Mechanisms the kernel lacks are skipped with a warning; with
`-sandbox-strict` the server refuses to start instead. The log shows what
was applied:

```
msg="sandbox applied" userSwitched=true noNewPrivs=true landlockABI=7 capsDropped=true seccomp=true
```

The binary is built with `CGO_ENABLED=0` (static, no libc), which the
sandbox needs to apply Landlock and the per-thread attributes to every
thread (`syscall.AllThreadsSyscall`). Individual layers can be switched off
for debugging with `-landlock=false`, `-seccomp=false`,
`-sandbox-drop-caps=false`, or all of them with `-sandbox=false`.

## systemd

`deploy/systemd/supersudoku.service` adds an outer layer that is in place
before the first instruction of the server runs (check it with
`systemd-analyze security supersudoku.service`):

- dedicated user `supersudoku`, `StateDirectory=supersudoku` (0700),
  `ConfigurationDirectory`, `UMask=0077`;
- `CapabilityBoundingSet=` and `AmbientCapabilities=` empty,
  `NoNewPrivileges=yes`, `SecureBits=noroot-locked`. Only to bind a port
  below 1024 directly, `CAP_NET_BIND_SERVICE` is added to both (see
  [INSTALL.md](INSTALL.md#ports-80-and-443)); the server drops it right
  after binding;
- `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp`,
  `PrivateDevices`, `DevicePolicy=closed`, `ProtectProc=invisible`,
  `ProcSubset=pid`, `ReadWritePaths` only for the state directory,
  `InaccessiblePaths` for `/root`, `/boot`, `/media`, `/mnt`, `/srv`,
  `/opt`, `NoExecPaths=/` with `ExecPaths` only for the binary;
- `ProtectKernelTunables`, `ProtectKernelModules`, `ProtectKernelLogs`,
  `ProtectControlGroups`, `ProtectClock`, `ProtectHostname`,
  `LockPersonality`, `MemoryDenyWriteExecute`, `RestrictRealtime`,
  `RestrictSUIDSGID`, `RemoveIPC`, `KeyringMode=private`, `PrivateUsers`,
  `PrivateIPC`, `RestrictNamespaces=yes`;
- `RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX`, `SocketBindDeny=any`
  with `SocketBindAllow` only for the configured ports, and commented
  `IPAddressDeny=`/`IPAddressAllow=` examples to restrict who may connect;
- `SystemCallFilter=@system-service` minus `@privileged @resources @mount
  @debug @cpu-emulation @obsolete @raw-io @reboot @swap @module @clock`
  (re-allowing only `capset prctl seccomp landlock_*`, which the built-in
  sandbox needs to confine itself further), `SystemCallArchitectures=native`,
  `SystemCallErrorNumber=EPERM`;
- resource limits: `MemoryMax=512M`, `MemoryHigh`, `TasksMax=128`,
  `CPUQuota=200%`, `LimitNOFILE=8192`, `LimitCORE=0`;
- `ExecStartPre` validates the configuration (`-check-config`) before
  every start; `ExecReload` sends `SIGHUP` (certificate reload).

## SELinux

`deploy/selinux/supersudoku.te` defines the domain `supersudoku_t`, entered
from `init_t` through `supersudoku_exec_t`, with file types
`supersudoku_etc_t` (configuration), `supersudoku_cert_t` (`/etc/supersudoku/tls`),
`supersudoku_var_lib_t` (scores) and the port type `supersudoku_port_t`. The
domain may bind `supersudoku_port_t` and the HTTP ports, read its
configuration and certificates (and Let's Encrypt `cert_t`) and manage
only `supersudoku_var_lib_t`. It has no execute permission on any file, no
`name_connect`, and a `neverallow` keeps the configuration read-only.

```bash
sudo deploy/selinux/build.sh 8080
```

```bash
ps -eZ | grep supersudoku_t
```

## AppArmor

`deploy/apparmor/usr.local.bin.supersudoku` allows the configuration and
certificates read-only, the state directory read-write, TCP and UNIX
datagram sockets, and denies executing anything, `ptrace`, mounts and
writes to the configuration or kernel tunables. `scripts/install.sh`
loads it when AppArmor is active and SELinux is not.

## TLS

- TLS 1.2 minimum (`-tls-min-version 1.3` for 1.3 only); for TLS 1.2 only
  ECDHE key exchange with AES-GCM or ChaCha20-Poly1305 (forward secrecy,
  AEAD). HTTP/2 is negotiated through ALPN.
- `SIGHUP` (`systemctl reload supersudoku`) re-reads certificate and key
  without dropping connections; a broken new pair is logged and the old one
  kept. The `supersudoku-certs-reload.path` unit and the Let's Encrypt deploy
  hook trigger it automatically.
- The optional HTTP listener (`-http-redirect-port`) only redirects to
  HTTPS and serves ACME `http-01` challenge files (no directory listings);
  it validates the `Host` header before building the redirect.
- `scripts/gen-selfsigned.sh` creates a private CA plus a server
  certificate with proper SANs, `serverAuth` EKU and a ≤ 397 day lifetime;
  keys are created with `umask 077` and replaced atomically.

## Reporting

Please report vulnerabilities privately to the repository owner (GitHub
security advisories) rather than in a public issue.
