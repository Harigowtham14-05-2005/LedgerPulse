.PHONY: test coverage typecheck lint build-web run-backend

typecheck:
	npx tsc --noEmit

lint:
	npx tsc --noEmit

test:
	npm test
	cd backend && ./.venv/bin/python -m unittest discover -s tests -v

coverage:
	node --experimental-strip-types --experimental-test-coverage --test src/__tests__/*.test.mjs
	cd backend && ./.venv/bin/python -m unittest discover -s tests -v

build-web:
	npx expo export --platform web

run-backend:
	cd backend && ./.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload
