use chrono::{NaiveDate, NaiveDateTime};
use sqlx::{PgConnection, PgPool};

use super::{DayOfPunches, NewPunch, Punch, TIME_ZONE};

/// Gives how many punches were new in each day.
const INSERT_PUNCHES: &str = "
    WITH added AS (
        INSERT INTO punches (terminal_id, employee_number, local_time, instant, status, method)
        SELECT $1, employee_number, local_time, local_time AT TIME ZONE $2, status, method
        FROM unnest($3::text[], $4::timestamp[], $5::smallint[], $6::smallint[])
            WITH ORDINALITY AS sent (employee_number, local_time, status, method, position)
        ORDER BY position
        ON CONFLICT DO NOTHING
        RETURNING local_time::date AS day
    )
    SELECT day, count(*) FROM added GROUP BY day ORDER BY day";

/// Everything a terminal sent in one message.
pub struct Upload<'a> {
    pub terminal_id: i64,
    pub punches: &'a [NewPunch],
    pub unreadable: &'a [String],
}

#[derive(Debug, PartialEq, Eq)]
pub struct Saved {
    pub new: usize,
    pub repeated: usize,
    /// The days that have new punches.
    pub days: Vec<NaiveDate>,
}

/// Saves all of it, or nothing if any part fails.
pub async fn save_upload(pool: &PgPool, upload: &Upload<'_>) -> Result<Saved, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    let new_by_day = insert_punches(&mut transaction, upload).await?;
    insert_unreadable_lines(&mut transaction, upload).await?;
    transaction.commit().await?;
    let new = new_by_day.iter().map(|(_, new)| *new as usize).sum();
    let days = new_by_day.into_iter().map(|(day, _)| day).collect();
    Ok(Saved { new, repeated: upload.punches.len() - new, days })
}

/// The database decides which ones are repeated, so two uploads at once can't
/// save the same one twice.
async fn insert_punches(
    connection: &mut PgConnection,
    upload: &Upload<'_>,
) -> Result<Vec<(NaiveDate, i64)>, sqlx::Error> {
    let columns = Columns::of(upload.punches);
    let query = sqlx::query_as(INSERT_PUNCHES).bind(upload.terminal_id).bind(TIME_ZONE);
    let query = query.bind(columns.employee_numbers).bind(columns.local_times);
    query.bind(columns.statuses).bind(columns.methods).fetch_all(connection).await
}

/// The punches by column, as PostgreSQL's `unnest` takes them.
struct Columns<'a> {
    employee_numbers: Vec<&'a str>,
    local_times: Vec<NaiveDateTime>,
    statuses: Vec<Option<i16>>,
    methods: Vec<Option<i16>>,
}

impl<'a> Columns<'a> {
    fn of(punches: &'a [NewPunch]) -> Self {
        Self {
            employee_numbers: punches.iter().map(|punch| punch.employee_number.as_str()).collect(),
            local_times: punches.iter().map(|punch| punch.local_time).collect(),
            statuses: punches.iter().map(|punch| punch.status).collect(),
            methods: punches.iter().map(|punch| punch.method).collect(),
        }
    }
}

async fn insert_unreadable_lines(connection: &mut PgConnection, upload: &Upload<'_>) -> Result<(), sqlx::Error> {
    let insert = "INSERT INTO unreadable_lines (terminal_id, line) SELECT $1, unnest($2::text[])";
    sqlx::query(insert).bind(upload.terminal_id).bind(upload.unreadable).execute(connection).await?;
    Ok(())
}

/// The day that it is now in Bolivia, even if it has no punches yet.
pub async fn of_today(pool: &PgPool) -> Result<DayOfPunches, sqlx::Error> {
    let today = sqlx::query_scalar("SELECT (now() AT TIME ZONE $1)::date").bind(TIME_ZONE);
    of_day(pool, today.fetch_one(pool).await?).await
}

/// The punches of a day, with the newest first.
pub async fn of_day(pool: &PgPool, day: NaiveDate) -> Result<DayOfPunches, sqlx::Error> {
    let of_day = "SELECT punches.id, employee_number, local_time, punches.status, method,
            COALESCE(name, serial_number) AS terminal_name
        FROM punches JOIN terminals ON terminals.id = terminal_id
        WHERE local_time >= $1 AND local_time < $1 + 1
        ORDER BY local_time DESC, punches.id DESC";
    let punches: Vec<Punch> = sqlx::query_as(of_day).bind(day).fetch_all(pool).await?;
    Ok(DayOfPunches { day: Some(day), punches })
}

/// The last day before another one that has punches, or no day.
pub async fn of_last_day_before(pool: &PgPool, day: NaiveDate) -> Result<DayOfPunches, sqlx::Error> {
    let last_day = "SELECT max(local_time)::date FROM punches WHERE local_time < $1";
    match sqlx::query_scalar(last_day).bind(day).fetch_one(pool).await? {
        Some(last_day) => of_day(pool, last_day).await,
        None => Ok(DayOfPunches { day: None, punches: Vec::new() }),
    }
}
