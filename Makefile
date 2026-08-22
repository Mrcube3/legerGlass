.PHONY: dev build contract deploy-log lint typecheck

dev:
	npm run dev

build:
	npm run build

typecheck:
	npm run typecheck

lint:
	npm run lint

contract:
	cd contracts && scarb build

# Deploy the disclosure-log contract to mainnet (requires sncast + funded account).
deploy-log: contract
	./scripts/deploy_log.sh
