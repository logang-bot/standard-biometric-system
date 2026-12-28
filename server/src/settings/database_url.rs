use std::fmt;
use std::str::FromStr;

use serde::{Deserialize, Deserializer, de::Error};
use sqlx::postgres::PgConnectOptions;

pub(super) const EXPECTED: &str = "must be a PostgreSQL address, such as \
    postgres://user:password@127.0.0.1:5432/attendance, with the special characters \
    of the password percent-encoded";

/// The database's address. Printing it in any way leaves out the password.
#[derive(Clone)]
pub struct DatabaseUrl(PgConnectOptions);

impl DatabaseUrl {
    pub fn parse(text: &str) -> Result<Self, &'static str> {
        let is_postgres = text.starts_with("postgres://") || text.starts_with("postgresql://");
        let options = PgConnectOptions::from_str(text).map_err(|_| EXPECTED)?;
        if is_postgres { Ok(Self(options)) } else { Err(EXPECTED) }
    }

    pub fn options(&self) -> &PgConnectOptions {
        &self.0
    }
}

impl From<PgConnectOptions> for DatabaseUrl {
    fn from(options: PgConnectOptions) -> Self {
        Self(options)
    }
}

impl fmt::Display for DatabaseUrl {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        let (host, port) = (self.0.get_host(), self.0.get_port());
        let database = self.0.get_database().unwrap_or("the default database");
        write!(f, "{database} at {host}:{port} as {}", self.0.get_username())
    }
}

impl fmt::Debug for DatabaseUrl {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "DatabaseUrl({self})")
    }
}

impl<'de> Deserialize<'de> for DatabaseUrl {
    fn deserialize<D: Deserializer<'de>>(input: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(input)?).map_err(D::Error::custom)
    }
}
