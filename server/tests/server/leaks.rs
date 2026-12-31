//! Secrets are neither in the log nor in the database, whatever happens.

use serde_json::{Value, json};
use server::access::SessionKey;
use sqlx::PgPool;

use crate::support::api_side::{ApiPort, code};
use crate::support::log::CapturedLog;

const FIRST: &str = "primera-clave-secreta";
const SECOND: &str = "segunda-clave-secreta";
const TEMPORARY: &str = "clave-temporal-secreta";
const WRONG: &str = "clave-equivocada-secreta";
const PASSWORD_AS_USERNAME: &str = "clave-en-otro-campo";

/// What anyone got from the API and nobody should find elsewhere.
struct Secrets(Vec<String>);

impl Secrets {
    fn add_from(&mut self, answer: &Value) {
        let given = ["key", "recoveryCode"].iter().filter_map(|field| answer[field].as_str());
        self.0.extend(given.flat_map(|secret| [secret.to_owned(), secret.replace('-', "")]));
    }

    fn assert_not_in(&self, text: &str) {
        for secret in &self.0 {
            assert!(!text.contains(secret.as_str()), "{secret} is in:\n{text}");
        }
    }
}

async fn every_table(pool: &PgPool) -> String {
    let tables = "SELECT string_agg(query_to_xml(format('SELECT * FROM %I', table_name), true, false, '')::text, '')
        FROM information_schema.tables WHERE table_schema = 'public'";
    sqlx::query_scalar(tables).fetch_one(pool).await.unwrap()
}

/// Asks for everything that takes or gives a secret, right and wrong.
async fn use_every_secret(pool: &PgPool) -> Secrets {
    let mut secrets = Secrets([FIRST, SECOND, TEMPORARY, WRONG, PASSWORD_AS_USERNAME].map(String::from).to_vec());
    let api = ApiPort::open(pool).await.without_session();
    sqlx::query("UPDATE users SET active = false").execute(pool).await.unwrap();
    let ana = json!({ "companyName": "Illimani", "name": "Ana", "username": "ana", "password": FIRST });
    let done = api.ask("POST /api/setup", ana).await.1;
    let recovery = json!({ "code": done["recoveryCode"], "username": "ana", "newPassword": SECOND });
    let recovered = api.ask("POST /api/recovery", recovery.clone()).await.1;
    assert_eq!(code(&api.ask("POST /api/recovery", recovery).await).1, "wrong_recovery_code");
    let opened = api.ask("POST /api/session", json!({ "username": "ana", "password": SECOND })).await.1;
    for username in ["ana", PASSWORD_AS_USERNAME] {
        api.ask("POST /api/session", json!({ "username": username, "password": WRONG })).await;
        api.ask("POST /api/session", json!({ "username": [username], "password": [WRONG] })).await;
    }
    [&done, &recovered, &opened].into_iter().for_each(|answer| secrets.add_from(answer));
    let api = api.with_key(SessionKey::from(opened["key"].as_str().unwrap()));
    secrets.add_from(&use_secrets_with_a_session(&api).await);
    secrets
}

async fn use_secrets_with_a_session(api: &ApiPort) -> Value {
    let luis = json!({ "name": "Luis", "username": "luis", "role": "hr", "password": TEMPORARY });
    let luis = api.ask("POST /api/users", luis).await.1;
    let address = format!("PUT /api/users/{}/password", luis["id"]);
    assert_eq!(api.ask(&address, json!({ "password": TEMPORARY })).await.0, 200);
    assert_eq!(api.ask(&address, json!({ "password": [TEMPORARY] })).await.0, 400);
    let change = json!({ "currentPassword": SECOND, "newPassword": FIRST });
    assert_eq!(api.ask("PUT /api/session/password", change).await.0, 200);
    assert_eq!(api.ask("POST /api/recovery-code", json!({ "currentPassword": WRONG })).await.0, 403);
    let another = api.ask("POST /api/recovery-code", json!({ "currentPassword": FIRST })).await;
    assert_eq!((another.0, api.ask("DELETE /api/session", Value::Null).await.0), (200, 204));
    another.1
}

#[sqlx::test]
async fn no_secret_is_in_the_log_or_in_any_table(pool: PgPool) {
    let log = CapturedLog::start();
    let secrets = use_every_secret(&pool).await;
    assert_eq!(secrets.0.len(), 5 + 3 * 2 + 3 * 2);
    secrets.assert_not_in(&log.text());
    let tables = every_table(&pool).await;
    assert!(tables.contains("Illimani") && tables.contains("argon2id"), "{tables}");
    secrets.assert_not_in(&tables);
}

#[sqlx::test]
async fn the_log_says_who_logs_in_and_out_by_their_number(pool: PgPool) {
    let log = CapturedLog::start();
    use_every_secret(&pool).await;
    let id: i64 = sqlx::query_scalar("SELECT id FROM users WHERE username = 'ana'").fetch_one(&pool).await.unwrap();
    let text = log.text();
    for said in ["the setup was done", "logged in", "logged out", "a password was recovered with the code"] {
        let line = text.lines().find(|line| line.contains(said)).unwrap_or_else(|| panic!("{said}: {text}"));
        assert!(line.contains(&format!("user_id={id}")) && !line.contains("ana"), "{line}");
    }
    assert!(text.contains("a login was refused"), "{text}");
}

#[sqlx::test]
async fn no_answer_has_a_hash(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    sqlx::query("INSERT INTO installation VALUES (true, 'Illimani', '$argon2id$')").execute(&pool).await.unwrap();
    let luis = json!({ "name": "Luis", "username": "luis", "role": "hr", "password": TEMPORARY });
    let created = api.ask("POST /api/users", luis).await.1;
    for path in ["/api/users", "/api/activity", "/api/company"] {
        let answer = format!("{created}{}", api.get(path).await.1);
        assert!(!answer.contains("argon2") && !answer.to_lowercase().contains("hash"), "{path}: {answer}");
    }
}
