fn main() {
    println!("cargo:rerun-if-changed=studio.ico");
    println!("cargo:rerun-if-changed=studio.rc");
    embed_resource::compile("studio.rc", embed_resource::NONE)
        .manifest_required()
        .unwrap();
}
