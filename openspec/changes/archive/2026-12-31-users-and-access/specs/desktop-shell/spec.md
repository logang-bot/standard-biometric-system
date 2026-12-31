# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
