//! Reads the lines of an upload of punches. It doesn't use the database.

use chrono::NaiveDateTime;

use crate::punches::NewPunch;

/// In characters. A longer line isn't a punch.
const LONGEST_LINE: usize = 200;
const TIME_FORMAT: &str = "%Y-%m-%d %H:%M:%S";

#[derive(Debug, Default)]
pub struct Lines {
    pub punches: Vec<NewPunch>,
    pub unreadable: Vec<String>,
    pub discarded: usize,
}

impl Lines {
    pub fn count(&self) -> usize {
        self.punches.len() + self.unreadable.len() + self.discarded
    }

    fn add(&mut self, line: &str) {
        if line.chars().count() > LONGEST_LINE {
            self.discarded += 1;
        } else if let Some(punch) = punch_in(line) {
            self.punches.push(punch);
        } else {
            self.unreadable.push(without_nul(line));
        }
    }
}

pub fn read(text: &str) -> Lines {
    let mut lines = Lines::default();
    text.lines().filter(|line| !line.trim().is_empty()).for_each(|line| lines.add(line));
    lines
}

/// Number, time, status, method, and others that are ignored, between tabs.
fn punch_in(line: &str) -> Option<NewPunch> {
    let mut fields = line.split('\t').map(str::trim);
    let employee_number = fields.next().filter(|number| is_employee_number(number))?.to_owned();
    let local_time = NaiveDateTime::parse_from_str(fields.next()?, TIME_FORMAT).ok()?;
    let status = code_in(fields.next()).ok()?;
    let method = code_in(fields.next()).ok()?;
    Some(NewPunch { employee_number, local_time, status, method })
}

fn is_employee_number(field: &str) -> bool {
    !field.is_empty() && !field.contains(char::is_control)
}

fn code_in(field: Option<&str>) -> Result<Option<i16>, std::num::ParseIntError> {
    field.filter(|code| !code.is_empty()).map(str::parse).transpose()
}

/// PostgreSQL can't store this character, and would refuse the whole upload.
fn without_nul(line: &str) -> String {
    line.replace('\0', "\u{FFFD}")
}
