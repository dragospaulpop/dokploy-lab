#!/bin/bash

# Usage:
#   ./stop.sh                # stop the stack only
#   ./stop.sh -d             # stop + destroy (networks, volumes, images, keys, build cache)
#   ./stop.sh --destroy
#   ./stop.sh --nuke
#   ./stop.sh --wipe
#   ./stop.sh -h | --help

STACK_NAME="dokploy-lab"
COMPOSE_FILE="docker-compose.yml"
NETWORK_BASE="dokploy_net"
NETWORK_NAME="${STACK_NAME}_${NETWORK_BASE}"
DESTROY="false"

# Volumes declared in compose (will also exist as ${STACK_NAME}_<name> under swarm)
VOLUMES=(
    "dokploy_data"
    "dokploy_postgres_data"
    "dokploy_redis_data"
    "app_server_docker"
    "db_server_docker"
    "storage_server_docker"
    "monitor_server_docker"
    "log_server_docker"
)

# Images used by the lab
IMAGES=(
    "fake-vps-agent:latest"
    "dokploy/dokploy:latest"
    "postgres:16-alpine"
    "redis:7-alpine"
)

function usage {
    echo "Usage: $0 [--destroy|-d|--nuke|--wipe]"
    exit 0
}

# Parse args
for arg in "$@"; do
    case "$arg" in
        -h|--help) usage ;;
        -d|--destroy|--nuke|--wipe) DESTROY="true" ;;
        *) echo "Unknown argument: $arg"; usage ;;
    esac
done

echo "Stopping stack: $STACK_NAME"
docker stack rm "$STACK_NAME" 2>/dev/null || true

# Wait for services to go away
echo "Waiting for services to terminate..."
for i in {1..30}; do
    if ! docker service ls --format '{{.Name}}' | grep -q "^${STACK_NAME}_"; then
        break
    fi
    sleep 2
done

# Best-effort: remove any leftover containers with this stack name
echo "Ensuring no leftover containers..."
for i in {1..15}; do
    LEFTOVER=$(docker ps -a --filter "name=^${STACK_NAME}_" -q)
    if [ -z "$LEFTOVER" ]; then
        break
    fi
    docker rm -f $LEFTOVER >/dev/null 2>&1 || true
    sleep 2
done

# Try to remove overlay networks with this stack prefix
echo "Cleaning up networks with prefix ${STACK_NAME}_..."
docker network ls --format '{{.Name}}' | grep "^${STACK_NAME}_" | xargs -r docker network rm >/dev/null 2>&1 || true

# Also attempt specifically known names
docker network rm "$NETWORK_NAME" >/dev/null 2>&1 || true
docker network rm "$NETWORK_BASE" >/dev/null 2>&1 || true

if [ "$DESTROY" = "true" ]; then
    echo "Destroy flag detected: removing volumes, images, and keys..."

    # Remove volumes (both plain and stack-prefixed names)
    for vol in "${VOLUMES[@]}"; do
        for candidate in "$vol" "${STACK_NAME}_$vol"; do
            if docker volume inspect "$candidate" >/dev/null 2>&1; then
                echo "Removing volume: $candidate"
                docker volume rm -f "$candidate" >/dev/null 2>&1 || true
            fi
        done
    done

    # Remove images
    for img in "${IMAGES[@]}"; do
        if docker image ls --format '{{.Repository}}:{{.Tag}}' | grep -qx "$img"; then
            echo "Removing image: $img"
            docker image rm -f "$img" >/dev/null 2>&1 || true
        fi
    done

    # Remove any dangling networks left with stack prefix (retry)
    docker network ls --format '{{.Name}}' | grep "^${STACK_NAME}_" | xargs -r docker network rm >/dev/null 2>&1 || true

    # Remove swarm configs/secrets created by this stack (none in compose, but safe to try)
    docker secret ls --format '{{.Name}}' | grep "^${STACK_NAME}_" | xargs -r docker secret rm >/dev/null 2>&1 || true
    docker config ls --format '{{.Name}}' | grep "^${STACK_NAME}_" | xargs -r docker config rm >/dev/null 2>&1 || true

    # Remove generated SSH keys
    if [ -f "dokploy_key" ] || [ -f "dokploy_key.pub" ]; then
        echo "Removing generated SSH keys..."
        rm -f "dokploy_key" "dokploy_key.pub" || true
    fi

    # Aggressively prune dangling resources and build cache to leave no trace
    echo "Pruning unused images and build cache..."
    docker image prune -af >/dev/null 2>&1 || true
    docker builder prune -af >/dev/null 2>&1 || true

    echo "Destruction complete."
else
    echo "Stack stopped. Persistent data and images preserved. Use --destroy to wipe."
fi

echo "Done."