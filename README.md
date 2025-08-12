## Debugging a Node.js app in a Turborepo (TypeScript)

This repo is a minimal example that shows how to use a debugger to inspect variables at any time in a Node.js app managed by Turborepo.

### What’s included
- TypeScript Node app at `apps/api`
- Turborepo tasks: `dev`, `dev:brk` in `turbo.json`
- Inspector port `9229`
- An endpoint `GET /break` that triggers a `debugger;` statement
- VSCode debug configuration in `.vscode/launch.json`

### Prerequisites
- Node 18+ (or 20+ recommended)
- Yarn Classic (v1) installed

### Install
```bash
yarn install
```

### Start the app
- Regular debug (does not pause on start):
```bash
yarn dev
```
- Break mode (pauses immediately on the first line):
```bash
yarn dev:brk
```
Both commands run the `apps/api` service via Turbo (`turbo run ... --filter=api`). In this example, the app runs on http://localhost:3000 and opens the Node inspector on port 9229.

### Attach a debugger
- VSCode (recommended):
  - Open the Run and Debug panel
  - Use the configuration: "Attach to API (9229)"
  - Or use the compound: "Run Turbo dev:brk + Attach"
- Chrome DevTools:
  - Open `chrome://inspect`
  - Click "Open dedicated DevTools for Node"
  - Ensure target shows `127.0.0.1:9229`, then attach

### Step-by-step: Seamless IDE attach
1) Start in break mode so you don’t race the startup
```bash
yarn dev:brk
```
This starts the process with `--inspect-brk=9229` so Node pauses on the first line.

2) Attach from your IDE
- VSCode/Cursor:
  - Run and Debug → "Attach to API (9229)"
  - You should see the call stack paused on the first line.
- Alternative: Use the compound "Run Turbo dev:brk + Attach" to start and attach in one action.

3) Verify source mapping and breakpoints
- Open `apps/api/src/index.ts`
- Set a breakpoint (e.g., on the request handler)
- Press Continue/Resume; then call the endpoint:
```bash
curl http://localhost:3000/
```
The breakpoint should hit at the exact TypeScript line (thanks to `tsx` and Node’s native source maps support).

4) Pause on demand at runtime
```bash
curl http://localhost:3000/break
```
Hitting this route executes `debugger;` and the IDE will pause wherever the server currently is.

### Auto Attach (optional)
- VSCode: Command Palette → "Debug: Toggle Auto Attach" → choose "Always".
- Start the app in a terminal inside VSCode; the IDE will attach automatically to Node processes started with `--inspect`.
- If you prefer manual control, leave Auto Attach off and use the provided attach configurations.

### Multiple processes and filters
- In larger Turborepos, multiple apps can run with different inspector ports (e.g., 9229, 9230...).
- Keep per-app scripts setting distinct ports.
- Use Turbo’s `--filter` to target a single app (already done here with `--filter=api`).

### How `.vscode/launch.json` enables the connection
The IDE connects to Node’s built-in V8 inspector via TCP (default `127.0.0.1:9229`). Two patterns are shown here: attach to an already-running process, or launch the process and then attach.

```jsonc
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "pwa-node",          // Use the modern VSCode Node debugger (supports ESM, source maps)
      "request": "attach",          // Do not start the process; attach to an existing inspector
      "name": "Attach to API (9229)",
      "port": 9229,                  // Must match the process started with --inspect/--inspect-brk
      "restart": true,               // Automatically reattach on restart (useful with watch mode)
      "timeout": 30000,
      "skipFiles": ["<node_internals>/**"] // Hide noisy internals in the debugger
    },
    {
      "type": "pwa-node",
      "request": "launch",          // Start a new process from VSCode
      "name": "Start Turbo dev:brk (root)",
      "runtimeExecutable": "yarn",  // Use yarn to run a workspace script
      "runtimeArgs": ["dev:brk"],    // The script that starts Node with --inspect-brk
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal"
    }
  ],
  "compounds": [
    {
      "name": "Run Turbo dev:brk + Attach",
      "configurations": ["Start Turbo dev:brk (root)", "Attach to API (9229)"]
    }
  ]
}
```

#### How to replicate in other projects
- Ensure your Node app is started with inspector flags:
  - Break on start: `node --inspect-brk=9229 your-entry.js`
  - Regular: `node --inspect=9229 your-entry.js`
  - With TypeScript via `tsx`: `tsx watch --inspect[-brk]=9229 src/index.ts`
- Add an attach configuration in your project’s `.vscode/launch.json`:
```json
{
  "type": "pwa-node",
  "request": "attach",
  "name": "Attach (9229)",
  "port": 9229,
  "skipFiles": ["<node_internals>/**"]
}
```
- Optionally add a launch configuration that starts your app (or your monorepo task runner) from the IDE, then a compound to run both.
- If you run multiple services, give each one a unique inspector port (e.g., 9229, 9230) and create one attach config per service.

#### Useful variants and fields
- `address`: set to `127.0.0.1` (default) or a remote host if debugging over SSH tunnels.
- `processId`: instead of `port`, attach to a specific Node PID (useful when ports vary).
- `autoAttachChildProcesses`: true to follow child processes spawned by the parent.
- `runtimeExecutable`/`runtimeArgs`: point to npm/yarn/pnpm scripts, or to `node` directly.
- `env`/`envFile`: pass environment variables for your app.
- `outFiles`: when using build output and source maps, helps VSCode map transpiled JS back to TS.

### Tips
- "Break mode" uses `--inspect-brk`, which stops on the first line so you can set breakpoints before any code runs.
- Regular debug uses `--inspect`, which doesn’t pause unless a breakpoint or `debugger;` is hit.
- You can always press the debugger’s "Pause" button to break at the next statement.

### Troubleshooting
- Turbo error about `pipeline` vs `tasks`:
  - Turbo 2.x renamed `pipeline` to `tasks`. Ensure `turbo.json` uses `tasks`.
- Can’t attach debugger:
  - Ensure the app was started with `--inspect` or `--inspect-brk` and that the port matches the attach config (default 9229).
  - If using Auto Attach, make sure you start the process in a VSCode terminal.
  - Try Chrome `chrome://inspect` as an alternative attach path.
- Breakpoints show as unverified/grey:
  - Wait for the process to finish starting and source maps to load.
  - Make sure you’re opening and editing the file that’s actually running (e.g., `apps/api/src/index.ts`).
- Port already in use (`EADDRINUSE 9229` or `3000`):
  - Stop existing processes or change the port in the scripts/config.
- Yarn telemetry/manager warnings:
  - Root `package.json` includes `"packageManager": "yarn@1.22.22"` to satisfy Turbo.

### Project layout
- `apps/api/src/index.ts` – Minimal HTTP server with a `debugger;` route
- `apps/api/package.json` – TSX-based debug scripts
- `turbo.json` – Turbo tasks
- `.vscode/launch.json` – Attach and compound debug configs
- `tsconfig.json` – Base TS config

Use this as a starting point to debug any Node service inside a Turborepo and customize ports, tasks, and scripts as needed.
