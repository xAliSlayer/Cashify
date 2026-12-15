fn main() {
    // Carry the same notices in the standalone executable as in the installed folder.
    let mut windows = tauri_build::WindowsAttributes::new();
    for (id, name) in [(201, "FRONTEND-NOTICES.txt"), (202, "NATIVE-NOTICES.txt")] {
        println!("cargo:rerun-if-changed=../{name}");
        windows = windows.append_rc_content(format!(r#"{id} RCDATA "../{name}""#));
    }
    tauri_build::try_build(tauri_build::Attributes::new().windows_attributes(windows))
        .expect("Failed to build Cashify resources");
}
