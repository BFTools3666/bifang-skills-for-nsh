fn scale(text: &str, units: &[u128]) -> Option<String> {
    let value = text.parse::<u64>().ok()?;
    if text != value.to_string() {
        return None;
    }
    let value = u128::from(value);
    let start = units.iter().rposition(|&u| value >= u).unwrap_or(0);
    for (i, &unit) in units.iter().enumerate().skip(start) {
        let rounded = (value + unit / 2) / unit;
        if units.get(i + 1).is_none_or(|&next| rounded * unit < next) {
            return Some(format!("{rounded}@{unit}"));
        }
    }
    None
}

fn main() {
    let mut units = Vec::new();
    for line in include_str!("scales.txt").lines() {
        let unit = line.parse::<u128>().expect("invalid scale");
        assert_eq!(line, unit.to_string());
        assert!(unit <= (1 << 53) - 1 && unit > *units.last().unwrap_or(&0));
        units.push(unit);
    }
    assert_eq!(units.first(), Some(&1));
    for input in std::env::args().skip(1) {
        println!("{}", scale(&input, &units).as_deref().unwrap_or("invalid"));
    }
}
