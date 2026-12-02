.DEFAULT_GOAL := help

.PHONY: help \
	install install-backend install-frontend \
	dev-backend dev-frontend \
	test test-backend test-backend-unit test-backend-api test-frontend typecheck \
	up down logs ps clean

help: ## Show available make targets
	@awk 'BEGIN {FS = ":.*## "; printf "\nUsage:\n  make <target>\n\nTargets:\n"} /^[a-zA-Z0-9_-]+:.*## / {printf "  %-20s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@echo ""

# --- Setup ---

install: install-backend install-frontend ## Install backend and frontend dependencies

install-backend: ## Sync Python 3.14 backend dependencies with uv
	uv --directory backend sync

install-frontend: ## Install frontend npm dependencies (once frontend exists)
	@if [ -f frontend/package.json ]; then \
		npm --prefix frontend install; \
	else \
		echo "frontend/ not created yet — skipping."; \
	fi

# --- Local Development ---

dev-backend: ## Run FastAPI backend locally with auto-reload (port 8000)
	uv --directory backend run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

dev-frontend: ## Run Vite frontend dev server locally (port 5173)
	npm --prefix frontend run dev

# --- Testing & Type Checking ---

test: test-backend test-frontend ## Run all backend and frontend tests

test-backend: ## Run all backend tests (pytest)
	uv --directory backend run --no-sync pytest -v

test-backend-unit: ## Run only backend unit tests (models & JSON repository)
	uv --directory backend run --no-sync pytest -v -m unit

test-backend-api: ## Run only backend HTTP API tests
	uv --directory backend run --no-sync pytest -v -m api

test-frontend: ## Run frontend unit tests (Vitest)
	@if [ -f frontend/package.json ]; then \
		npm --prefix frontend run test; \
	else \
		echo "frontend/ not created yet — skipping frontend tests."; \
	fi

typecheck: ## Run TypeScript type check on frontend
	npm --prefix frontend run typecheck

# --- Docker Compose ---

up: ## Build and start all containers in the background (port 8080)
	docker compose up --build -d

down: ## Stop and remove containers
	docker compose down

logs: ## Follow container logs
	docker compose logs -f

ps: ## Show container status
	docker compose ps

# --- Cleanup ---

clean: ## Remove test/build caches
	rm -rf backend/.pytest_cache backend/.ruff_cache frontend/dist
	find backend -type d -name "__pycache__" -exec rm -rf {} +
