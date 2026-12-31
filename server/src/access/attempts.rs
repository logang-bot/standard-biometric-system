use std::collections::HashMap;
use std::time::{Duration, Instant};

use tokio::sync::{Mutex, MutexGuard};

const WRONG_BEFORE_A_WAIT: u32 = 5;
const WAIT: Duration = Duration::from_secs(30);

/// Nobody can fill the memory by inventing usernames.
const MOST_REMEMBERED: usize = 1000;

/// One more than the longest username, so that a longer text is never confused
/// with one.
const LETTERS_REMEMBERED: usize = 31;

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
#[error("too many wrong attempts in a row")]
pub struct MustWait;

/// What someone is trying to open. Each one has its own count.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum Tried {
    Username(String),
    RecoveryCode,
}

impl Tried {
    pub fn username(written: &str) -> Self {
        Self::Username(written.trim().to_lowercase().chars().take(LETTERS_REMEMBERED).collect())
    }
}

#[derive(Clone, Copy)]
struct Count {
    wrong: u32,
    last: Instant,
}

/// The wrong attempts in a row. They are only in memory, and use a clock that
/// doesn't follow the time of the PC.
pub struct Attempts {
    wait: Duration,
    counts: Mutex<HashMap<Tried, Count>>,
}

impl Attempts {
    pub fn with_wait(wait: Duration) -> Self {
        Self { wait, counts: Mutex::default() }
    }

    /// No other attempt starts until this one ends. Otherwise many at once
    /// would all be checked before the first one is counted.
    pub async fn start(&self, tried: Tried) -> Result<Attempt<'_>, MustWait> {
        let mut counts = self.counts.lock().await;
        let count = counts.get(&tried).copied();
        if let Some(Count { wrong: WRONG_BEFORE_A_WAIT.., last }) = count {
            if last.elapsed() < self.wait {
                return Err(MustWait);
            }
            counts.remove(&tried);
        }
        Ok(Attempt { tried, counts })
    }

    pub async fn remembered(&self) -> usize {
        self.counts.lock().await.len()
    }
}

impl Default for Attempts {
    fn default() -> Self {
        Self::with_wait(WAIT)
    }
}

/// One that is being checked. If it is dropped before it ends, for example
/// because the database failed, it doesn't count.
pub struct Attempt<'a> {
    tried: Tried,
    counts: MutexGuard<'a, HashMap<Tried, Count>>,
}

impl Attempt<'_> {
    /// Gives back whether it was right, unless it was one wrong too many.
    pub fn ends(mut self, is_right: bool) -> Result<bool, MustWait> {
        if is_right {
            self.counts.remove(&self.tried);
            return Ok(true);
        }
        if self.count_wrong() < WRONG_BEFORE_A_WAIT { Ok(false) } else { Err(MustWait) }
    }

    fn count_wrong(&mut self) -> u32 {
        let before = self.counts.get(&self.tried).map_or(0, |count| count.wrong);
        if before == 0 && self.counts.len() >= MOST_REMEMBERED {
            self.forget_oldest();
        }
        self.counts.insert(self.tried.clone(), Count { wrong: before + 1, last: Instant::now() });
        before + 1
    }

    fn forget_oldest(&mut self) {
        let oldest = self.counts.iter().min_by_key(|(_, count)| count.last).map(|(tried, _)| tried.clone());
        if let Some(oldest) = oldest {
            self.counts.remove(&oldest);
        }
    }
}
