use chrono::{NaiveDate, NaiveDateTime};
use serde::Serialize;

use super::{Kind, Method};

/// A punch as a terminal sent it, with the terminal's own codes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NewPunch {
    /// Text, because the terminal may send zeros at the start.
    pub employee_number: String,
    pub local_time: NaiveDateTime,
    pub status: Option<i16>,
    pub method: Option<i16>,
}

/// A saved punch as the API gives it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Punch {
    pub id: i64,
    pub employee_number: String,
    pub local_time: NaiveDateTime,
    #[sqlx(rename = "status", try_from = "Option<i16>")]
    pub kind: Kind,
    #[sqlx(try_from = "Option<i16>")]
    pub method: Method,
    pub terminal_name: String,
}

/// The punches of one day, or no day when there are none left.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct DayOfPunches {
    pub day: Option<NaiveDate>,
    pub punches: Vec<Punch>,
}
