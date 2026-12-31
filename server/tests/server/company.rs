use serde_json::json;
use server::activity::{Action, page_before};
use server::installation::{CompanyName, company_name, rename_company};
use sqlx::PgPool;

use crate::support::people::actor_in;

#[test]
fn its_name_has_1_to_100_characters() {
    assert_eq!(CompanyName::parse(" Illimani ").unwrap().as_str(), "Illimani");
    assert!(CompanyName::parse("Ñ").is_ok() && CompanyName::parse(&"ñ".repeat(100)).is_ok());
    for invalid in ["", "  ", &"a".repeat(101)] {
        assert!(CompanyName::parse(invalid).is_err(), "{invalid}");
    }
}

#[sqlx::test]
async fn a_new_name_is_recorded_and_the_same_one_is_not(pool: PgPool) {
    let insert = "INSERT INTO installation (company_name, recovery_code_hash) VALUES ('Illimani', 'hash')";
    sqlx::query(insert).execute(&pool).await.unwrap();
    let actor = actor_in(&pool).await;
    for name in ["Illimani", "Comercial Illimani", " Comercial Illimani "] {
        rename_company(&actor, &CompanyName::parse(name).unwrap()).await.unwrap();
    }
    assert_eq!(company_name(&pool).await.unwrap(), "Comercial Illimani");
    let history = page_before(&pool, None).await.unwrap().entries;
    assert_eq!((history.len(), history[0].action), (1, Action::CompanyRenamed));
    assert_eq!(history[0].before, Some(json!({ "name": "Illimani" })));
    assert_eq!(history[0].after, Some(json!({ "name": "Comercial Illimani" })));
}
