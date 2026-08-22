<p align="center">
  <img alt="Custom Background Images extension icon" src="media/icon-large.png" width="88" height="88" />
</p>

<h1 align="center">Custom Background Images</h1>

<p align="center"><em>Works with Visual Studio Code &amp; Cursor</em></p>

<p align="center">
  <a href="https://code.visualstudio.com/">
    <img alt="Visual Studio Code 1.85 or newer" src="https://img.shields.io/badge/VS%20Code-1.85%2B-007ACC?style=flat-square&logo=visualstudiocode&logoColor=white" />
  </a>
  &nbsp;
  <a href="https://cursor.com/">
    <img alt="Cursor desktop editor" src="https://img.shields.io/badge/Cursor-Compatible-5C2D91?style=flat-square&logo=cursor&logoColor=white" />
  </a>
</p>

<p align="center">
  Bring custom backgrounds to every corner of your workbench<br />
  <sub><code>editor</code> · <code>sidebar</code> · <code>panel</code> · <code>agent sidebar</code> — live preview, per-region controls, one-click apply</sub>
</p>

<p align="center">
  <a href="https://github.com/hadiMh/CustomBackgroundVsCodeExtension/releases">
    <img alt="Version 1.0.4" src="https://img.shields.io/badge/version-1.0.4-007ACC?style=flat-square&logo=visualstudiocode&logoColor=white" />
  </a>
  &nbsp;
  <a href="https://github.com/hadiMh/CustomBackgroundVsCodeExtension/issues">
    <img alt="Report an issue" src="https://img.shields.io/badge/issues-report-EF4444?style=flat-square&logo=github&logoColor=white" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/hadiMh/CustomBackgroundVsCodeExtension/releases">
    <img alt="Download latest release" src="https://img.shields.io/badge/download-latest%20release-22C55E?style=for-the-badge&logo=github&logoColor=white" />
  </a>
  &nbsp;&nbsp;
  <a href="#getting-started">
    <img alt="Get started" src="https://img.shields.io/badge/quick%20start-get%20started-6366F1?style=for-the-badge" />
  </a>
</p>

<p align="center">
  <img width="1100" height="720" alt="Custom Background Images — live preview and apply workflow" src="https://github.com/user-attachments/assets/30de31ec-f131-4ee2-b08c-67b046c08d63" />
</p>

> **Custom Background Images** lets you personalize the VS Code and Cursor workbench with your own photos — tune **opacity**, **blur**, **brightness**, and **grayscale** per region, **preview the full layout** before committing, then **apply with one restart**.

[Key features](#key-features) · [Features](#features) · [Getting started](#getting-started) · [How it works](#how-it-works) · [Commands](#commands) · [Development](#development) · [License](#license) · [Feedback](#feedback)

---

## Key features

Most background extensions ask you to edit `settings.json`, guess your values, and **restart the entire editor** just to see if it looks right. Custom Background Images is built around **see first, apply when ready**.

| | |
|:---:|:---|
| 👁️ **Instant live preview** | See changes **immediately** in the settings panel and **Preview Layout** — no reload required while you tune your look |
| 🎛️ **Opacity, blur, brightness & grayscale** | Per-region sliders for readability — soften backgrounds with opacity, blur busy images, or go monochrome with grayscale |
| ✅ **Enable or disable each section** | Turn editor, sidebar, panel, or agent sidebar on/off independently — only the areas you want get a background |
| 🖼️ **A different image per region** | Pick a unique background for the editor, sidebar, bottom panel, and agent sidebar — not one image stretched everywhere |
| 🧭 **Visual sidebar panel** | Choose images, move sliders, and toggle regions from a dedicated activity-bar UI — no manual JSON editing |
| 🖥️ **Full workbench preview** | Open **Preview Layout** for a simulated editor that updates in real time before you commit |
| 🤖 **Cursor agent sidebar** | First-class support for Cursor’s agent / unified sidebar, including glass-surface transparency |
| ⚡ **One restart to apply** | Happy with the preview? Click **Apply & Restart** once — sliders and toggles stay in draft until you explicitly apply them |
| 🔄 **Safe disable & restore** | **Disable & Restart** or uninstall removes the patch and restores your original `workbench.html` when its state is known |

<p align="center">
  <img width="3554" height="2390" alt="Custom Background Images — workbench with per-region backgrounds" src="https://github.com/user-attachments/assets/84eb38c2-75b1-4e1d-b10c-1df3e60c9d36" />
</p>

---

## Improvements in 1.0.4

This release fixes stale image references, Cursor webview image loading, and the
live preview refresh path, while keeping the VS Code/Cursor desktop integration
safe:

- **No restart while tuning** — changing opacity, blur, size, brightness,
  grayscale, or region toggles only updates the draft and live preview.
  **Apply & Restart** and **Disable & Restart** are the only actions that modify
  the real workbench. Cursor must restart because its integrity checksum is
  loaded by the main process at startup.
- **No stacked patches** — applying settings repeatedly replaces the previous
  versioned patch instead of appending another copy to `workbench.html`.
- **Cursor integrity warning resolved** — the extension now updates the exact
  `workbench.html` checksum in `product.json` after an intentional patch. As a
  result, Cursor no longer shows **“Your Cursor installation appears to be
  corrupt. Please reinstall.”** for this wallpaper change.
- **Recoverable patching** — `workbench.html` and `product.json` are staged as
  one logical pair, verified against the final checksum, and recovered from a
  journal after an interrupted operation.
- **Stale image recovery** — missing or deleted image files are ignored instead
  of producing broken preview links or broken workbench CSS. The settings panel
  shows the region as empty so a new image can be selected.
- **Reliable preview refresh** — the preview rebuilds its complete state after
  an image is added or removed, keeping the webview URL in sync with storage.
- **Cursor-safe image previews** — copied images use an explicit local file
  resource root, so the settings card and full layout preview render correctly
  in Cursor and VS Code.
- **Fail-closed restore** — restore requires a complete, checksum-valid backup
  for the current editor build. Ambiguous or unknown file states are left
  untouched and reported instead of being overwritten.

The toast is not hidden with a UI script. The integrity check receives the
correct fingerprint of the intentional patch. If the workbench no longer
matches a known state, patching and restoring stop without overwriting it.

---

## Features

- **Four independent regions** — Editor, Sidebar, Bottom Panel (Terminal, Problems, Output, …), and Agent / Secondary Sidebar each get their own image and style settings.
- **Rich per-region controls** — Opacity, blur, brightness, grayscale, background size (`cover` / `contain` / `auto`), and position presets.
- **Live layout preview** — Open a simulated workbench that updates in real time as you adjust sliders in the sidebar.
- **Sidebar settings panel** — Pick images, toggle regions, and manage all options from a dedicated activity-bar view.
- **Safe apply workflow** — Preview first, then **Apply & Restart** when you are happy with the result.
- **One-click disable** — Remove injected styles and restore the original workbench on disable or uninstall when the file pair passes its integrity checks.
- **Cursor agent support** — Dedicated handling for the unified agent sidebar, including glass-surface transparency overrides.
- **Elevated write fallback** — If the workbench file is not writable, the extension offers an admin / sudo retry path.

---

## Requirements

| Requirement | Notes |
|-------------|--------|
| **VS Code** ≥ 1.85 or **Cursor** (desktop) | UI extension; requires the Electron desktop host |
| **Readable workbench files** | The extension patches the editor’s workbench HTML and `product.json` on disk; administrator permissions may be required for writing |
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

1. Download the latest `custom-background-images-1.0.4.vsix` from [Releases](https://github.com/hadiMh/CustomBackgroundVsCodeExtension/releases).
2. Install the file:

**VS Code:**

```bash
code --install-extension /path/to/custom-background-images-1.0.4.vsix
```

**Cursor:**

```bash
cursor --install-extension /path/to/custom-background-images-1.0.4.vsix
```

You can also open the Extensions view, choose **Install from VSIX…**, and select the downloaded file.

3. Restart the editor when prompted.

### Configure your backgrounds

1. Open the **Custom Background** view on the activity bar.
2. For each region you want to customize:
   - Click **Choose Image** and select a file from disk.
   - Adjust **Opacity**, **Blur**, **Brightness**, and other sliders.
   - Toggle **Enabled** for that region.
3. Click **Preview Layout** to see a live mock of the full workbench.
4. When ready, click **Apply & Restart** to patch the editor and restart Cursor.

On first launch, if a patch is needed, you may see a prompt: **Apply and Restart** or **Later**.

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
Original workbench files backed up
        ↓
workbench.html patched + product.json checksum synchronized
        ↓
Cursor restart  →  backgrounds rendered in real workbench
```

1. **Store** — Selected images are copied into the extension’s global storage directory (one file per region selection).
2. **Configure** — Region settings persist in extension global state (`backgroundSettings`).
3. **Generate** — A CSS injection script is built for each enabled region, using `vscode-file://` URLs for local image access.
4. **Protect** — Before modifying an editor build, the original `workbench.html` and `product.json` are backed up.
5. **Patch and verify** — The script is inserted into `workbench.html` inside a versioned HTML comment marker (`custom-background-images@1.0.4`), the matching checksum is written to `product.json`, and the paired files are committed and verified.
6. **Restart** — After restart, injected styles attach background overlays via pseudo-elements (and a DOM mount script for the agent sidebar).
7. **Restore** — **Disable & Restart** or uninstall strips the marker block. A legacy re-apply replaces it with the current patch version, and restore refuses to overwrite an unknown file state.

### Auxiliary Bar / agent sidebar

The Auxiliary Bar / agent area uses additional logic beyond standard CSS overlays:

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
| `auxiliarybar` | Auxiliary Bar / Agent Sidebar | Auxiliary bar, unified agent sidebar, agent panel |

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
| **Custom Background: Apply Custom Backgrounds** | Generate CSS, patch workbench, and restart |
| **Custom Background: Disable Custom Backgrounds** | Remove the patch and restart |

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
| Extension global storage / `backups/` | Checksum-validated originals per editor build |
| Extension global storage / `transactions/` | Short-lived journals used to recover interrupted writes |
| Editor install / `workbench.html` + `product.json` | Injected patch and synchronized checksum (restored on disable / uninstall) |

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
│   ├── imageStorage.ts       # Image copy, cleanup, and file URLs
│   ├── imagePaths.ts         # Image filename and path validation
│   ├── types.ts              # Region types and defaults
│   ├── uninstall.ts          # Restore workbench on uninstall
│   ├── panel/
│   │   ├── BackgroundPanelProvider.ts
│   │   └── buildPanelState.ts
│   ├── preview/
│   │   └── PreviewPanel.ts
│   └── patch/
│       ├── patchApplier.ts   # Apply / disable orchestration
│       ├── htmlPatcher.ts    # Patch orchestration and backup handling
│       ├── filePairTransaction.ts # Recoverable paired-file writes
│       ├── checksum.ts        # Checksum helpers
│       ├── stripPatches.ts    # Patch marker removal
│       ├── cssGenerator.ts   # CSS and agent mount script
│       └── vscodePaths.ts    # Resolve workbench.html path
├── test/                     # Built-in Node.js tests
├── .vscode/                  # Development launch and explicit tasks
│   ├── launch.json
│   ├── settings.json
│   └── tasks.json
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

This repository disables Cursor's automatic task detection because Cursor can
report a false NPM parse error for a valid `package.json`. The compile task is
defined explicitly in `.vscode/tasks.json`, so the F5 workflow remains
available.

### Scripts

| Script | Description |
|--------|-------------|
| `npm run compile` | One-shot TypeScript build → `out/` |
| `npm test` | Compile and run the built-in Node.js tests |
| `npm run check` | Alias for the complete compile and test check |
| `npm run watch` | Watch mode for development |
| `npm run package` | Build a `.vsix` via `vsce package` |
| `npm run vscode:uninstall` | Run the standalone fail-closed restore process |

### Package a VSIX

```bash
npm install -g @vscode/vsce
npm run compile
vsce package
```

Install locally:

```bash
code --install-extension custom-background-images-1.0.4.vsix
```

`out/` must be compiled first; `src/`, `test/`, and CI files are excluded from the published extension via `.vscodeignore`.

---

## Important notes

### Workbench patching

This extension modifies your editor installation’s `workbench.html` file. That is how backgrounds persist across sessions inside the real workbench DOM.

- Always use **Disable & Restart** or uninstall the extension to restore the original file. Unknown modifications stop the operation instead of being overwritten.
- The patch is wrapped in a versioned marker so re-apply and uninstall can identify legacy versions.
- Patch and restore writes use a journal so an interrupted update can be recovered safely.
- Patching may require administrator privileges on some systems.

### Integrity notifications

Because `workbench.html` is modified, the extension updates the matching
checksum in `product.json` whenever it applies or restores the patch. This
keeps the intentional change recognized by Cursor/VS Code’s integrity check,
so the corrupt-installation toast does not appear for this wallpaper patch.
The extension does not disable integrity checking or hide unrelated warnings.
A backup of both files is kept per editor build so restore can return the
original state.

### Uninstall

The `vscode:uninstall` hook runs `out/uninstall.js` as a standalone Node.js
process. It searches known VS Code/Cursor desktop locations, requires a
complete backup with matching checksums, and leaves files untouched when the
installation is ambiguous or modified unexpectedly. If you remove the
extension manually without running uninstall, you may need to restore
`workbench.html` yourself or reinstall the editor.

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
