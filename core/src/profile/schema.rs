use super::Profile;

pub fn schema() -> String {
    serde_json::to_string_pretty(&schemars::schema_for!(Profile)).expect("schema serializes") + "\n"
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profile::example;

    #[test]
    fn schema_lists_main_properties() {
        let s: serde_json::Value = serde_json::from_str(&schema()).unwrap();
        for key in ["basics", "work", "x-cv"] {
            assert!(s["properties"].get(key).is_some(), "{key} missing");
        }
        let given = &s["$defs"]["Basics"]["properties"]["x-givenName"];
        assert!(given["description"].as_str().unwrap().contains("Prénom"));
        let name = &s["$defs"]["Version"]["properties"]["name"];
        assert!(
            name["description"]
                .as_str()
                .unwrap()
                .contains("Nom de la version")
        );
    }

    #[test]
    fn schema_file_is_up_to_date() {
        assert!(
            include_str!("../../../schema/profile.schema.json") == schema(),
            "schema/profile.schema.json is stale: cargo run -q -p cv-outil -- schema > schema/profile.schema.json"
        );
    }

    #[test]
    fn dollar_schema_kept() {
        let written = serde_json::to_value(example()).unwrap();
        assert_eq!(written["$schema"], "../schema/profile.schema.json");
    }
}
