#!/bin/bash

STACK_NAME="dokploy-lab"
COMPOSE_FILE="docker-compose.yml"
NETWORK_NAME="${STACK_NAME}_dokploy_net"
FAKE_VPS_SERVERS=("app-server" "db-server" "storage-server" "monitor-server" "log-server")

# === 1. Generate SSH keypair for Dokploy ===
KEY_FILE="dokploy_key"
rm -f "$KEY_FILE" "$KEY_FILE.pub"
ssh-keygen -t ed25519 -f "$KEY_FILE" -N "" -q
PUB_KEY=$(cat "$KEY_FILE.pub")
echo "=== Generated new SSH keypair for Dokploy ==="
echo "Private key saved to: $KEY_FILE"
echo "Public key saved to:  $KEY_FILE.pub"
echo
echo "=== COPY THIS PRIVATE KEY INTO DOKPLOY UI AFTER STACK IS UP ==="
cat "$KEY_FILE"
echo "=============================================================="

# === 2. Remove old stack ===
docker stack rm "$STACK_NAME" 2>/dev/null || true

# Wait for network removal
for i in {1..15}; do
    if ! docker network ls --filter name="^${NETWORK_NAME}$" --quiet | grep -q .; then
        break
    fi
    sleep 2
done
docker network rm "$NETWORK_NAME" 2>/dev/null || true

# Remove all volumes except Dokploy's app data (we want a full nuke here)
docker volume prune -f

# === 3. Ensure Swarm is active ===
docker info | grep -q "Swarm: active" || docker swarm init

# === 4. Build fake VPS image with public key injected ===
docker build \
  --build-arg DOKPLOY_PUBLIC_KEY="$PUB_KEY" \
  -t fake-vps-agent:latest \
  -f Dockerfile.agent .

# === 5. Deploy stack ===
docker stack deploy -c "$COMPOSE_FILE" "$STACK_NAME"

# === 6. Wait for SSH availability ===
sleep 20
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

# === 7. Show final instructions ===
echo
echo "=== Stack is up! ==="
echo "1. Go to Dokploy UI → SSH Keys → Add SSH Key"
echo "2. Paste the PRIVATE key shown above"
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