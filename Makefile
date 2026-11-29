.PHONY: dev agent tunnel build test lint agent-test mobile-install mobile-lint mobile-test mobile-check mobile-start

# Backend: the one Go binary. PKGS keeps Go tools out of mobile/node_modules.
PKGS = ./cmd/... ./internal/... ./migrations/...
dev:
	go run ./cmd/saathi

# The voice agent: Exotel audio in, OpenAI Realtime, audio out.
# The agent runs in its own virtual environment, backend/.venv.
backend/.venv: backend/requirements.txt
	python3 -m venv backend/.venv
	backend/.venv/bin/pip install -q -r backend/requirements.txt
	touch backend/.venv

agent: backend/.venv
	backend/.venv/bin/python backend/agent.py

agent-test:
	python3 -m unittest discover -s backend -p "test_*.py"

# A public URL for Exotel to reach the voice agent. Use the address it
# prints as wss://<host>/ws in the Exotel Voicebot applet.
tunnel:
	cloudflared tunnel --url http://localhost:7860

build:
	go build -o bin/saathi ./cmd/saathi

test:
	go test $(PKGS)

lint:
	go vet $(PKGS) && golangci-lint run $(PKGS)

mobile-install:
	cd mobile && npm ci

mobile-lint:
	cd mobile && npx expo lint && npx prettier --check . && npx tsc --noEmit

mobile-test:
	cd mobile && npx jest

mobile-check: mobile-lint mobile-test

# Starts the dev server and prints a QR code to open in Expo Go.
mobile-start:
	cd mobile && npx expo start
