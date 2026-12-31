# Pending checks

Checks that need a person, another computer or a push, collected from every change. Tick an item here when it passes. If one fails, write what happened under it.

Last updated: 2026-12-31.

## 1. GitHub Actions (runs with every push to `main`)

*`app-foundation` task 9.1. Passed on 2026-12-28, in the [first run](https://github.com/logang-bot/standard-biometric-system/actions/runs/52374849276).*

- [x] The run is green on Linux and on Windows.
- [x] `npm run db:start` works with the PostgreSQL of each one.
- [ ] The run says which PostgreSQL version each one used. The first run didn't; the workflow now has a step for it.
- [x] PostgreSQL starts on Windows, where the runner is an administrator.
- [x] The run keeps `windows-programs`, with the server and the application.

## 2. Windows PC

*`app-foundation` tasks 10.2 and 7.2. It needs PostgreSQL installed, and `windows-programs` from the run above.*

Copy `server.example.toml` as `server.toml`, write the database's user and password in it, and change the address of `[terminals]` to `127.0.0.1:8081`. Start `attendance-server.exe --config server.toml`. Then open `asistencia.exe`.

- [ ] The window opens in *Marcaciones* and its header says *Conectado*. *Estado del sistema* shows *Servidor: Conectado* and *Base de datos: Conectada*.
- [ ] Stopping PostgreSQL shows *Sin conexión, reintentando…* within 10 seconds, and starting it again shows *Conectada* without touching anything.
- [ ] Stopping the server shows *Servidor: Sin conexión, reintentando…* and *Base de datos: Desconocido*, and starting it again recovers both.
- [ ] Closing the window leaves the server running.
- [ ] Opening the application again while it is minimized restores the window and brings it to the front. On Linux this is confirmed only in part: there is never a second window, and the application asks for the focus, but Hyprland doesn't give it with its default settings.
- [ ] With Windows' animation effects off, nothing moves: the menu, the lists, the dialogs and the states change at once.

*`live-punches` task 12.4. It also needs the project's folder and Node, for the simulator.*

- [ ] Run `npm run simulator` in the project's folder. It appears in *Terminales* as *Pendiente*, and the menu shows a 1.
- [ ] Approve it with a name. Its punches appear in *Marcaciones* by themselves, each one marked *Nueva* for a few seconds.
- [ ] Stop the server for a minute. The list stays with a warning. After starting it again, the punches of that minute are there.
- [ ] Stop the simulator. Between 5 and 6 minutes later the app says *Sin conexión desde* and the time.
- [ ] The dialog to approve is glass: the page is seen through it, blurred, and its text is easy to read. With Windows' transparency effects off it is solid white.
- [ ] With the address `0.0.0.0:8081`, Windows' firewall asks whether to allow `attendance-server.exe` the first time. After allowing it on private networks, another device on the network that opens `http://<address of this PC>:8081/` gets `ERROR`, which means that it reached the server.
- [ ] That other device can't open `http://<address of this PC>:8080/`.

## 3. The window on Linux

*`live-punches` tasks 9.6 and 12.3. The page was compared with the canvas without graphics acceleration, so this is what is left to see in the real window.*

- [ ] With `npm start` and `npm run simulator`, open *Terminales* and press *Aprobar*. The dialog is glass: the page behind it is blurred, and its text is easy to read.
- [ ] Opening it, closing it, and changing section are smooth.

## 4. The real terminal

*`live-punches` task 12.4. Before milestone 3, with a unit that can be returned.*

Everything we know of the protocol comes from two open-source servers, so nothing here is proven yet. Use invented employees, and look at the server's log while testing. It has the serial number and the counts, never who punched.

**First, its clock.** Our options tell it that Bolivia's time zone is `-4`. If its clock changes to a wrong time after it is approved, block it and correct `TimeZone` in `server/src/receiver/options.rs`.

Connect it as [`design.md` §6.2](design.md#62-connecting-a-terminal) says. Then check each thing that we assume. The last column is what to correct if it isn't so.

| | What we assume | How to see it | Where it is |
|---|---|---|---|
| [ ] | It keeps asking for its options after being refused | It is approved 10 minutes after connecting it, and starts to send | `server/src/receiver/caller.rs` |
| [ ] | It sends the punches it had from before | Punch before approving it. They appear after approving it | `ATTLOGStamp` in `server/src/receiver/options.rs` |
| [ ] | It sends only punches, and nothing else | The log never says *something that isn't a punch was thrown away* after enrolling someone on it | `TransFlag` in `server/src/receiver/options.rs` |
| [ ] | It sends an upload again after an error | Stop PostgreSQL, punch, and start it. The punch appears | `server/src/receiver/refusal.rs` |
| [ ] | It accepts a count that includes repeated and unreadable lines | It doesn't send the same upload over and over | `server/src/receiver/upload.rs` |
| [ ] | Its uploads are under 5 MB | After an outage with all its punches in memory, the log never says *an upload is too large* | `Limits` in `server/src/receiver/mod.rs` |
| [ ] | Its codes are the ones we know | Each way of punching shows its own *Tipo* and *Método*, not *Otro* | `server/src/punches/codes.rs` |

If a line couldn't be read, it is in the table `unreadable_lines`. The rest of what to test, such as setting its clock from the server, is in [`design.md` §8](design.md#8-terminal-connection).
