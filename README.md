# 🚗 DBSee

**DBSee** is a modern, high-performance standalone desktop application built to effortlessly parse, visualize, and edit CAN bus `.dbc` (Database) files. 

Built using the [Wails](https://wails.io) framework, DBSee leverages a blazing-fast Go backend and a sleek, hyper-modern React + TypeScript frontend, completely bypassing heavy Electron dependencies.

---

## ✨ Features

- **Hyper-Modern UI**: Enjoy a premium dark-mode interface featuring frosted glassmorphism elements, fluid layouts, and vector iconography.
- **Robust DBC Parsing**: Parses standard CAN messages (`BO_`), signals (`SG_`), descriptions (`CM_`), and network nodes (`BU_`) using custom regex logic.
- **Deep Filtering & Search**: Instantly filter hundreds of messages by searching IDs (in hex or decimal), names, or by selecting a specific Network Node from the intuitive dropdown menu.
- **Interactive Editing Mode**: Double-click any signal inside the table to launch the editor modal. You can tweak start bits, lengths, min/max boundaries, scaling, offset, endianness, and units.
- **Instant Auto-Save**: Because DBSee uses native Go OS integrations, hitting "Save" in the frontend instantly rewrites the specific signal back to the physical `.dbc` file on your disk without breaking the rest of your file formatting!

## 🛠️ Technology Stack

- **Backend / Core**: Go (Golang) + Wails v2
- **Frontend Framework**: React 18
- **Language**: TypeScript
- **Styling**: Pure CSS3 with Custom Variables + Lucide React (Icons)
- **Bundler**: Vite

## 🚀 Getting Started

### Prerequisites
To build or run this project locally, you will need:
1. [Go](https://go.dev/doc/install) 1.18 or higher installed.
2. [Node.js](https://nodejs.org/) v18+ and npm installed.
3. [Wails CLI](https://wails.io/docs/gettingstarted/installation) installed (`go install github.com/wailsapp/wails/v2/cmd/wails@latest`).

### Live Development Mode

To run in live development mode, run `wails dev` in the project directory. 
This will run a Vite development server that will provide very fast hot reload of your frontend changes. If you want to develop in a browser and have access to your browser's dev tools, there is a URL provided on startup that you can open in your browser.

```bash
wails dev
```

### Building the Executable

To build a standalone production executable (no installers or dependencies required):

```bash
wails build
```

The resulting `dbsee.exe` file will be generated in the `build/bin/` directory!

## 📦 Creating an Installer
If you wish to distribute this software professionally to end users via a standard Windows installer wizard, you can generate an NSIS installer by running:

```bash
wails build -nsis
```

## 📝 Usage Guide
1. Launch `dbsee.exe`.
2. Click **Open DBC File** in the top right.
3. Select your `.dbc` file (you can try the included `sample.dbc` for a quick demo).
4. Select any message in the left-hand sidebar to view its details, sender, and receivers.
5. Double-click a signal row in the right-hand table to edit it!

---
*Developed with Go & ❤️*
