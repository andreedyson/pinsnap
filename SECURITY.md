# Security Policy

## Supported Versions

Security fixes are applied to the latest major release of **PinSnap**:

| Version | Supported |
| :--- | :--- |
| `2.x` | Yes |
| `< 2.0` | No |

## Security Model

PinSnap is a local-first desktop application built with Tauri v2. Screenshots, annotations, and generated prompts are processed locally on your machine and are never uploaded to external servers.

Because PinSnap interacts with screen capture, local filesystem storage, and the system clipboard, we take any vulnerability in IPC commands, file path handling, or dependency security seriously.

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Instead, report them privately using one of the following methods:

1. **GitHub Security Advisories** *(preferred)*: Open a private report via the **Security → Advisories → Report a vulnerability** tab on this repository.
2. **Email**: Send details to `andreedyson31@gmail.com` with the subject `[PinSnap Security] <short summary>`.

Please include:
- A clear description of the vulnerability and its potential impact.
- Steps to reproduce or a proof of concept.
- Affected OS (macOS / Windows) and PinSnap version.

You can expect an initial acknowledgment within **72 hours**, and we will work with you to validate and patch the issue before coordinated disclosure.
