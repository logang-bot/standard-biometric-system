use serde_json::json;
use server::access::session;
use server::activity::{Action, Actor, page_before};
use server::name::InvalidName;
use server::users::{
    InvalidUsername, NewUser, PersonName, Role, User, UserChanges, UserError, Username, change, create,
    give_temporary_password, list,
};
use sqlx::PgPool;

use crate::support::people::{DEACTIVATE, actor_in, change_user, insert_user, password_hash, session_of};

fn username(text: &str) -> Username {
    Username::parse(text).unwrap()
}

fn role(role: Role) -> UserChanges {
    UserChanges { role: Some(role), ..UserChanges::default() }
}

fn active(active: bool) -> UserChanges {
    UserChanges { active: Some(active), ..UserChanges::default() }
}

async fn new_user(called: &str) -> NewUser {
    let name = PersonName::parse("Luis Vargas").unwrap();
    NewUser { name, username: username(called), role: Role::Hr, password_hash: password_hash().await.into() }
}

async fn actions(pool: &PgPool) -> Vec<Action> {
    page_before(pool, None).await.unwrap().entries.into_iter().map(|entry| entry.action).collect()
}

#[test]
fn a_username_has_3_to_30_of_the_allowed_letters() {
    assert_eq!(username("  Ana.Rojas ").as_str(), "ana.rojas");
    for valid in ["ana", "a-b_c.9", &"a".repeat(30)] {
        assert_eq!(username(valid).as_str(), valid);
    }
    for invalid in ["", "ab", "ana rojas", "ñato", "josé", "ana@rojas", &"a".repeat(31)] {
        assert_eq!(Username::parse(invalid), Err(InvalidUsername), "{invalid}");
    }
}

#[test]
fn a_name_has_1_to_60_characters() {
    assert_eq!(PersonName::parse(" Ana Rojas ").unwrap().as_str(), "Ana Rojas");
    assert!(PersonName::parse("Ñ").is_ok() && PersonName::parse(&"ñ".repeat(60)).is_ok());
    for invalid in ["", "   ", "Ana\nRojas", &"a".repeat(61)] {
        assert_eq!(PersonName::parse(invalid), Err(InvalidName), "{invalid}");
    }
}

#[sqlx::test]
async fn a_new_user_is_active_with_a_temporary_password(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let luis = create(&actor, &new_user("luis.vargas").await).await.unwrap();
    let expected = User {
        id: luis.id,
        username: "luis.vargas".into(),
        name: "Luis Vargas".into(),
        role: Role::Hr,
        active: true,
        password_is_temporary: true,
    };
    assert_eq!(luis, expected);
    let history = page_before(&pool, None).await.unwrap().entries;
    let values = json!({ "name": "Luis Vargas", "username": "luis.vargas", "role": "hr", "active": true });
    assert_eq!((history[0].action, &history[0].before), (Action::UserCreated, &None));
    assert_eq!((history[0].subject.as_deref(), history[0].after.as_ref()), (Some("Luis Vargas"), Some(&values)));
}

#[sqlx::test]
async fn a_username_is_of_one_person_even_if_they_are_deactivated(pool: PgPool) {
    let actor = actor_in(&pool).await;
    insert_user(&pool, "ana.rojas", Role::Hr).await;
    let taken = create(&actor, &new_user("Ana.Rojas").await).await;
    assert!(matches!(taken, Err(UserError::UsernameTaken)), "{taken:?}");
    change_user(&pool, "ana.rojas", DEACTIVATE).await;
    assert!(matches!(create(&actor, &new_user("ana.rojas").await).await, Err(UserError::UsernameTaken)));

    let luis = create(&actor, &new_user("luis").await).await.unwrap();
    let to_ana = UserChanges { username: Some(username("ana.rojas")), ..UserChanges::default() };
    assert!(matches!(change(&actor, luis.id, &to_ana).await, Err(UserError::UsernameTaken)));
    assert_eq!(actions(&pool).await, [Action::UserCreated]);
}

#[sqlx::test]
async fn editing_records_only_what_changed_and_keeps_the_sessions(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let key = session_of(&pool, "ana.roja", Role::Hr).await;
    let id = insert_user(&pool, "ana.roja", Role::Hr).await;
    let changes = UserChanges { username: Some(username("ana.rojas")), role: Some(Role::ReadOnly), ..active(true) };
    let changed = change(&actor, id, &changes).await.unwrap();
    assert!(changed.has_changed && changed.user.username == "ana.rojas");

    let history = page_before(&pool, None).await.unwrap().entries;
    assert_eq!(history[0].before, Some(json!({ "username": "ana.roja", "role": "hr" })));
    assert_eq!(history[0].after, Some(json!({ "username": "ana.rojas", "role": "read_only" })));
    assert_eq!(session::find(&pool, &key).await.unwrap().unwrap().user, changed.user);
}

#[sqlx::test]
async fn saving_the_same_changes_nothing(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let id = insert_user(&pool, "ana", Role::Hr).await;
    let same = UserChanges { name: Some(PersonName::parse("ana").unwrap()), ..role(Role::Hr) };
    assert!(!change(&actor, id, &same).await.unwrap().has_changed);
    assert!(!change(&actor, id, &UserChanges::default()).await.unwrap().has_changed);
    assert!(actions(&pool).await.is_empty());
    assert!(matches!(change(&actor, 999, &same).await, Err(UserError::NotFound)));
}

#[sqlx::test]
async fn a_deactivated_user_loses_their_sessions_and_can_come_back(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let key = session_of(&pool, "luis", Role::Hr).await;
    let id = insert_user(&pool, "luis", Role::Hr).await;
    change(&actor, id, &active(false)).await.unwrap();
    assert_eq!(session::find(&pool, &key).await.unwrap(), None);

    let back = change(&actor, id, &active(true)).await.unwrap().user;
    assert!(back.active && back.role == Role::Hr && !back.password_is_temporary);
    assert_eq!(session::find(&pool, &key).await.unwrap(), None, "the earlier session stays ended");
    assert_eq!(actions(&pool).await, [Action::UserReactivated, Action::UserDeactivated]);
}

#[sqlx::test]
async fn a_temporary_password_ends_the_sessions_and_is_recorded_without_values(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let key = session_of(&pool, "luis", Role::Hr).await;
    let id = insert_user(&pool, "luis", Role::Hr).await;
    assert!(give_temporary_password(&actor, id, "another hash").await.unwrap().password_is_temporary);
    assert_eq!(session::find(&pool, &key).await.unwrap(), None);
    let history = page_before(&pool, None).await.unwrap().entries;
    assert_eq!((history[0].action, history[0].subject.as_deref()), (Action::TemporaryPasswordGiven, Some("luis")));
    assert_eq!((&history[0].before, &history[0].after), (&None, &None));

    let own = give_temporary_password(&actor, actor.user_id, "another hash").await;
    assert!(matches!(own, Err(UserError::OwnPassword)));
    assert!(matches!(give_temporary_password(&actor, 999, "hash").await, Err(UserError::NotFound)));
}

#[sqlx::test]
async fn the_list_has_the_active_ones_first_by_name(pool: PgPool) {
    for name in ["zoe", "Álvaro", "beto", "ana"] {
        let insert = "INSERT INTO users (username, name, role, password_hash, password_is_temporary, active)
            VALUES (md5($1)::char(30), $1, 'hr', '', false, $1 <> 'ana')";
        sqlx::query(insert).bind(name).execute(&pool).await.unwrap();
    }
    let names: Vec<_> = list(&pool).await.unwrap().into_iter().map(|user| user.name).collect();
    assert_eq!(names, ["Álvaro", "beto", "zoe", "ana"]);
}

#[sqlx::test]
async fn the_last_active_admin_stays(pool: PgPool) {
    let actor = actor_in(&pool).await;
    insert_user(&pool, "luis", Role::Admin).await;
    change_user(&pool, "luis", DEACTIVATE).await;
    for refused in [active(false), role(Role::Hr)] {
        assert!(matches!(change(&actor, actor.user_id, &refused).await, Err(UserError::LastAdmin)));
    }
    assert!(actions(&pool).await.is_empty());

    insert_user(&pool, "marta", Role::Admin).await;
    assert_eq!(change(&actor, actor.user_id, &role(Role::Hr)).await.unwrap().user.role, Role::Hr);
}

#[sqlx::test]
async fn two_admins_who_deactivate_each_other_leave_one(pool: PgPool) {
    let (ana, luis) = (insert_user(&pool, "ana", Role::Admin).await, insert_user(&pool, "luis", Role::Admin).await);
    let (by_ana, by_luis) = (Actor { pool: &pool, user_id: ana }, Actor { pool: &pool, user_id: luis });
    let off = active(false);
    let (one, other) = tokio::join!(change(&by_ana, luis, &off), change(&by_luis, ana, &off));
    assert_eq!([one.is_ok(), other.is_ok()].iter().filter(|done| **done).count(), 1);
    assert_eq!(list(&pool).await.unwrap().iter().filter(|user| user.active).count(), 1);
}
