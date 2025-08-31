#!/bin/bash

# Usage:
#   ./start.sh              # resume/start stack (preserve existing data)
#   ./start.sh --clean      # stop + destroy previous lab, then fresh start
#   ./start.sh -h|--help

STACK_NAME="dokploy-lab"
COMPOSE_FILE="docker-compose.yml"
NETWORK_NAME="${STACK_NAME}_dokploy_net"
KEY_FILE="dokploy_key"
CLEAN="false"

FAKE_VPS_SERVERS=("app-server" "db-server" "storage-server" "monitor-server" "log-server")

function usage {
    echo "Usage: $0 [--clean]"
    exit 0
}

# Parse args
for arg in "$@"; do
    case "$arg" in
        -h|--help) usage ;;
        -c|--clean) CLEAN="true" ;;
        *) echo "Unknown argument: $arg"; usage ;;
    esac
done

# 0) Ensure Swarm is active
docker info | grep -q "Swarm: active" || docker swarm init

if [ "$CLEAN" = "true" ]; then
    echo "--clean specified: stopping and destroying previous lab..."
    "$(dirname "$0")/stop.sh" --destroy || true
fi

# 1) Ensure SSH keypair exists (generate only if missing)
if [ ! -f "$KEY_FILE" ] || [ ! -f "$KEY_FILE.pub" ]; then
    echo "Generating SSH keypair for Dokploy..."
    rm -f "$KEY_FILE" "$KEY_FILE.pub" 2>/dev/null || true
    ssh-keygen -t ed25519 -f "$KEY_FILE" -N "" -q
fi
PUB_KEY=$(cat "$KEY_FILE.pub")

# 2) Build/update fake VPS image with current public key
echo "Building fake-vps-agent image with injected public key..."
docker build \
  --build-arg DOKPLOY_PUBLIC_KEY="$PUB_KEY" \
  -t fake-vps-agent:latest \
  -f Dockerfile.agent .

# 3) Deploy/Update stack
echo "Deploying stack: $STACK_NAME"
docker stack deploy -c "$COMPOSE_FILE" "$STACK_NAME"

# 4) Wait for overlay network to be available (best-effort)
for i in {1..15}; do
    if docker network ls --filter name="^${NETWORK_NAME}$" --quiet | grep -q .; then
        break
    fi
    sleep 2
done

# 5) Wait for SSH availability on all fake VPS servers (best-effort)
echo "Waiting for SSH on fake VPS servers..."
sleep 10
for SERVER in "${FAKE_VPS_SERVERS[@]}"; do
    echo "Waiting for SSH on $SERVER..."
    for attempt in {1..10}; do
        CONTAINER_ID=$(docker ps --filter "name=${STACK_NAME}_${SERVER}" --format "{{.ID}}")
        if [ -n "$CONTAINER_ID" ]; then
            if docker exec "$CONTAINER_ID" sh -c "nc -z localhost 22" 2>/dev/null; then
                echo "SSH is up on $SERVER"
                break
            fi
        fi
        sleep 2
    done
done

# 6) Final instructions
echo
echo "=== Stack is up! ==="
echo "1. Go to Dokploy UI (http://localhost:8000) → SSH Keys → Add SSH Key"
echo "2. Paste the PRIVATE key from $KEY_FILE"
echo "3. Add your servers in Remote Servers using the table below:"
echo
printf "%-15s %-25s %-6s %-10s %-15s\n" "Server Name" "IP Address" "Port" "Username" "SSH Key"
printf "%-15s %-25s %-6s %-10s %-15s\n" "-----------" "----------" "----" "--------" "-------"

PORT_BASE=2221
for SERVER in "${FAKE_VPS_SERVERS[@]}"; do
    printf "%-15s %-25s %-6s %-10s %-15s\n" \
        "$SERVER" "host.docker.internal" "$PORT_BASE" "root" "dokploy-key"
    ((PORT_BASE++))
done
echo
echo "Tip: Use 'host.docker.internal' for IP when adding in Dokploy (works from inside containers)."


