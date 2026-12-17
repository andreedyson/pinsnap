# Contributing to PinSnap

Thank you for your interest in contributing to **PinSnap**! Whether it's a bug fix, a new annotation tool, a cross-platform improvement, or documentation polish, contributions are welcome.

## Development Setup

### Prerequisites
- **Node.js** 22+
- **pnpm** 10+
- **Rust** (stable toolchain) and Tauri v2 system prerequisites for your OS ([Tauri Prerequisites](https://v2.tauri.app/start/prerequisites/))

### Getting Started

```bash
git clone https://github.com/andreedyson/pinsnap.git
cd pinsnap
pnpm install
```

### Useful Commands

| Command | Description |
| :--- | :--- |
| `pnpm tauri:dev` | Run the full desktop app in development mode |
| `pnpm dev` | Run only the Vite renderer dev server |
| `pnpm typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `pnpm test` | Run the Vitest test suite |
| `pnpm test:watch` | Run Vitest in watch mode |
| `pnpm build:renderer` | Build the frontend bundle |
| `pnpm tauri:build` | Build a production Tauri installer for your OS |

## Pull Request Process

1. **Fork the repository** and create a feature or fix branch from `main` (e.g., `fix/canvas-zoom-offset` or `feat/linux-support`).
2. **Keep changes focused** — one logical change per PR makes review fast and clean.
3. **Add or update tests** when fixing bugs or adding behavior in `src/`.
4. **Verify locally** before pushing:
   ```bash
   pnpm typecheck
   pnpm test
   ```
5. **Open a Pull Request** using the PR template and describe what changed and how you tested it (macOS and/or Windows).

## Reporting Bugs & Requesting Features

- For bugs, use the **Bug Report** issue template and include your OS version, PinSnap version, and reproduction steps.
- For new ideas, use the **Feature Request** template so we can align on the design before implementation.

## Code of Conduct

Please note that this project follows our [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.
