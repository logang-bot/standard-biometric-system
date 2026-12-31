# development-setup Specification

## Purpose

What a developer can rely on in this repository: private and generated files stay out of it, and one command starts everything or checks everything, on Windows and on Linux.

## Requirements

### Requirement: Files kept out of the repository
Git SHALL ignore dependencies, build output, generated files, logs, local settings, passwords, certificates and private keys, and personal editor and assistant settings.

#### Scenario: After building everything
- **GIVEN** a clean copy of the repository
- **WHEN** the dependencies are installed, the server and the application are built, and both have been run
- **THEN** git shows no new or changed files

#### Scenario: Local settings with a password
- **WHEN** a developer creates `.env`, `server.toml` or a `.key` file anywhere in the project
- **THEN** git ignores it

### Requirement: Real attendance data kept out
Git SHALL ignore the local data folder and copies of the database, because they can contain personal data of real employees.

#### Scenario: Copy of a database
- **WHEN** a developer saves a database copy as `.dump`, `.backup` or `.sql.gz` in the project
- **THEN** git ignores it

#### Scenario: Recorded terminal messages
- **WHEN** messages recorded from a real terminal are saved in the local data folder
- **THEN** git ignores them

### Requirement: Needed files are not ignored
Git SHALL NOT ignore files that others need to build the project: dependency lock files, migrations, icons, example settings, the design documents, and the OpenSpec files and skills.

#### Scenario: Example settings
- **WHEN** `server/server.example.toml` or `.env.example` changes
- **THEN** git shows the change

#### Scenario: Lock files
- **WHEN** `Cargo.lock` or `package-lock.json` changes
- **THEN** git shows the change

### Requirement: Ignore rules are checked
The project's checks SHALL include a list of paths that must be ignored and a list of paths that must not, and SHALL fail if either is wrong.

#### Scenario: Rule removed by mistake
- **WHEN** the rule for `server.toml` is removed from `.gitignore`
- **THEN** the checks fail and name that path

### Requirement: Development database
One command SHALL create and start a PostgreSQL database for development, without administrator rights and without using or changing any other PostgreSQL database on the PC. Other commands SHALL stop it and delete it.

#### Scenario: First time
- **GIVEN** PostgreSQL is installed and its system service is stopped
- **WHEN** the developer runs the start command
- **THEN** a private database is created and started, and the development settings that point to it are written

#### Scenario: Already running
- **WHEN** the developer runs the start command and the database is already running
- **THEN** the command succeeds and changes nothing

#### Scenario: PostgreSQL not installed
- **WHEN** the developer runs the start command and PostgreSQL isn't installed
- **THEN** the command fails and says how to install it on that system

#### Scenario: Not reachable from outside
- **WHEN** another device on the network tries to connect to the development database
- **THEN** the connection is refused

### Requirement: One command to start
One command SHALL start the development database, the server and the application. When it ends, it SHALL stop what it started.

#### Scenario: Start and close
- **GIVEN** nothing is running
- **WHEN** the developer runs the command and later closes the application's window
- **THEN** all three start, and all three have stopped after the window closes

### Requirement: One command to check
One command SHALL run every check: the Rust tests, the type check, the linter, the UI tests and the script tests. It SHALL fail if any of them fails, and SHALL say which.

#### Scenario: One check fails
- **WHEN** one UI test fails and everything else passes
- **THEN** the command runs all the checks, fails, and names the UI tests

### Requirement: Checked on both systems
Every change sent to the repository SHALL be checked and built automatically on Windows and on Linux.

#### Scenario: Works on only one system
- **WHEN** a change passes on Linux and fails on Windows
- **THEN** the automatic check is shown as failed

### Requirement: Terminal simulator
One command SHALL start a program that behaves like a ZKTeco terminal: it introduces itself, waits to be approved, and then sends invented punches. It SHALL work the same on Windows and Linux, and SHALL be usable with several copies at once, each with its own serial number.

#### Scenario: From new to sending
- **GIVEN** the server is running and doesn't know the simulator
- **WHEN** the developer starts it and approves it in the application
- **THEN** it was *Pendiente* before the approval, and its punches appear in *Marcaciones* afterwards

#### Scenario: Server stopped
- **GIVEN** the simulator is sending punches
- **WHEN** the server stops for a while and returns
- **THEN** the simulator keeps the punches of that time and sends them when it can, and each one is in the list once

#### Scenario: Stopping it
- **WHEN** the developer stops the simulator
- **THEN** after 5 minutes the application shows that terminal as disconnected

### Requirement: Simulated situations
The simulator SHALL be able to send punches of earlier days, and to send every upload twice, so that both cases can be seen without a real terminal.

#### Scenario: Earlier days
- **WHEN** the developer starts it asking for 3 earlier days
- **THEN** it sends punches of those 3 days before the ones of today

#### Scenario: Repeated uploads
- **WHEN** the developer starts it asking for repeated uploads
- **THEN** it sends each upload twice, and the application shows each punch once

### Requirement: Terminals' port in development
The development settings SHALL have a terminals' address that only this PC can reach. A settings file from before this change SHALL get it without losing what it already has.

#### Scenario: Existing settings
- **GIVEN** a development settings file without the terminals' address
- **WHEN** the developer runs the start command of the database
- **THEN** the address is added, and the rest of the file stays the same
