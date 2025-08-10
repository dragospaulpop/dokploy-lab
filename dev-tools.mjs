#!/usr/bin/env bun

import { $ } from "bun";
import open from "open";

const DEV_COMPOSE = ["docker", "compose", "-f", "docker-compose.dev.yml"];
const LAB_COMPOSE = [
  "docker",
  "stack",
  "deploy",
  "-c",
  "docker-compose.lab.yml",
  "dokploy-lab",
];
const LAB_REMOVE = ["docker", "stack", "rm", "dokploy-lab"];
const FRONTEND_URL = "http://localhost:5173";
const LAB_UI_URL = "http://localhost:8000";

const FAKE_VPS_SERVERS = [
  { name: "app-server", port: 2221 },
  { name: "db-server", port: 2222 },
  { name: "storage-server", port: 2223 },
  { name: "monitor-server", port: 2224 },
  { name: "log-server", port: 2225 },
];

async function waitForHealthy(containerName) {
  console.log(`🔍 Checking ${containerName} health...`);
  while (true) {
    try {
      const status =
        await $`docker inspect --format='{{json .State.Health.Status}}' ${containerName}`.text();
      if (status.trim() === `"healthy"`) {
        console.log(`✅ ${containerName} is healthy!`);
        break;
      }
    } catch {
      // ignore until container exists
    }
    console.log(`${containerName} not ready yet...`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}

async function waitForService(serviceName) {
  console.log(`🔍 Waiting for service ${serviceName} to be running...`);
  while (true) {
    try {
      const state =
        await $`docker service ps ${serviceName} --no-trunc --format '{{.CurrentState}}'`.text();
      if (state.includes("Running")) {
        console.log(`✅ Service ${serviceName} is running!`);
        break;
      }
    } catch {
      // ignore until service exists
    }
    console.log(`Service ${serviceName} not ready yet...`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}

async function waitForSSH(containerName) {
  console.log(`🔍 Waiting for SSH on ${containerName}...`);
  while (true) {
    try {
      const result =
        await $`docker exec ${containerName} sh -c "nc -z localhost 22"`.nothrow();
      if (result.exitCode === 0) {
        console.log(`✅ SSH is up on ${containerName}`);
        break;
      }
    } catch {
      // ignore until container exists
    }
    console.log(`SSH not ready on ${containerName}, retrying...`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}

//
// DEV COMMANDS
//
async function devUp() {
  console.log("🚀 Starting DEV environment...");
  await $`${DEV_COMPOSE} up --build -d`;
  await $`${DEV_COMPOSE} ps`;

  await waitForHealthy("dev-postgres");
  await waitForHealthy("dev-minio");

  console.log("🌐 Opening frontend:", FRONTEND_URL);
  await open(FRONTEND_URL);
}

async function devDown() {
  console.log("🛑 Stopping DEV environment...");
  await $`${DEV_COMPOSE} down`;
}

async function devLogs() {
  await $`${DEV_COMPOSE} logs -f`;
}

async function devTest() {
  console.log("🧪 Running backend tests...");
  await $`docker exec -it dev-backend bun test`.nothrow();
  console.log("🧪 Running frontend tests...");
  await $`docker exec -it dev-frontend bun test`.nothrow();
  console.log("✅ All tests completed.");
}

//
// LAB COMMANDS
//
async function labUp() {
  console.log("🚀 Deploying LAB stack...");
  await $`${LAB_COMPOSE}`;

  // Wait for Dokploy service to be running
  await waitForService("dokploy-lab_dokploy");

  // Optional: wait for Dokploy container health if it has a healthcheck
  try {
    const dokployContainer = (
      await $`docker ps --filter "name=dokploy-lab_dokploy" --format "{{.ID}}"`.text()
    ).trim();
    if (dokployContainer) {
      await waitForHealthy(dokployContainer);
    }
  } catch {
    console.log("⚠️ Could not check Dokploy container health — continuing...");
  }

  // Wait for SSH readiness on all fake VPS containers
  for (const server of FAKE_VPS_SERVERS) {
    try {
      const containerId = (
        await $`docker ps --filter "name=dokploy-lab_${server.name}" --format "{{.ID}}"`.text()
      ).trim();
      if (containerId) {
        await waitForSSH(containerId);
      } else {
        console.log(`⚠️ Could not find container for ${server.name}`);
      }
    } catch {
      console.log(`⚠️ Error checking SSH for ${server.name}`);
    }
  }

  // Print ready-to-paste table for Dokploy
  console.log("\n📋 Add these servers in Dokploy:");
  console.log("------------------------------------------------------------");
  console.log("Name              Host                  Port   User   Pass/Key");
  console.log("------------------------------------------------------------");
  for (const server of FAKE_VPS_SERVERS) {
    console.log(
      `${server.name.padEnd(17)} host.docker.internal   ${String(server.port).padEnd(6)} root   password`,
    );
  }
  console.log("------------------------------------------------------------");
  console.log("💡 Use 'host.docker.internal' for IP when adding in Dokploy.");
  console.log("💡 SSH Key: Use the one you generated/imported in Dokploy.\n");

  console.log("🌐 Opening Dokploy UI:", LAB_UI_URL);
  await open(LAB_UI_URL);
}

async function labDown() {
  console.log("🛑 Removing LAB stack...");
  await $`${LAB_REMOVE}`;
}

async function labLogs() {
  console.log("📜 LAB stack logs:");
  await $`docker service logs dokploy-lab_dokploy -f`.nothrow();
}

//
// NUKE EVERYTHING
//
async function nuke() {
  console.log("💣 Nuking all Docker resources...");
  await $`docker stack ls --format '{{.Name}}' | xargs -r docker stack rm`.nothrow();
  await $`docker swarm leave --force`.nothrow();
  await $`docker stop $(docker ps -aq)`.nothrow();
  await $`docker rm -f $(docker ps -aq)`.nothrow();
  await $`docker rmi -f $(docker images -q)`.nothrow();
  await $`docker volume rm $(docker volume ls -q)`.nothrow();
  await $`docker network rm $(docker network ls | grep -vE "bridge|host|none" | awk '{print $1}')`.nothrow();
  await $`docker builder prune -af`.nothrow();
  console.log("✅ Docker is clean.");
}

//
// COMMAND MAP
//
const commands = {
  "dev-up": devUp,
  "dev-down": devDown,
  "dev-logs": devLogs,
  "dev-test": devTest,
  "lab-up": labUp,
  "lab-down": labDown,
  "lab-logs": labLogs,
  nuke: nuke,
};

const cmd = process.argv[2];
if (!cmd || !commands[cmd]) {
  console.log("Usage: bun dev-tools.mjs <command>");
  console.log("Commands:", Object.keys(commands).join(", "));
  process.exit(1);
}

await commands[cmd]();
