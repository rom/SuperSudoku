# SuperSudoku build helpers.
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)
BIN     := bin/supersudoku
GOFLAGS := -trimpath -buildvcs=false
LDFLAGS := -s -w -X main.version=$(VERSION)

# CGO must be off: the sandbox uses syscall.AllThreadsSyscall, which only
# exists in cgo-free binaries. The result is a fully static executable.
export CGO_ENABLED=0

.PHONY: all build test test-go test-js vet run demo certs install uninstall dist screenshots clean

all: build

# The whole web client (web/) is embedded into the binary.
build:
	go build $(GOFLAGS) -ldflags '$(LDFLAGS)' -o $(BIN) ./cmd/supersudoku

test: vet test-go test-js

test-go:
	go test ./...

# client tests (Node 20+), when present
test-js:
	@if [ -d web/test ] && ls web/test/*.test.mjs >/dev/null 2>&1; then \
	  node --test web/test/*.test.mjs; \
	else echo "no web/test/*.test.mjs, skipping JavaScript tests"; fi

vet:
	go vet ./...
	GOOS=darwin GOARCH=arm64 go vet ./...
	GOOS=linux GOARCH=arm64 go vet ./...

# make run PORT=9000
PORT ?= 8080
run: build
	$(BIN) -config configs/supersudoku.json -data-dir data -port $(PORT) -sandbox=false -log-level debug

# attract mode: the computer solves puzzles on its own, no intro
demo: build
	$(BIN) -config configs/supersudoku.json -data-dir data -port $(PORT) -sandbox=false -demo -skip-intro

# self-signed CA + certificate in tls/supersudoku
certs:
	scripts/gen-selfsigned.sh -o tls/supersudoku

install: build
	sudo scripts/install.sh -b $(BIN)

uninstall:
	sudo scripts/install.sh --uninstall

# README screenshots (needs Node and Playwright with Chromium)
screenshots: build
	node scripts/screenshots.mjs

# static release binaries
dist:
	@mkdir -p dist
	for t in linux/amd64 linux/arm64 darwin/arm64 windows/amd64; do \
	  os=$${t%/*}; arch=$${t#*/}; ext=; [ $$os = windows ] && ext=.exe; \
	  GOOS=$$os GOARCH=$$arch go build $(GOFLAGS) -ldflags '$(LDFLAGS)' -o dist/supersudoku-$$os-$$arch$$ext ./cmd/supersudoku || exit 1; \
	done
	cd dist && sha256sum supersudoku-* > SHA256SUMS

clean:
	go clean
	rm -rf $(BIN) dist
