use std::ffi::c_void;
use std::io::{self, Read, Write};
use std::ptr::null_mut;

#[repr(C)]
struct Credential {
    flags: u32,
    kind: u32,
    target: *mut u16,
    comment: *mut u16,
    modified: [u32; 2],
    size: u32,
    data: *mut u8,
    persist: u32,
    count: u32,
    attributes: *mut c_void,
    alias: *mut u16,
    user: *mut u16,
}
#[link(name = "advapi32")]
extern "system" {
    fn CredWriteW(value: *const Credential, flags: u32) -> i32;
    fn CredReadW(target: *const u16, kind: u32, flags: u32, result: *mut *mut Credential) -> i32;
    fn CredDeleteW(target: *const u16, kind: u32, flags: u32) -> i32;
    fn CredFree(value: *mut c_void);
}
pub fn run(action: &str) -> io::Result<()> {
    let mut target: Vec<u16> = match std::env::var("SKIN_STUDIO_PROFILE") {
        Ok(profile) if !profile.is_empty() => format!("Skin Studio/Test/{profile}\0"),
        _ => "Skin Studio/MineSkin\0".to_owned(),
    }
    .encode_utf16()
    .collect();
    let name = target.as_mut_ptr();
    let ok = match action {
        "write" => {
            let mut data = Vec::new();
            io::stdin().take(1025).read_to_end(&mut data)?;
            if data.is_empty() || data.len() > 1024 {
                return Err(io::ErrorKind::InvalidInput.into());
            }
            let record = Credential {
                flags: 0,
                kind: 1,
                target: name,
                comment: null_mut(),
                modified: [0; 2],
                size: data.len() as u32,
                data: data.as_mut_ptr(),
                persist: 2,
                count: 0,
                attributes: null_mut(),
                alias: null_mut(),
                user: null_mut(),
            };
            unsafe { CredWriteW(&record, 0) }
        }
        "forget" => unsafe { CredDeleteW(name, 1, 0) },
        "read" | "status" => unsafe {
            let mut record = null_mut();
            let result = CredReadW(name, 1, 0, &mut record);
            if result != 0 {
                let output = if action == "status" {
                    io::stdout().write_all(b"1")
                } else if (*record).size > 0 {
                    io::stdout().write_all(std::slice::from_raw_parts(
                        (*record).data,
                        (*record).size as usize,
                    ))
                } else {
                    Ok(())
                };
                CredFree(record.cast());
                output?;
            }
            result
        },
        _ => return Err(io::ErrorKind::InvalidInput.into()),
    };
    if ok == 0 {
        let error = io::Error::last_os_error();
        if error.raw_os_error() != Some(1168) || action == "write" {
            return Err(error);
        }
    }
    Ok(())
}
