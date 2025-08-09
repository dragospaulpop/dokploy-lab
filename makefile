# Makefile for Full-Stack Hono + React File Manager App

DOCKER_COMPOSE = docker compose -f docker-compose.dev.yml
FRONTEND_URL = http://localhost:5173

.PHONY: dev stop logs backend frontend db minio test

dev:
	@echo "🚀 Starting development environment..."
	$(DOCKER_COMPOSE) up --build -d
	@echo "⏳ Waiting for services to be healthy..."
	@$(DOCKER_COMPOSE) ps
	@echo "🔍 Checking Postgres health..."
	@until [ "$$(docker inspect --format='{{json .State.Health.Status}}' dev-postgres)" = "\"healthy\"" ]; do \
		echo "Postgres not ready yet..."; \
		sleep 2; \
	done
	@echo "🔍 Checking MinIO health..."
	@until [ "$$(docker inspect --format='{{json .State.Health.Status}}' dev-minio)" = "\"healthy\"" ]; do \
		echo "MinIO not ready yet..."; \
		sleep 2; \
	done
	@echo "✅ All services are healthy!"
	@echo "🌐 Opening frontend: $(FRONTEND_URL)"
	@if command -v wslview >/dev/null 2>&1; then \
		wslview $(FRONTEND_URL); \
	elif command -v xdg-open >/dev/null 2>&1; then \
		xdg-open $(FRONTEND_URL); \
	elif command -v open >/dev/null 2>&1; then \
		open $(FRONTEND_URL); \
	else \
		echo "Please open $(FRONTEND_URL) manually."; \
	fi

stop:
	@echo "🛑 Stopping development environment..."
	$(DOCKER_COMPOSE) down

logs:
	$(DOCKER_COMPOSE) logs -f

backend:
	@echo "🐙 Attaching to backend container..."
	docker exec -it dev-backend sh

frontend:
	@echo "🐙 Attaching to frontend container..."
	docker exec -it dev-frontend sh

db:
	@echo "🐙 Attaching to Postgres container..."
	docker exec -it dev-postgres sh

minio:
	@echo "🐙 Attaching to MinIO container..."
	docker exec -it dev-minio sh

test:
	@echo "🧪 Running backend tests..."
	docker exec -it dev-backend bun test || true
	@echo "🧪 Running frontend tests..."
	docker exec -it dev-frontend bun test || true
	@echo "✅ All tests completed."