use sqlx::PgPool;

/// One approved terminal with one punch, written without the server's code.
async fn save_one_punch(pool: &PgPool) {
    let terminal = "INSERT INTO terminals (serial_number, name, status) VALUES ('SIM0001', 'Entrada', 'approved')";
    let punch = "INSERT INTO punches (terminal_id, employee_number, local_time, instant)
        SELECT id, '17', '2026-12-28 08:33:10', '2026-12-28 12:33:10Z' FROM terminals";
    for statement in [terminal, punch] {
        sqlx::query(statement).execute(pool).await.unwrap();
    }
}

async fn saved(pool: &PgPool) -> Vec<(String, String)> {
    let every_punch = "SELECT employee_number, local_time::text FROM punches ORDER BY id";
    sqlx::query_as(every_punch).fetch_all(pool).await.unwrap()
}

#[sqlx::test]
async fn the_database_refuses_to_alter_a_punch(pool: PgPool) {
    save_one_punch(&pool).await;
    let before = saved(&pool).await;
    let attempts = [
        "UPDATE punches SET local_time = '2026-12-28 08:00:00'",
        "DELETE FROM punches",
        "TRUNCATE punches",
        "TRUNCATE terminals CASCADE",
    ];
    for attempt in attempts {
        let refused = sqlx::query(attempt).execute(&pool).await.unwrap_err().to_string();
        assert!(refused.contains("never changed or deleted"), "{attempt}: {refused}");
    }
    assert_eq!(before.len(), 1);
    assert_eq!(saved(&pool).await, before);
}
