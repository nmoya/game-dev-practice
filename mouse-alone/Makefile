.PHONY: setup dev preview build test lint check
setup:
	npm ci

dev preview build test lint:
	npm run $@

check: lint test build
