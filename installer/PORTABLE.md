# E-ink Dashboard portable 1.2.1

Windows x64, .NET Framework 4.6.2 or later. Extract to a writable folder and open EinkTray.exe. No separate Node install is needed: Node 24.24.0 is bundled with its license and third-party notices in runtime/Node-LICENSE.txt; the app itself is MIT. This is a portable package with no installer and no autostart.

**Admin has no authentication: loopback only, never expose port 3001 to your LAN or the Internet.** Default: http://localhost:3001/admin. If the port is already in use, the tray refuses to start its own dashboard and does not stop the existing server. Run `EinkTray.exe --port 33011` for an isolated test.

Tray menu: start, stop, open Admin, open Windows screensaver settings, exit. Exiting stops the dashboard the tray created; a Windows job closes child processes if the tray is killed. It does not change the registry, power settings, scheduled tasks, or install the .scr. This package provides the tray/dashboard only; the .scr is a separate download.

Unsigned: Windows may show a warning. Review the source and hash, and follow your organization's security policies.

Uninstall: choose Exit, then delete the extracted folder. Back up dashboard/config.json first if you want to keep your configuration; deleting the folder deletes user data too.

Build: `./installer/build.ps1 -OutputDirectory <new-folder>`. The build downloads Node with a pinned checksum and runs npm ci from the lockfile. node_modules contains runtime dependencies only, is not in Git, and is required in the package for offline running. Internet is still needed for weather/font services.

The CLI supports --stop <port> and --exit <port> to control the tray session on the same port.

Tray language follows dashboard/config.json (en/vi), with English fallback. Reopen the tray to refresh menu labels. The .scr searches nearby dashboard settings and defaults to English. Build diagnostics are English. [Tiếng Việt](PORTABLE.vi.md).
