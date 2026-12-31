use argon2::Argon2;
use argon2::password_hash::phc::PasswordHash;
use argon2::password_hash::{PasswordHasher, PasswordVerifier};
use tokio::sync::Semaphore;
use tokio::task::spawn_blocking;

/// Hashes passwords and codes with Argon2id. It is slow and takes 19 MB on
/// purpose, so it does one at a time, away from the threads that answer.
pub struct Hashing {
    one_at_a_time: Semaphore,
}

impl Hashing {
    /// A new hash each time, because each one has its own salt.
    pub async fn hash(&self, secret: &str) -> String {
        let secret = secret.to_owned();
        self.alone(move || hash_of(&secret)).await
    }

    /// A damaged hash matches nothing.
    pub async fn matches(&self, secret: &str, hash: &str) -> bool {
        let (secret, hash) = (secret.to_owned(), hash.to_owned());
        self.alone(move || is_hash_of(&secret, &hash)).await
    }

    async fn alone<T: Send + 'static>(&self, work: impl FnOnce() -> T + Send + 'static) -> T {
        let _turn = self.one_at_a_time.acquire().await.expect("it is never closed");
        spawn_blocking(work).await.expect("hashing doesn't panic")
    }
}

impl Default for Hashing {
    fn default() -> Self {
        Self { one_at_a_time: Semaphore::new(1) }
    }
}

fn hash_of(secret: &str) -> String {
    let hash = Argon2::default().hash_password(secret.as_bytes());
    hash.expect("the system has memory and random numbers").to_string()
}

fn is_hash_of(secret: &str, hash: &str) -> bool {
    PasswordHash::new(hash).is_ok_and(|hash| Argon2::default().verify_password(secret.as_bytes(), &hash).is_ok())
}
