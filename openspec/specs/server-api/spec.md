# server-api Specification

## Purpose

How the attendance server is configured and reached: its settings, who may call its HTTP API, how it reports its own health, and the single format of its errors.

## Requirements

### Requirement: Runs on its own
The server SHALL be a program separate from the desktop application, and SHALL run without a window or a logged-in user interface. When asked to stop, it SHALL finish the requests in progress and exit.

#### Scenario: No application open
- **GIVEN** the desktop application is closed
- **WHEN** a client calls the health endpoint
- **THEN** the server answers

#### Scenario: Asked to stop
- **WHEN** the server receives the operating system's stop signal, or Ctrl+C
- **THEN** it answers the requests in progress, closes its database connections and exits without an error

### Requirement: Settings file
The server SHALL read its settings from a file: the database connection, the API's address and port, the terminals' address and port, and the log folder. If the file is missing or a value isn't valid, the server SHALL NOT start, and SHALL name the file and the setting that is wrong.

#### Scenario: Valid settings
- **WHEN** the server starts with a valid settings file
- **THEN** it listens on the addresses and ports in the file

#### Scenario: Missing file
- **WHEN** the server starts and the settings file doesn't exist
- **THEN** it exits with an error that gives the path it looked for

#### Scenario: Invalid value
- **GIVEN** the settings file has a port of `99999`
- **WHEN** the server starts
- **THEN** it exits with an error that names that setting

#### Scenario: Port in use
- **GIVEN** another program is using the API's port or the terminals' port
- **WHEN** the server starts
- **THEN** it exits with an error that gives the address and port

#### Scenario: Settings from before the terminals
- **GIVEN** the settings file doesn't have the terminals' address
- **WHEN** the server starts
- **THEN** it exits with an error that names the missing setting

### Requirement: Passwords are never shown
The server SHALL NOT write the database password to its log, its console or any response, including in error messages.

#### Scenario: Connection error
- **GIVEN** the settings have a wrong database password
- **WHEN** the server fails to connect
- **THEN** the log says that the database refused the user, and contains neither the password nor the full connection address

### Requirement: Only this PC
The API SHALL accept connections only from the same PC. In this version the server SHALL refuse to start with an API address that other PCs could reach.

#### Scenario: Request from another PC
- **GIVEN** another device on the network knows this PC's address and the API's port
- **WHEN** it tries to connect
- **THEN** the connection is refused

#### Scenario: Address open to the network
- **GIVEN** the settings have the API address `0.0.0.0`
- **WHEN** the server starts
- **THEN** it exits with an error saying that this version only accepts an address of the same PC

### Requirement: Allowed browser origins
The server SHALL accept requests made by a web page only from the application's own window, on Windows and Linux, and in development builds also from the local development page. Any other origin SHALL get status 403 and code `forbidden_origin`.

#### Scenario: Application window
- **WHEN** a request arrives from the application's window on Windows or on Linux
- **THEN** it is accepted

#### Scenario: Another web page
- **WHEN** a web page opened in a browser on this PC calls the API
- **THEN** the response is 403 with code `forbidden_origin`

#### Scenario: Web page that pretends to be this PC
- **GIVEN** a web page has made its own domain point to this PC's address
- **WHEN** it calls the API
- **THEN** the response is 403 with code `forbidden_origin`

#### Scenario: Development page in a release build
- **GIVEN** a release build of the server
- **WHEN** a request arrives from the local development page
- **THEN** the response is 403 with code `forbidden_origin`

### Requirement: Health endpoint
`GET /api/health` SHALL answer with status 200 whenever the server is running, without needing a session. The answer SHALL have the server's version, the database's state and, when it is connected, its schema version.

#### Scenario: Database connected
- **WHEN** the health endpoint is called while the database is connected
- **THEN** the response is 200 with the server's version, the state `connected` and the schema version

#### Scenario: Database unavailable
- **WHEN** the health endpoint is called while the database is stopped
- **THEN** the response is 200 with the state `unavailable` and no schema version

#### Scenario: Nobody has logged in
- **WHEN** the health endpoint is called without a session
- **THEN** the response is the same, and has nothing about users, terminals or punches

### Requirement: One error format
Every error response SHALL be a JSON `error` object with a stable `code` and a `message` for developers. Unexpected failures SHALL have status 500 and code `internal`, with the details only in the server's log.

#### Scenario: Unknown address
- **WHEN** a client requests an API path that doesn't exist
- **THEN** the response is 404 with code `not_found`

#### Scenario: Unexpected failure
- **WHEN** a request fails for an unexpected reason
- **THEN** the response is 500 with code `internal`, without SQL, file paths or internal details, and these are in the server's log

#### Scenario: Database needed but unavailable
- **GIVEN** the database is not connected
- **WHEN** a client calls an endpoint that needs it
- **THEN** the response is 503 with code `database_unavailable`

### Requirement: Log files
The server SHALL write a log file for each day in the folder given in its settings, and SHALL keep the last 14.

#### Scenario: Old files
- **GIVEN** the log folder has files of the last 14 days
- **WHEN** a new day's file is created
- **THEN** the oldest file is removed
