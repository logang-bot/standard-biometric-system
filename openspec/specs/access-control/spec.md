# access-control Specification

## Purpose

Who is using the application and what they may do, so that attendance data is seen only by people with an account, each change has a name on it, and a forgotten password never locks the company out.

## Requirements

### Requirement: Session needed
The API SHALL need an open session for everything, except the server's health, opening the live channel, knowing whether the setup is needed, the setup itself, logging in and using the recovery code. Without one it SHALL answer 401 with code `session_required`, and change nothing.

#### Scenario: No session
- **WHEN** a program of this PC asks for the punches without a session
- **THEN** the response is 401 with code `session_required`, and has no data

#### Scenario: Invented session
- **WHEN** a request has a session key that the server never gave
- **THEN** the response is 401 with code `session_required`

#### Scenario: Database unavailable
- **GIVEN** a user has an open session
- **WHEN** the database stops and the application makes a request
- **THEN** the response is 503 with code `database_unavailable`, and the application doesn't ask to log in again

#### Scenario: Terminals
- **GIVEN** nobody has a session
- **WHEN** an approved terminal sends a punch
- **THEN** it is saved and answered with `OK`

### Requirement: What each role can do
Every user SHALL be able to see punches, terminals and the system's status, and to change their own password. Only an admin SHALL be able to approve and block terminals, manage users, see the activity history, and use *Ajustes*. The server SHALL refuse anything else with status 403 and code `forbidden_role`, whatever the application shows.

#### Scenario: HR sees the punches
- **WHEN** a user of HR opens *Marcaciones*
- **THEN** they see the same punches as an admin

#### Scenario: Request that the application doesn't offer
- **WHEN** a request with the session of a user of HR or read-only tries to approve a terminal
- **THEN** the response is 403 with code `forbidden_role`, and the terminal stays pending

#### Scenario: Read-only asks for the history
- **WHEN** a request with the session of a read-only user asks for the activity history or the list of users
- **THEN** the response is 403 with code `forbidden_role`

### Requirement: Login
A user SHALL log in with their username and password. Capitals and spaces at the ends of the username SHALL NOT matter. When they don't match an active user, the answer SHALL be the same whatever the reason, with code `wrong_credentials`, and SHALL take about the same time.

#### Scenario: Right password
- **WHEN** *Ana* writes her username and her password
- **THEN** the application opens in *Marcaciones*, and the header shows her name

#### Scenario: Username with capitals
- **GIVEN** a user has the username `ana.rojas`
- **WHEN** they write `Ana.Rojas` and their password
- **THEN** they are logged in

#### Scenario: Nobody can tell which part is wrong
- **WHEN** someone tries an active user with a wrong password, a deactivated user with the right one, and a username that doesn't exist
- **THEN** the three get the same answer, *El usuario o la contraseña no son correctos*

#### Scenario: What was written
- **WHEN** a login is refused, because something doesn't match or has to wait
- **THEN** the username stays written, the password is cleared, and the focus is on the password

#### Scenario: Could not be checked
- **WHEN** the login fails because the server or the database doesn't answer
- **THEN** the application says so, and both the username and the password stay written

#### Scenario: Field missing
- **WHEN** someone confirms with the username or the password empty
- **THEN** nothing is sent, so it doesn't count as a wrong attempt, each empty field says what is missing, and the focus is on the first one

### Requirement: Wait after wrong attempts
After 5 wrong passwords in a row for a username, whether it exists or not, that username SHALL be refused for 30 seconds with status 429 and code `too_many_attempts`, even with the right password. The recovery code SHALL have a count of its own. A right entry SHALL set its count back to zero. Wherever the application is told to wait, it SHALL say so for those 30 seconds and no longer, and SHALL send nothing meanwhile.

#### Scenario: Fifth wrong password
- **WHEN** a wrong password is written for the fifth time in a row
- **THEN** the application says to wait 30 seconds, and the right password is refused until they pass

#### Scenario: The wait is over
- **GIVEN** the login, the recovery, *Cambiar contraseña* or *Crear otro código* says to wait
- **WHEN** 30 seconds pass without anything being written
- **THEN** the text goes away, and its button can be used again

#### Scenario: Other users
- **GIVEN** one username is waiting
- **WHEN** another user logs in
- **THEN** they are logged in

#### Scenario: Looking at the recovery meanwhile
- **GIVEN** a username is waiting in the login
- **WHEN** someone opens *Olvidé mi contraseña* and returns before the 30 seconds pass
- **THEN** the username is still written, the password is empty, and the login still waits

#### Scenario: Not in a row
- **WHEN** four wrong passwords are followed by the right one, and later by another wrong one
- **THEN** nobody has to wait

#### Scenario: Username that doesn't exist
- **WHEN** a wrong password is written 5 times for a username that nobody has
- **THEN** it has to wait too, so that waiting doesn't tell whether it exists

#### Scenario: Many at once
- **WHEN** 20 wrong passwords for one username arrive at the same moment
- **THEN** no more than 5 are checked

### Requirement: Login each time the application opens
The application SHALL ask for the login each time it opens, and SHALL NOT keep the session, the password or the last username anywhere after its window closes.

#### Scenario: Closed and opened again
- **GIVEN** a user was logged in and closed the window
- **WHEN** the application is opened again
- **THEN** it asks for the login, with both fields empty

### Requirement: Closes when it isn't used
After 15 minutes without a click, a key or scrolling, the application SHALL end the session, hide everything and say why. When the same user logs in again, it SHALL open the section where they were. This SHALL NOT happen while a recovery code is on screen.

#### Scenario: Unattended PC
- **GIVEN** a user left *Terminales* open
- **WHEN** 15 minutes pass without use, even if punches keep arriving
- **THEN** the login is shown with *La sesión se cerró porque no se usó durante 15 minutos*, and no data stays in view

#### Scenario: Still in use
- **GIVEN** 14 minutes passed without use
- **WHEN** the user presses a key
- **THEN** the session stays open for another 15 minutes

#### Scenario: Said only once
- **GIVEN** the login says why the session was closed
- **WHEN** someone tries to log in, is refused, and writes again
- **THEN** it isn't said again

#### Scenario: PC asleep
- **GIVEN** the PC went to sleep with a session open
- **WHEN** it wakes after 15 minutes or more
- **THEN** the login is shown before anything else can be used

#### Scenario: Someone else logs in
- **GIVEN** the session of an admin was closed in *Usuarios*
- **WHEN** another user logs in
- **THEN** the application opens in *Marcaciones*, with nothing of the admin's session

### Requirement: Longest session
The server SHALL end every session 12 hours after its login, even if it is in use.

#### Scenario: Twelve hours
- **GIVEN** a user logged in 12 hours ago and is using the application
- **WHEN** they do anything
- **THEN** the login is shown with *Tu sesión terminó. Inicia sesión de nuevo*

### Requirement: Logging out
A user SHALL be able to end their session from the header, in any section. Its key SHALL stop working at once.

#### Scenario: Log out
- **WHEN** the user chooses *Cerrar sesión*
- **THEN** the login is shown, and a request with the key of that session gets `session_required`

#### Scenario: Server stopped
- **GIVEN** the server doesn't answer
- **WHEN** the user chooses *Cerrar sesión*
- **THEN** the login is shown all the same, and the application no longer has the key

### Requirement: Sessions survive a restart
A session SHALL stay open when the server or the database restarts, and the application SHALL go on by itself when they return.

#### Scenario: Server restarts
- **GIVEN** a user has *Marcaciones* open
- **WHEN** the server stops and starts again
- **THEN** the application reconnects and updates the list, without asking for the login

### Requirement: Several sessions
Several users, and the same user more than once, SHALL be able to have a session at the same time. Logging out SHALL end only the one that asks for it.

#### Scenario: Same user twice
- **GIVEN** a user has two sessions
- **WHEN** they log out in one
- **THEN** the other one still works

### Requirement: Changes to a user apply at once
When a user is deactivated or gets a temporary password, their sessions SHALL end at once. When their name or role changes, their open windows SHALL follow it by themselves.

#### Scenario: Deactivated while working
- **GIVEN** a user has *Marcaciones* open
- **WHEN** an admin deactivates them
- **THEN** within 2 seconds their window shows the login with *Tu sesión terminó. Inicia sesión de nuevo*

#### Scenario: No longer an admin
- **GIVEN** an admin has *Usuarios* open
- **WHEN** another admin changes their role to HR
- **THEN** their window goes to *Marcaciones*, without the sections for admins, and their session goes on

### Requirement: Valid passwords
A password SHALL have from 8 to 128 characters of any kind, and SHALL be kept exactly as written, spaces included. Wherever someone chooses one, they SHALL write it twice.

#### Scenario: Too short
- **WHEN** someone chooses a password of 7 characters
- **THEN** it is refused with code `invalid_password`, and the field says that it needs at least 8

#### Scenario: Different the second time
- **WHEN** the two passwords aren't the same
- **THEN** nothing is sent, and the second field says so

#### Scenario: Spaces and accents
- **WHEN** someone chooses ` café con leche ` as their password
- **THEN** it works only when it is written with the same spaces and accent

### Requirement: Temporary password is replaced
A user whose password is temporary SHALL choose their own after logging in. Until then the server SHALL refuse everything else, except logging out, with status 403 and code `password_change_required`. The new one SHALL be different from the temporary one.

#### Scenario: First login
- **GIVEN** an admin created a user with a temporary password
- **WHEN** the user logs in with it
- **THEN** the application asks them to choose their own, and only opens afterwards

#### Scenario: Same password again
- **WHEN** they choose the temporary password as their own
- **THEN** it is refused with code `same_password`

#### Scenario: Window closed before choosing
- **GIVEN** the user logged in with the temporary password and closed the window
- **WHEN** they log in with it again
- **THEN** it still works, and they are asked again

#### Scenario: Request that skips it
- **WHEN** a request with that session asks for the punches
- **THEN** the response is 403 with code `password_change_required`

### Requirement: Changing one's own password
A user SHALL be able to change their password from the header, writing the current one. Their other sessions SHALL end, and the one they are using SHALL go on. A wrong current password SHALL be refused with code `wrong_password` and count as a wrong attempt of that user.

#### Scenario: Changed
- **GIVEN** a user has two sessions
- **WHEN** they change their password in one of them
- **THEN** that one goes on, the other one ends, and only the new password works from then on

#### Scenario: Wrong current password
- **WHEN** they write a wrong current password
- **THEN** nothing changes, and the field says that it isn't the current one

#### Scenario: Closed while it was being saved
- **GIVEN** the new password was sent and the server hasn't answered yet
- **WHEN** the user closes the dialog, and the server saves it
- **THEN** the application says that the password changed, because the earlier one no longer works

### Requirement: Recovery code
With the right recovery code, anyone SHALL be able to choose a new password for an active admin, whose username they write. It SHALL end the sessions of that admin and open a new one. The code SHALL then stop working, and another SHALL be shown. Capitals, spaces and dashes in the code SHALL NOT matter. Before asking for anything, the screen SHALL say what someone who isn't an admin has to do, and that the code is the last one that was written down.

#### Scenario: The only admin forgot the password
- **WHEN** they write the code, their username and a new password twice
- **THEN** the application shows a new code, and then opens with their session

#### Scenario: Used code
- **GIVEN** a code was used
- **WHEN** it is written again
- **THEN** it is refused with status 403 and code `wrong_recovery_code`

#### Scenario: How it is written
- **GIVEN** the code is `K7QF-9XHM-2RTW`
- **WHEN** someone writes `k7qf 9xhm2rtw`
- **THEN** it is accepted

#### Scenario: Not an active admin
- **WHEN** the code is right and the username is of a user of HR, of a deactivated admin or of nobody
- **THEN** it is refused with status 409 and code `not_an_admin`, no password changes, and the code still works

#### Scenario: Wrong code
- **WHEN** the code is wrong
- **THEN** the answer is `wrong_recovery_code`, whatever the username is

### Requirement: Recovery code shown once
A recovery code SHALL be random, SHALL have 12 characters in groups of four without the ones that are easily confused, and SHALL be shown only when it is created, with the admin's username. It SHALL stay on screen until someone confirms having written it down. When it takes the place of another one, it SHALL say that it is new and that the earlier one no longer works.

#### Scenario: Written down
- **WHEN** a new code is on screen
- **THEN** it closes only with *Ya lo anoté*, not with Esc or a click outside

#### Scenario: Takes the place of another
- **GIVEN** an admin has a code on paper
- **WHEN** they use it, or ask for another one in *Ajustes*
- **THEN** the title is *Nuevo código de recuperación*, and it says to cross out the earlier one

#### Scenario: First code
- **WHEN** the setup of a new installation ends
- **THEN** the title is *Código de recuperación*, and nothing is said about an earlier one

#### Scenario: Window closed before writing it down
- **GIVEN** the window was closed with the code on screen
- **WHEN** the admin logs in
- **THEN** the code can't be seen again, and they can create another one in *Ajustes*

### Requirement: Another recovery code
An admin SHALL be able to create another recovery code in *Ajustes*, writing their own password. The earlier one SHALL stop working.

#### Scenario: Lost paper
- **WHEN** an admin asks for another code and writes their password
- **THEN** the new code is shown and works, and the earlier one doesn't

#### Scenario: Wrong password
- **WHEN** the password they write is wrong
- **THEN** it is refused with code `wrong_password`, and the earlier code still works

### Requirement: Secrets are never shown
Passwords, recovery codes and session keys SHALL be stored so that they can't be read back, and SHALL NOT be in the log, in an error, or in the activity history. A username that nobody has SHALL NOT be in the log either, because people write their password in that field by mistake.

#### Scenario: Looking at the database
- **WHEN** someone reads every table
- **THEN** there is no password, recovery code or session key that can be used

#### Scenario: Password in the wrong field
- **WHEN** someone writes their password as the username
- **THEN** the log says that a login was refused, without what was written

#### Scenario: Request that isn't valid
- **WHEN** a login arrives with a number in place of the text of the password
- **THEN** the response is 400 with code `bad_request`, and the number is neither in it nor in the log

### Requirement: Problems before the login
While the server or the database can't be reached, the login, the recovery and the setup SHALL say in Spanish which of the two it is, what is happening and what to do, with the words of *Estado del sistema*, and SHALL go on by themselves when it is solved. What only whoever looks after the PC can solve SHALL say to tell them.

#### Scenario: Server stopped
- **GIVEN** the server is stopped
- **WHEN** the application is opened
- **THEN** it says that the attendance service isn't answering and that it must be started, and shows the login by itself when it answers

#### Scenario: Database stops with something written
- **GIVEN** a username is written in the login
- **WHEN** the database stops and returns
- **THEN** the warning appears and goes away, and the username is still written

#### Scenario: Only the question about the setup fails
- **GIVEN** the server and the database answer
- **WHEN** the application can't find out whether the setup is needed
- **THEN** it asks again by itself every few seconds, and shows the setup or the login when it knows
