//! `sqlx::migrate!` includes the migrations when compiling, and doesn't notice
//! a new file by itself.

fn main() {
    println!("cargo:rerun-if-changed=migrations");
}
