use super::Taxonomy;
use crate::profile::Cv;

#[derive(Debug, serde::Serialize)]
pub struct Coverage {
    pub present: Vec<String>,
    pub missing: Vec<String>,
}

impl Coverage {
    pub fn percentage(&self) -> usize {
        let total = self.present.len() + self.missing.len();
        (100 * self.present.len()).checked_div(total).unwrap_or(0)
    }
}

impl Taxonomy {
    pub fn coverage(&self, offer: &str, cv: &Cv) -> Coverage {
        let in_cv = self.weights(&cv.text());
        let (mut present, mut missing) = (Vec::new(), Vec::new());
        for ((w, c), found) in self.weights(offer).iter().zip(&self.0).zip(in_cv) {
            if *w > 0 {
                if found > 0 {
                    present.push(c.label.clone())
                } else {
                    missing.push(c.label.clone())
                }
            }
        }
        Coverage { present, missing }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profile::{DEFAULT_VERSION, example};

    #[test]
    fn splits_offer_skills_into_present_and_missing() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let c = Taxonomy::default().coverage("Java, Docker et Kubernetes", &cv);
        assert_eq!(c.present, vec!["docker", "java"]);
        assert_eq!(c.missing, vec!["kubernetes"]);
        assert_eq!(c.percentage(), 66);
    }

    #[test]
    fn an_offer_without_known_skills_scores_zero() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        assert_eq!(Taxonomy::default().coverage("", &cv).percentage(), 0);
    }
}
