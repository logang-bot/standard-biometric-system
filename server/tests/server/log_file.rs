use std::io::Write;
use std::path::Path;

use server::logging;

fn names(folder: &Path) -> Vec<String> {
    let mut names: Vec<_> = std::fs::read_dir(folder)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().into_string().unwrap())
        .collect();
    names.sort();
    names
}

#[test]
fn only_the_last_fourteen_days_are_kept() {
    let folder = tempfile::tempdir().unwrap();
    let old: Vec<_> = (1..=14).map(|day| format!("attendance.2026-01-{day:02}.log")).collect();
    for name in &old {
        std::fs::write(folder.path().join(name), "old").unwrap();
        std::thread::sleep(std::time::Duration::from_millis(10));
    }

    logging::daily_file(folder.path()).unwrap().write_all(b"today").unwrap();

    let kept = names(folder.path());
    assert_eq!(kept.len(), 14, "{kept:?}");
    assert_eq!(kept[..13], old[1..], "the oldest one goes");
}
