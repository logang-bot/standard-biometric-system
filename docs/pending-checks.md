# Pending checks

Checks that need a person, another computer or a push, collected from every change. Tick an item here when it passes. If one fails, write what happened under it.

Last updated: 2026-12-28.

## 1. GitHub Actions (runs with every push to `main`)

*`app-foundation` task 9.1. Passed on 2026-12-28, in the [first run](https://github.com/logang-bot/standard-biometric-system/actions/runs/52374849276).*

- [x] The run is green on Linux and on Windows.
- [x] `npm run db:start` works with the PostgreSQL of each one.
- [ ] The run says which PostgreSQL version each one used. The first run didn't; the workflow now has a step for it.
- [x] PostgreSQL starts on Windows, where the runner is an administrator.
- [x] The run keeps `windows-programs`, with the server and the application.

## 2. Windows PC

*`app-foundation` tasks 10.2 and 7.2. It needs PostgreSQL installed, and `windows-programs` from the run above.*

Copy `server.example.toml` as `server.toml`, write the database's user and password in it, and start `attendance-server.exe --config server.toml`. Then open `asistencia.exe`.

- [ ] The window shows *Servidor: Conectado* and *Base de datos: Conectada*.
- [ ] Stopping PostgreSQL shows *Sin conexión, reintentando…* within 10 seconds, and starting it again shows *Conectada* without touching anything.
- [ ] Stopping the server shows *Servidor: Sin conexión, reintentando…* and *Base de datos: Desconocido*, and starting it again recovers both.
- [ ] Closing the window leaves the server running.
- [ ] Opening the application again while it is minimized restores the window and brings it to the front. On Linux this is confirmed only in part: there is never a second window, and the application asks for the focus, but Hyprland doesn't give it with its default settings.
- [ ] With Windows' animation effects off, the states change without a transition.
