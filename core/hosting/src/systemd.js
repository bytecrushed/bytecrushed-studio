const SYSTEM_UNIT_PREFIX = 'bytecrushed-project-';

export function unitName(slug) {
  return `${SYSTEM_UNIT_PREFIX}${slug}.service`;
}

export function projectUser(slug) {
  return `bcp-${slug}`.slice(0, 32);
}

/**
 * Renders a hardened systemd unit for one project from a validated spec
 * (see validateRuntimeSpec). Pure function: nothing is written or executed.
 *
 * - Always-on: WantedBy=multi-user.target restores the project after reboot.
 * - Per-project user with write access only to its own data/ directory.
 * - Secrets live in an EnvironmentFile outside the project tree and Git.
 * - Bounded restarts via StartLimit*; persistent failure leaves the unit failed
 *   so the reconciler/alerting can pick it up.
 */
export function renderUnit(spec, { projectDir, nodeBinDir, envFile, user = projectUser(spec.slug), port = spec.port } = {}) {
  if (!projectDir || !nodeBinDir) throw new Error('projectDir and nodeBinDir are required');
  if (!port) throw new Error('port is required');
  const exec = spec.startArgv.join(' ');
  const env = envFile ?? `/etc/bytecrushed/projects/${spec.slug}.env`;

  return `[Unit]
Description=ByteCrushed project ${spec.slug}
After=network.target
StartLimitIntervalSec=${spec.restartWindowSec}
StartLimitBurst=${spec.restartBurst}

[Service]
Type=simple
User=${user}
Group=${user}
WorkingDirectory=${projectDir}
Environment=NODE_ENV=production
Environment=HOST=127.0.0.1
Environment=PORT=${port}
Environment=PATH=${nodeBinDir}:/usr/local/bin:/usr/bin:/bin
EnvironmentFile=-${env}
ExecStart=${exec}
Restart=on-failure
RestartSec=3
TimeoutStopSec=20
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
RestrictNamespaces=true
LockPersonality=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
ReadWritePaths=${projectDir}/data
UMask=0077
MemoryMax=${spec.memoryMaxMb}M
CPUQuota=${spec.cpuQuotaPercent}%
TasksMax=${spec.tasksMax}

[Install]
WantedBy=multi-user.target
`;
}

export function healthUrl(spec, port = spec.port) {
  return `http://127.0.0.1:${port}${spec.healthPath}`;
}
