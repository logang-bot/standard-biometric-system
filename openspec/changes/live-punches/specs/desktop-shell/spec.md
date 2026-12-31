# Spec Delta

## ADDED Requirements

### Requirement: Sections
The window SHALL have a navigation with the sections *Marcaciones*, *Terminales* and *Estado del sistema*, and SHALL open in *Marcaciones*. The navigation SHALL show which one is open, SHALL work with the keyboard, and SHALL be usable at every size the window allows.

#### Scenario: Opening the application
- **WHEN** the user opens the application
- **THEN** it shows *Marcaciones*, and the navigation marks it as the open section

#### Scenario: Changing section
- **WHEN** the user chooses *Terminales*
- **THEN** the window shows the terminals and the navigation marks that section

#### Scenario: Smallest window
- **GIVEN** the window has its smallest size
- **WHEN** the user goes through the three sections
- **THEN** each one can be reached and read without scrolling sideways, and has a name for screen readers

### Requirement: Server state in every section
The header SHALL show whether the application is connected to the server, in words, in every section.

#### Scenario: Server stops in another section
- **GIVEN** the user is in *Terminales*
- **WHEN** the server stops
- **THEN** the header shows *Sin conexión, reintentando…*

## MODIFIED Requirements

### Requirement: Supported platforms
The application SHALL run on Windows and on Linux with the same behavior. A requirement SHALL NOT depend on something only one of them has, unless it states the alternative for the other.

#### Scenario: Launch on Windows
- **WHEN** the application is launched on Windows with the server running
- **THEN** its window opens and its header shows *Conectado*

#### Scenario: Launch on Linux
- **WHEN** the application is launched on Linux with the server running
- **THEN** its window opens and its header shows *Conectado*

### Requirement: Independent of the server
The application SHALL open whether or not the server is running, and closing it SHALL NOT stop the server.

#### Scenario: Server not running
- **GIVEN** the server is stopped
- **WHEN** the user opens the application
- **THEN** the window opens and its header shows *Sin conexión, reintentando…*

#### Scenario: Closing the application
- **GIVEN** the application and the server are running
- **WHEN** the user closes the application
- **THEN** the server keeps running and answering requests

### Requirement: System status screen
The section *Estado del sistema* SHALL show the state of the server and of the database as text, and SHALL update both without the user doing anything. While the server can't be reached, the database SHALL be shown as *Desconocido*.

#### Scenario: Everything works
- **WHEN** the server is reachable and connected to the database
- **THEN** the section shows *Servidor: Conectado* and *Base de datos: Conectada*

#### Scenario: Database stops
- **GIVEN** both are shown as connected
- **WHEN** the database stops
- **THEN** within 10 seconds the section shows *Base de datos: Sin conexión, reintentando…* while the server is still shown as connected

#### Scenario: Server stops and returns
- **GIVEN** both are shown as connected
- **WHEN** the server stops and later starts again
- **THEN** the section shows *Servidor: Sin conexión, reintentando…* and *Base de datos: Desconocido*, and then both as connected again

#### Scenario: Seen for the first time
- **GIVEN** the user has been in *Marcaciones* since the application opened
- **WHEN** they open *Estado del sistema*
- **THEN** it shows the current state of both at once
