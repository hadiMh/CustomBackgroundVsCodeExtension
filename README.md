<h1 align="center">Custom Background Images</h1>

<h3 align="center">Works with Visual Studio Code &amp; Cursor</h3>

<p align="center">
  <a href="https://code.visualstudio.com/">
    <img alt="Visual Studio Code 1.85 or newer" src="https://img.shields.io/badge/Visual%20Studio%20Code-1.85%2B-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white&labelColor=1e1e1e" />
  </a>
  &nbsp;&nbsp;
  <a href="https://cursor.com/">
    <img alt="Cursor desktop editor" src="https://img.shields.io/badge/Cursor-Desktop%20Editor-000000?style=for-the-badge&logo=cursor&logoColor=white&labelColor=1e1e1e" />
  </a>
</p>

<p align="center">
  <strong>Bring custom backgrounds to every corner of your workbench</strong><br />
  <code>editor</code> · <code>sidebar</code> · <code>panel</code> · <code>agent sidebar</code> — live preview, per-region controls, one-click apply
</p>
<p align="center">
  <img alt="Custom Background Images extension icon" src="media/icon-large.png" width="96" height="96" />
</p>

<p align="center">
  <a href="https://github.com/hadiMh/CustomBackgroundVsCodeExtension">
    <img alt="GitHub Repository" src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github&logoColor=white" />
  </a>
  &nbsp;&nbsp;
  <a href="https://github.com/hadiMh/CustomBackgroundVsCodeExtension/releases">
    <img alt="Version 1.0.1" src="https://img.shields.io/badge/Version-1.0.1-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white" />
  </a>
  &nbsp;&nbsp;
  <a href="LICENSE">
    <img alt="License" src="https://img.shields.io/badge/License-Custom%20Source-F59E0B?style=for-the-badge" />
  </a>
  &nbsp;&nbsp;
  <a href="https://github.com/hadiMh/CustomBackgroundVsCodeExtension/issues">
    <img alt="Report an Issue" src="https://img.shields.io/badge/Issues-Report%20Here-EF4444?style=for-the-badge&logo=github&logoColor=white" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/hadiMh/CustomBackgroundVsCodeExtension/releases">
    <img alt="Download Release" src="https://img.shields.io/badge/Download-Latest%20Release-22C55E?style=for-the-badge&logo=github&logoColor=white" />
  </a>
  &nbsp;&nbsp;
  <a href="#getting-started">
    <img alt="Getting Started" src="https://img.shields.io/badge/Quick%20Start-Get%20Started-6366F1?style=for-the-badge" />
  </a>
</p>

<p align="center">
  <img width="1100" height="720" alt="Custom Background Images — live preview and apply workflow" src="https://github.com/user-attachments/assets/30de31ec-f131-4ee2-b08c-67b046c08d63" />
</p>

> **Custom Background Images** lets you personalize the VS Code and Cursor workbench with your own photos — tune **opacity**, **blur**, **brightness**, and **grayscale** per region, **preview the full layout** before committing, then **apply with one reload**.

[Features](#features) · [Getting started](#getting-started) · [How it works](#how-it-works) · [Commands](#commands) · [Development](#development) · [License](#license) · [Feedback](#feedback)

---

## Highlights

| | |
|:---:|:---|
| 🖼️ **Four regions** | Editor, sidebar, bottom panel, and agent / secondary sidebar — each with its own image and style |
| 🎛️ **Fine-grained controls** | Opacity, blur, brightness, grayscale, size, and position presets per region |
| 👁️ **Live preview** | Simulated workbench updates in real time as you move sliders |
| ⚡ **One-click apply** | Preview first, then **Apply & Reload** when you are happy |
| 🔄 **Safe disable** | Remove injected styles and restore the original workbench on disable or uninstall |
| 🤖 **Cursor agent support** | Dedicated handling for the unified agent sidebar and glass-surface transparency |

## How to Use
<img width="1100" height="720" alt="Custom Background Images — live preview and apply workflow" src="https://github.com/user-attachments/assets/30de31ec-f131-4ee2-b08c-67b046c08d63" />

---

## Features

- **Four independent regions** — Editor, Sidebar, Bottom Panel (Terminal, Problems, Output, …), and Agent / Secondary Sidebar each get their own image and style settings.
- **Rich per-region controls** — Opacity, blur, brightness, grayscale, background size (`cover` / `contain` / `auto`), and position presets.
- **Live layout preview** — Open a simulated workbench that updates in real time as you adjust sliders in the sidebar.
- **Sidebar settings panel** — Pick images, toggle regions, and manage all options from a dedicated activity-bar view.
- **Safe apply workflow** — Preview first, then **Apply & Reload** when you are happy with the result.
- **One-click disable** — Remove injected styles and restore the original workbench on disable or uninstall.
- **Cursor agent support** — Dedicated handling for the unified agent sidebar, including glass-surface transparency overrides.
- **Elevated write fallback** — If the workbench file is not writable, the extension offers an admin / sudo retry path.

---

## Requirements

| Requirement | Notes |
|-------------|--------|
| **VS Code** ≥ 1.85 or **Cursor** (desktop) | UI extension; requires the Electron desktop host |
| **Writable workbench.html** | The extension patches the editor’s workbench HTML on disk |
| **Image files** | PNG, JPG, JPEG, GIF, WebP, BMP, or SVG |

> **Web / remote hosts:** Only the desktop Electron build is supported. Browser-based or remote-only sessions cannot be patched the same way.

---

## Getting started

### Install

#### 1. Install from the Marketplace

Open the Extensions view in **VS Code** or **Cursor**, search for **Custom Background Images**, and click **Install**.

Or use the Marketplace link:

[![Install from Marketplace](https://img.shields.io/badge/Install-Marketplace-22C55E?style=for-the-badge&logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=HadiHajihosseini.custom-background-images)

#### 2. Install from the terminal

**VS Code:**

```bash
code --install-extension HadiHajihosseini.custom-background-images
```

**Cursor:**

```bash
cursor --install-extension HadiHajihosseini.custom-background-images
```

#### 3. Install from a release (.vsix)

1. Download the latest `custom-background-images-1.0.1.vsix` from [Releases](https://github.com/hadiMh/CustomBackgroundVsCodeExtension/releases).
2. Install the file:

**VS Code:**

```bash
code --install-extension /path/to/custom-background-images-1.0.1.vsix
```

**Cursor:**

```bash
cursor --install-extension /path/to/custom-background-images-1.0.1.vsix
```

You can also open the Extensions view, choose **Install from VSIX…**, and select the downloaded file.

3. Reload the window when prompted.

### Configure your backgrounds

1. Open the **Custom Background** view on the activity bar.
2. For each region you want to customize:
   - Click **Choose Image** and select a file from disk.
   - Adjust **Opacity**, **Blur**, **Brightness**, and other sliders.
   - Toggle **Enabled** for that region.
3. Click **Preview Layout** to see a live mock of the full workbench.
4. When ready, click **Apply & Reload** to patch the editor and reload the window.

On first launch, if a patch is needed, you may see a prompt: **Apply and Reload** or **Later**.

If apply fails due to permissions, choose **Retry with Admin/Sudo** when prompted.

---

## How it works

```text
User picks images  →  stored in extension global storage
        ↓
Settings panel / preview webviews (live UI)
        ↓
CSS + mount script generated per enabled region
        ↓
workbench.html patched (versioned marker block)
        ↓
Window reload  →  backgrounds rendered in real workbench
```

1. **Store** — Selected images are copied into the extension’s global storage directory (one file per region selection).
2. **Configure** — Region settings persist in extension global state (`backgroundSettings`).
3. **Generate** — A CSS injection script is built for each enabled region, using `vscode-file://` URLs for local image access.
4. **Patch** — The script is inserted into `workbench.html` inside a versioned HTML comment marker (`custom-background-images@1.0.1`).
5. **Reload** — After reload, injected styles attach background overlays via pseudo-elements (and a DOM mount script for the agent sidebar).
6. **Restore** — **Disable & Reload**, uninstall, or a legacy re-apply replaces the marker block and removes the patch.

### Agent / secondary sidebar

The agent area uses additional logic beyond standard CSS overlays:

- CSS variable overrides to make glass / composer surfaces transparent.
- A `MutationObserver`-driven mount script that inserts an image overlay when the agent DOM is created or updated.

This keeps backgrounds visible behind Cursor’s agent UI and the unified secondary sidebar.

---

## Supported regions

| Region key | UI label | Workbench target |
|------------|----------|------------------|
| `editor` | Editor | Editor part split views |
| `sidebar` | Sidebar | Primary sidebar |
| `panel` | Bottom Panel | Terminal, Problems, Output, Debug Console, … |
| `auxiliarybar` | Agent / Secondary Sidebar | Auxiliary bar, unified agent sidebar, agent panel |

### Per-region settings

| Setting | Default | Range / options |
|---------|---------|-----------------|
| Enabled | `false` | Toggle per region |
| Opacity | `0.15` | `0` – `1` |
| Blur | `0` | `0` – `20` px |
| Brightness | `1` | `0.2` – `2` |
| Grayscale | `0` | `0` – `1` |
| Size | `cover` | `cover`, `contain`, `auto` |
| Position | `center` | `center`, `top`, `bottom`, `left`, `right`, corners |

---

## Commands

Open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and search for **Custom Background**.

| Command | Description |
|---------|-------------|
| **Custom Background: Open Background Settings** | Focus the Custom Background sidebar view |
| **Custom Background: Preview Background Layout** | Open the live layout preview panel |
| **Custom Background: Apply Custom Backgrounds** | Generate CSS, patch workbench, and reload |
| **Custom Background: Disable Custom Backgrounds** | Remove the patch and reload |

---

## Configuration

All user-facing settings are managed through the sidebar panel. One VS Code setting is exposed:

| Setting | Default | Description |
|---------|---------|-------------|
| `customBackgroundImages.enabled` | `true` | When `false`, apply restores the unpatched workbench |

Example in `settings.json`:

```json
{
  "customBackgroundImages.enabled": true
}
```

### Where data is stored

| Location | Contents |
|----------|----------|
| Extension global state | `backgroundSettings` — per-region configuration |
| Extension global storage / `images/` | Copied background image files |
| Editor install / `workbench.html` | Injected patch block (restored on disable / uninstall) |

---

## Project structure

```text
CustomBackgroundVsCodeExtension/
├── media/                    # Webview UI assets
│   ├── icon.png              # Marketplace and activity bar icon (128x128)
│   ├── icon-large.png        # README and promotional display (512x512)
│   ├── panel.css / panel.js  # Settings sidebar webview
│   └── preview.css / preview.js
├── src/
│   ├── extension.ts          # Activation, commands, providers
│   ├── configManager.ts      # Global state for region settings
│   ├── imageStorage.ts       # Image copy, URLs, data URIs
│   ├── types.ts              # Region types and defaults
│   ├── uninstall.ts          # Restore workbench on uninstall
│   ├── panel/
│   │   ├── BackgroundPanelProvider.ts
│   │   └── buildPanelState.ts
│   ├── preview/
│   │   └── PreviewPanel.ts
│   └── patch/
│       ├── patchApplier.ts   # Apply / disable orchestration
│       ├── htmlPatcher.ts    # Read / write workbench.html
│       ├── cssGenerator.ts   # CSS and agent mount script
│       └── vscodePaths.ts    # Resolve workbench.html path
├── package.json
├── tsconfig.json
└── .vscodeignore
```

---

## Development

### Prerequisites

- Node.js 18+
- npm
- VS Code or Cursor for Extension Development Host debugging

### Clone and build

```bash
git clone https://github.com/hadiMh/CustomBackgroundVsCodeExtension.git
cd CustomBackgroundVsCodeExtension
npm install
npm run compile
```

Press **F5** in VS Code or Cursor to launch an **Extension Development Host** with this folder as `extensionDevelopmentPath`.

### Scripts

| Script | Description |
|--------|-------------|
| `npm run compile` | One-shot TypeScript build → `out/` |
| `npm run watch` | Watch mode for development |
| `npm run package` | Build a `.vsix` via `vsce package` |

### Package a VSIX

```bash
npm install -g @vscode/vsce
npm run compile
vsce package
```

Install locally:

```bash
code --install-extension custom-background-images-1.0.1.vsix
```

`out/` must be compiled first; `src/` is excluded from the published extension via `.vscodeignore`.

---

## Important notes

### Workbench patching

This extension modifies your editor installation’s `workbench.html` file. That is how backgrounds persist across sessions inside the real workbench DOM.

- Always use **Disable & Reload** or uninstall the extension to restore the original file.
- The patch is wrapped in a versioned marker so re-apply and uninstall can find and remove it reliably.
- Patching may require administrator privileges on some systems.

### Integrity notifications

Because `workbench.html` is modified, the editor may show an “installation appears to be corrupt” toast. The extension suppresses that specific notification while the patch is active. This is expected behavior for this approach — not an indication that your editor binaries are damaged.

### Uninstall

The `vscode:uninstall` hook runs `out/uninstall.js`, which calls the same restore logic as **Disable**. If you remove the extension manually without running uninstall, you may need to restore `workbench.html` yourself or reinstall the editor.

### Recommended workflow

1. Tune settings and use **Preview Layout**.
2. Apply only when satisfied.
3. Keep opacity low (defaults to `0.15`) for readable code.
4. Use blur sparingly on the editor region to avoid distracting from text.

---

## License

Copyright © 2026 **Hadi Hajihosseini**. **Custom Background Images Source License** (see [LICENSE](LICENSE)).

- You may **use, modify, and run** this project for yourself or your team.
- **Contributions** are welcome via **pull requests** to the [official repository](https://github.com/hadiMh/CustomBackgroundVsCodeExtension).
- You may **not publish** this code (or derivatives) as an extension or plugin for **any editor or IDE** (VS Code, Cursor, JetBrains, Vim/Neovim, etc.) on any marketplace or registry without permission from the copyright holder.

---

## Feedback

Found a bug or have an idea?

[![Report an Issue](https://img.shields.io/badge/Issues-Open%20Issue-EF4444?style=for-the-badge&logo=github&logoColor=white)](https://github.com/hadiMh/CustomBackgroundVsCodeExtension/issues)
&nbsp;&nbsp;
[![Submit a Pull Request](https://img.shields.io/badge/PRs-Submit%20Here-22C55E?style=for-the-badge&logo=github&logoColor=white)](https://github.com/hadiMh/CustomBackgroundVsCodeExtension/pulls)

---

<p align="center">
  If this project helps you, consider giving it a ⭐ on <a href="https://github.com/hadiMh/CustomBackgroundVsCodeExtension">GitHub</a>.<br /><br />
  <strong>Custom Background Images</strong> — created by <a href="https://github.com/hadiMh">Hadi Hajihosseini</a>.<br />
  Make your editor feel like yours, without leaving the IDE.
</p>
