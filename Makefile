.PHONY: start check-formatting format build build-and-run typecheck lint lint-fix check fix server server-test

start:
	pnpm dev

check-formatting:
	pnpm format:nofix

format:
	pnpm format

build:
	pnpm build

build-and-run:
	pnpm build && pnpm preview

typecheck:
	pnpm typecheck

lint:
	pnpm lint

lint-fix:
	pnpm lint:fix

check: check-formatting lint typecheck

fix: format lint-fix

server:
	cd server && go run .

server-test:
	cd server && go test ./...
