//! Runs the official package selector and trial store against a disposable feed.
use nsh_engine::package::{HostProfile, LinkedNshm, Requirements};
use nsh_engine::{Bundle, host_profile, updates};
use std::fs;
use std::path::PathBuf;
use std::process::Command;

struct Scratch(PathBuf);
impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[test]
fn signed_ota_trial_and_recovery() {
    let dir = std::env::temp_dir().join(format!("nsh-regression-ota-{}", std::process::id()));
    fs::create_dir(&dir).unwrap();
    let temp = Scratch(dir);
    let root = &temp.0;
    let fixture = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/ota-fixture.mjs");
    assert!(
        Command::new("node")
            .arg(fixture)
            .arg(root)
            .status()
            .unwrap()
            .success()
    );

    let raw = fs::read(root.join("config.json")).unwrap();
    let config = nsh_updater::Config::parse(&raw).unwrap();
    let host = host_profile(&[nsh_probe::__nsh_native_module()]);
    let blank = HostProfile::new(&host.runtime);
    let wrong = blank.clone().link(LinkedNshm::new("nsh-probe", "1.0.0"));
    let mut older = host.clone();
    older.runtime = "0.1.0".into();
    let mut missing_part = Requirements::default();
    missing_part.parts.insert("plot".into());
    assert!(host.check(&missing_part).is_err());

    let support = root.join("support");
    let store = updates::updates_dir(&support, &config.id);
    fs::create_dir_all(&store).unwrap();
    let launch = || {
        let mut shipped = Bundle::source(String::new());
        shipped.app_id = Some(config.id.clone());
        updates::package_to_run(&mut shipped, Some(raw.clone()), Some(&support), &host)
    };
    assert!(launch().is_none());
    for build in [2, 3] {
        let release = root.join(build.to_string());
        let mut manifest = fs::read(release.join("latest.json")).unwrap();
        let signature = fs::read(release.join("latest.json.sig")).unwrap();
        let offer = |profile: &HostProfile, running| {
            config
                .check_package(&manifest, Some(&signature), running, profile)
                .unwrap()
        };
        let found = offer(&host, build - 1).expect("compatible host gets the newer build");
        let file = release.join("app.nshpkg");
        let bytes = fs::read(&file).unwrap();
        assert_eq!(found.build, build);
        assert_eq!(found.sha256, nsh_updater::sha256(&bytes));
        assert_eq!(found.size, Some(bytes.len() as u64));
        assert!(offer(&host, build).is_none());
        assert!(offer(&host, build + 1).is_none());
        for profile in [&blank, &wrong, &older] {
            assert!(offer(profile, build - 1).is_none());
        }
        manifest.push(b' ');
        assert!(
            config
                .check_package(&manifest, Some(&signature), build - 1, &host)
                .is_err()
        );
        let verify = |path: &std::path::Path, profile: &HostProfile, floor| {
            updates::verify_download(
                path,
                &store,
                &config.id,
                config.package_roots(),
                floor,
                profile,
            )
        };
        assert!(verify(&release.join("bad.nshpkg"), &host, build - 1).is_err());
        assert!(verify(&file, &blank, build - 1).is_err());
        assert!(verify(&file, &host, build).is_err());
        assert_eq!(verify(&file, &host, build - 1).unwrap().build, build);
        fs::copy(&file, store.join(updates::NEXT)).unwrap();
        let trial = launch().unwrap();
        assert_eq!(trial.app.build, build);
        let token = trial.bundle.trial.as_ref().expect("new build is on trial");
        if build == 2 {
            token.healthy();
        }
        // Build 3 exits before reporting health. The next launch must revert to 2.
        drop(trial);
        let active = launch().unwrap();
        assert_eq!(active.app.build, 2);
        assert!(active.bundle.trial.is_none());
    }
}
