# Spec Delta

## MODIFIED Requirements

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
