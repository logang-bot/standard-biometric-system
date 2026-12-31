//! The names of ZKTeco's codes, so that the application doesn't know them.

use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    Entry,
    Exit,
    BreakOut,
    BreakIn,
    OvertimeIn,
    OvertimeOut,
    Other,
}

impl Kind {
    pub const ALL: [Self; 7] =
        [Self::Entry, Self::Exit, Self::BreakOut, Self::BreakIn, Self::OvertimeIn, Self::OvertimeOut, Self::Other];
}

impl From<Option<i16>> for Kind {
    fn from(status: Option<i16>) -> Self {
        match status {
            Some(0) => Self::Entry,
            Some(1) => Self::Exit,
            Some(2) => Self::BreakOut,
            Some(3) => Self::BreakIn,
            Some(4) => Self::OvertimeIn,
            Some(5) => Self::OvertimeOut,
            _ => Self::Other,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Method {
    Password,
    Fingerprint,
    Card,
    Face,
    Other,
}

impl Method {
    pub const ALL: [Self; 5] = [Self::Password, Self::Fingerprint, Self::Card, Self::Face, Self::Other];
}

impl From<Option<i16>> for Method {
    fn from(method: Option<i16>) -> Self {
        match method {
            Some(0) => Self::Password,
            Some(1) => Self::Fingerprint,
            Some(4) => Self::Card,
            Some(15) => Self::Face,
            _ => Self::Other,
        }
    }
}
