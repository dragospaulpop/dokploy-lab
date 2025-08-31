import { $ } from "bun";
import { Box, render, Static, Text } from "ink";
import Spinner from "ink-spinner";
import open from "open";
import React, { useEffect, useMemo, useState } from "react";

const DEV_COMPOSE = [
  "docker",
  "compose",
  "-f",
  "docker-compose.dev.yml",
] as const;
const DEV_LOCAL_COMPOSE = [
  "docker",
  "compose",
  "-f",
  "docker-compose.local.yml",
] as const;
const LAB_COMPOSE = [
  "docker",
  "stack",
  "deploy",
  "-c",
  "docker-compose.lab.yml",
  "dokploy-lab",
] as const;
// const LAB_REMOVE = ["docker", "stack", "rm", "dokploy-lab"] as const;
const FRONTEND_URL = "http://localhost:5173";
const LAB_UI_URL = "http://localhost:8000";

const FAKE_VPS_SERVERS = [
  { name: "app-server", port: 2221 },
  { name: "db-server", port: 2222 },
  { name: "storage-server", port: 2223 },
  { name: "monitor-server", port: 2224 },
  { name: "log-server", port: 2225 },
];

async function waitForHealthy(
  containerName: string,
  log: (msg: string) => void = console.log,
) {
  log(`🔍 Checking ${containerName} health...`);
  while (true) {
    try {
      const status =
        await $`docker inspect --format='{{json .State.Health.Status}}' ${containerName}`.text();
      if (status.trim() === `"healthy"`) {
        log(`✅ ${containerName} is healthy!`);
        break;
      }
    } catch {}
    log(`${containerName} not ready yet...`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}

async function runBashAndStreamOutput(
  command: string,
  log: (msg: string) => void = console.log,
) {
  const proc = Bun.spawn({
    cmd: ["bash", "-lc", command],
    stdout: "pipe",
    stderr: "pipe",
  });
  const decoder = new TextDecoder();

  async function streamToLog(stream: ReadableStream | null) {
    if (!stream) return;
    const reader = stream.getReader();
    let buffer = "";
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          buffer += decoder.decode(value);
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || "";
          for (const ln of lines) {
            if (ln.length > 0) log(ln);
          }
        }
      }
      if (buffer.length > 0) log(buffer);
    } finally {
      reader.releaseLock();
    }
  }

  await Promise.all([streamToLog(proc.stdout), streamToLog(proc.stderr)]);
  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    throw new Error(`Command failed: ${command} (exit ${exitCode})`);
  }
}

function makeDokployLines() {
  const lines = [
    "",
    "📋 Add these servers in Dokploy:",
    "------------------------------------------------------------",
    "Name              Host                  Port   User   Pass/Key",
    "------------------------------------------------------------",
    ...FAKE_VPS_SERVERS.map(
      (server) =>
        `${server.name.padEnd(17)} host.docker.internal   ${String(server.port).padEnd(6)} root   password`,
    ),
    "------------------------------------------------------------",
    "💡 Use 'host.docker.internal' for IP when adding in Dokploy.",
    "💡 SSH Key: Use the one you generated/imported in Dokploy.",
    "",
  ];
  return lines;
}

function getPlan(cmd?: string, flags: string[] = []) {
  switch (cmd) {
    case "dev-up":
      return {
        title: "Start DEV environment",
        steps: [
          {
            label: "docker compose up (dev)",
            run: async () => {
              await $`${DEV_COMPOSE} up --build -d`;
            },
          },
          {
            label: "docker compose ps",
            run: async () => {
              await $`${DEV_COMPOSE} ps`;
            },
          },
          {
            label: "wait dev-postgres healthy",
            run: async (log: (m: string) => void) => {
              await waitForHealthy("dev-postgres", log);
            },
          },
          {
            label: "wait dev-minio healthy",
            run: async (log: (m: string) => void) => {
              await waitForHealthy("dev-minio", log);
            },
          },
          {
            label: `open ${FRONTEND_URL}`,
            run: async () => {
              await open(FRONTEND_URL);
            },
          },
        ],
      } as const;
    case "dev-down":
      return {
        title: "Stop DEV environment",
        steps: [
          {
            label: "docker compose down",
            run: async () => {
              await $`${DEV_COMPOSE} down`;
            },
          },
        ],
      } as const;
    case "dev-test":
      return {
        title: "Run tests",
        steps: [
          {
            label: "backend tests",
            run: async () => {
              await $`docker exec -it dev-backend bun test`.nothrow();
            },
          },
          {
            label: "frontend tests",
            run: async () => {
              await $`docker exec -it dev-frontend bun test`.nothrow();
            },
          },
        ],
      } as const;
    case "lab-up":
      return {
        title: "Deploy LAB stack (start.sh)",
        steps: [
          {
            label: "run dokploy-lab/start.sh",
            run: async (log: (m: string) => void) => {
              const clean = flags.includes("--clean") || flags.includes("-c");
              const arg = clean ? " --clean" : "";
              await runBashAndStreamOutput(
                `cd ./dokploy-lab && ./start.sh${arg}`,
                log,
              );
            },
          },
          {
            label: `open Dokploy UI ${LAB_UI_URL}`,
            run: async () => {
              await open(LAB_UI_URL);
            },
          },
        ],
        extraLines: makeDokployLines(),
      } as const;
    case "lab-down":
      return {
        title: "Remove LAB stack (stop.sh)",
        steps: [
          {
            label: "run dokploy-lab/stop.sh",
            run: async (log: (m: string) => void) => {
              const destroy =
                flags.includes("--destroy") || flags.includes("-d");
              const arg = destroy ? " --destroy" : "";
              await runBashAndStreamOutput(
                `cd ./dokploy-lab && ./stop.sh${arg}`,
                log,
              );
            },
          },
        ],
      } as const;
    case "dev-local":
      return {
        title: "Start local DB + MinIO",
        steps: [
          {
            label: "docker compose up (local)",
            run: async () => {
              await $`${DEV_LOCAL_COMPOSE} up -d`;
            },
          },
          {
            label: "docker compose ps (local)",
            run: async () => {
              await $`${DEV_LOCAL_COMPOSE} ps`;
            },
          },
          {
            label: "wait dev-postgres healthy",
            run: async (log: (m: string) => void) => {
              await waitForHealthy("dev-postgres", log);
            },
          },
          {
            label: "wait dev-minio healthy",
            run: async (log: (m: string) => void) => {
              await waitForHealthy("dev-minio", log);
            },
          },
        ],
      } as const;
    case "nuke":
      return {
        title: "NUKE all Docker resources",
        steps: [
          {
            label: "remove stacks",
            run: async () => {
              await $`docker stack ls --format '{{.Name}}' | xargs -r docker stack rm`.nothrow();
            },
          },
          {
            label: "leave swarm",
            run: async () => {
              await $`docker swarm leave --force`.nothrow();
            },
          },
          {
            label: "stop containers",
            run: async () => {
              await $`docker stop $(docker ps -aq)`.nothrow();
            },
          },
          {
            label: "remove containers",
            run: async () => {
              await $`docker rm -f $(docker ps -aq)`.nothrow();
            },
          },
          {
            label: "remove images",
            run: async () => {
              await $`docker rmi -f $(docker images -q)`.nothrow();
            },
          },
          {
            label: "remove volumes",
            run: async () => {
              await $`docker volume rm $(docker volume ls -q)`.nothrow();
            },
          },
          {
            label: "remove networks",
            run: async () => {
              await $`docker network rm $(docker network ls | grep -vE "bridge|host|none" | awk '{print $1}')`.nothrow();
            },
          },
          {
            label: "builder prune",
            run: async () => {
              await $`docker builder prune -af`.nothrow();
            },
          },
        ],
      } as const;
    default:
      return null;
  }
}

function StatusIcon({
  state,
}: {
  state: "success" | "error" | "running" | "idle";
}) {
  if (state === "success") return <Text color="green">✔</Text>;
  if (state === "error") return <Text color="red">✖</Text>;
  if (state === "running")
    return (
      <Text color="yellow">
        <Spinner type="dots" />
      </Text>
    );
  return <Text dimColor>•</Text>;
}

function CLI({ cmd, flags }: { cmd?: string; flags?: string[] }) {
  const plan = useMemo(() => getPlan(cmd, flags), [cmd, flags]);
  const [current, setCurrent] = useState(0);
  const [failedAt, setFailedAt] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [lines, setLines] = useState<string[]>([]);

  useEffect(() => {
    if (!plan) return;
    let cancelled = false;
    const log = (msg: string) => {
      if (cancelled) return;
      const next = String(msg);
      setLines((l) => {
        const merged = [...l, next];
        if (merged.length > 400) return merged.slice(-400);
        return merged;
      });
    };
    async function run() {
      for (let i = 0; i < plan!.steps.length; i++) {
        setCurrent(i);
        try {
          // @ts-ignore - run signature varies per step, but all accept optional log
          await plan.steps[i].run(log);
        } catch (err: any) {
          setFailedAt(i);
          log(`❌ ${plan!.steps[i].label} failed`);
          log(err?.stderr?.toString?.() || err?.message || String(err));
          return;
        }
      }
      setDone(true);
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [plan]);

  if (!plan) {
    return (
      <Box flexDirection="column">
        <Text>Usage: bun dev-tools.mjs &lt;command&gt;</Text>
        <Text>Commands:</Text>
        <Text>
          {" "}
          dev-up, dev-down, dev-logs, dev-test, dev-local, lab-up [--clean|-c],
          lab-down [--destroy|-d], lab-logs, nuke
        </Text>
      </Box>
    );
  }

  return (
    <Box flexDirection="column">
      <Box marginBottom={1}>
        <Text bold>▶ {plan.title}</Text>
      </Box>
      <Box flexDirection="column">
        {plan.steps.map((step: any, idx: number) => {
          const state: "success" | "error" | "running" | "idle" =
            failedAt === idx
              ? "error"
              : idx < current
                ? "success"
                : idx === current && !done && failedAt == null
                  ? "running"
                  : "idle";
          return (
            <Box key={step.label}>
              <Box width={2}>
                <StatusIcon state={state} />
              </Box>
              <Text
                color={
                  state === "success"
                    ? "green"
                    : state === "error"
                      ? "red"
                      : state === "running"
                        ? "yellow"
                        : undefined
                }
              >
                {step.label}
              </Text>
            </Box>
          );
        })}
      </Box>
      {plan.extraLines && plan.extraLines.length > 0 && (
        <Box marginTop={1} flexDirection="column">
          {plan.extraLines.map((l: string, i: number) => (
            <Text key={i}>{l}</Text>
          ))}
        </Box>
      )}
      {lines.length > 0 && (
        <Box marginTop={1} flexDirection="column">
          <Text dimColor>Logs:</Text>
          <Static items={lines.slice(-10)}>
            {(item: string, idx: number) => (
              <Text dimColor key={idx}>
                {item}
              </Text>
            )}
          </Static>
        </Box>
      )}
      {done && failedAt == null && (
        <Box marginTop={1}>
          <Text color="green">✔ All steps completed</Text>
        </Box>
      )}
      {failedAt != null && (
        <Box marginTop={1}>
          <Text color="red">✖ Failed at step {failedAt + 1}</Text>
        </Box>
      )}
    </Box>
  );
}

const args = process.argv.slice(2);
const cmd = args[0];
const flags = args.slice(1);

// Streaming log modes: keep original behavior
if (cmd === "dev-logs") {
  await $`${DEV_COMPOSE} logs -f`;
  process.exit(0);
}
if (cmd === "lab-logs") {
  await $`docker service logs dokploy-lab_dokploy -f`.nothrow();
  process.exit(0);
}

render(<CLI cmd={cmd} flags={flags} />);
