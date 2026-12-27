use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize, JsonSchema)]
pub struct Period {
    #[serde(
        default,
        rename = "startDate",
        skip_serializing_if = "String::is_empty"
    )]
    pub start: String,
    #[serde(default, rename = "endDate", skip_serializing_if = "String::is_empty")]
    pub end: String,
}

fn date(s: &str) -> Result<String, String> {
    let digits = |x: &str, n: usize| x.len() == n && x.bytes().all(|b| b.is_ascii_digit());
    let month = |m: &str| digits(m, 2) && ("01"..="12").contains(&m);
    match s.split('-').collect::<Vec<_>>()[..] {
        [y] if digits(y, 4) => Ok(y.into()),
        [y, m] if digits(y, 4) && month(m) => Ok(format!("{m}/{y}")),
        [y, m, d] if digits(y, 4) && month(m) && digits(d, 2) => Ok(format!("{m}/{y}")),
        _ => Err(s.into()),
    }
}

impl Period {
    pub fn display(&self) -> Result<String, String> {
        Ok(match (self.start.as_str(), self.end.as_str()) {
            ("", "") => String::new(),
            (s, "") => format!("{} - aujourd'hui", date(s)?),
            ("", e) => date(e)?,
            (s, e) if s == e => date(s)?,
            (s, e) => format!("{} - {}", date(s)?, date(e)?),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Error;

    fn show(start: &str, end: &str) -> Result<String, String> {
        Period {
            start: start.into(),
            end: end.into(),
        }
        .display()
    }

    #[test]
    fn period_display() {
        assert_eq!(show("2025-04", "2025-06").unwrap(), "04/2025 - 06/2025");
        assert_eq!(show("2025-04-01", "").unwrap(), "04/2025 - aujourd'hui");
        assert_eq!(show("", "2022").unwrap(), "2022");
        assert_eq!(show("2022", "2022").unwrap(), "2022");
        assert_eq!(show("", "").unwrap(), "");
    }

    #[test]
    fn rejected_dates() {
        for bad in [
            "25",
            "2025-4",
            "2025/04",
            "2025-04-1",
            "2025-04-01-02",
            "Été 2024",
            "2025-00",
            "2025-13",
            "2025-13-01",
        ] {
            assert_eq!(show(bad, "").unwrap_err(), bad, "start {bad}");
            assert_eq!(show("2020", bad).unwrap_err(), bad, "end {bad}");
        }
    }

    #[test]
    fn invalid_date_message() {
        let e = Error::InvalidDate {
            kind: "projet",
            id: "biblio".into(),
            value: "Été 2024".into(),
        };
        assert_eq!(
            e.to_string(),
            "projet biblio : date invalide « Été 2024 » (attendu : 2025, 2025-04 ou 2025-04-01)"
        );
    }
}
