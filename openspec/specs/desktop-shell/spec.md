# desktop-shell Specification

## Purpose

The desktop application people open to use the attendance system: one window on Windows or Linux that finds the server and always shows whether the system is working.

## Requirements

### Requirement: Supported platforms
The application SHALL run on Windows and on Linux with the same behavior. A requirement SHALL NOT depend on something only one of them has, unless it states the alternative for the other.

#### Scenario: Launch on Windows
- **WHEN** the application is launched on Windows with the server running
- **THEN** its window opens and its header shows *Conectado*

#### Scenario: Launch on Linux
- **WHEN** the application is launched on Linux with the server running
- **THEN** its window opens and its header shows *Conectado*

### Requirement: One running copy
Only one copy of the application SHALL run at a time for each user of the PC. Launching it again SHALL bring the open window to the front.

#### Scenario: Second launch
- **GIVEN** the application is running and minimized
- **WHEN** the user launches it again
- **THEN** no second copy starts, and the existing window is restored and focused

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

### Requirement: Server address setting
The application SHALL read the server's address from its own settings file, and SHALL use `http://127.0.0.1:8080` when there is none. In this version only an address of the same PC SHALL be accepted.

#### Scenario: No settings file
- **WHEN** the application starts without a settings file
- **THEN** it connects to `http://127.0.0.1:8080`

#### Scenario: Another port
- **GIVEN** the settings file has the address `http://127.0.0.1:9000`
- **WHEN** the application starts
- **THEN** it connects to that address

#### Scenario: Address that can't be used
- **GIVEN** the settings file is damaged, or its address is not valid or belongs to another PC
- **WHEN** the application starts
- **THEN** the window shows a Spanish message that names the settings file and says what is wrong with it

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

### Requirement: Help for each problem
For every state other than connected, the status screen SHALL say in Spanish what is happening and what the user can do.

#### Scenario: Server not reachable
- **WHEN** the server can't be reached
- **THEN** the screen explains that the attendance service isn't answering and that it must be started

#### Scenario: Database from a newer version
- **WHEN** the server reports that the database was created by a newer version
- **THEN** the screen says that the server must be updated, and that no data was changed

### Requirement: Reduced motion
When the operating system asks for reduced motion, the application SHALL show no animations or transitions.

#### Scenario: Reduced motion on
- **GIVEN** the operating system's reduced motion setting is on
- **WHEN** a state changes on the screen
- **THEN** the change appears at once, without a transition

### Requirement: Sections
Once a user has logged in, the window SHALL have a navigation with the sections *Marcaciones*, *Terminales* and *Estado del sistema*, and for an admin also *Usuarios*, *Historial* and *Ajustes*. It SHALL open in *Marcaciones*. The navigation SHALL show which one is open, SHALL work with the keyboard, and SHALL be usable at every size the window allows.

#### Scenario: Opening the application
- **WHEN** the user opens the application and logs in
- **THEN** it shows *Marcaciones*, and the navigation marks it as the open section

#### Scenario: Changing section
- **WHEN** the user chooses *Terminales*
- **THEN** the window shows the terminals and the navigation marks that section

#### Scenario: Smallest window
- **GIVEN** the window has its smallest size and the user is an admin
- **WHEN** they go through the six sections
- **THEN** each one can be reached and read without scrolling sideways, and has a name for screen readers

#### Scenario: HR or read-only
- **WHEN** a user who isn't an admin logs in
- **THEN** the navigation has only *Marcaciones*, *Terminales* and *Estado del sistema*

### Requirement: Server state in every section
The header SHALL show whether the application is connected to the server, in words, in every section, and also in the setup and in the login.

#### Scenario: Server stops in another section
- **GIVEN** the user is in *Terminales*
- **WHEN** the server stops
- **THEN** the header shows *Sin conexión, reintentando…*

#### Scenario: Before the login
- **GIVEN** nobody has logged in
- **WHEN** the application is open and connected to the server
- **THEN** the header shows *Conectado*, and no user

### Requirement: Who is using the application
While there is a session, the header SHALL show the user's name and role in every section, and SHALL offer *Cambiar contraseña* and *Cerrar sesión*. It SHALL work with the keyboard and at every size the window allows.

#### Scenario: Name and role
- **WHEN** *Ana*, of HR, logs in
- **THEN** the header shows *Ana* and *Recursos Humanos*

#### Scenario: With the keyboard
- **WHEN** the user opens the menu of the header with the keyboard and presses Esc
- **THEN** it closes, and the focus returns to where it was

#### Scenario: Long name in the smallest window
- **GIVEN** the user's name has 60 characters
- **WHEN** the window has its smallest size
- **THEN** the name is cut, the state of the server can still be read, and nothing scrolls sideways
