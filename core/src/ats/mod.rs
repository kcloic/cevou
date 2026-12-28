mod catalog;
mod coverage;
mod suggest;

pub use catalog::{
    JobMatch, MAX_JOBS_SHOWN, MAX_TERMS_TO_CHECK, SkillCatalog, is_known_job, job_name, same_term,
    search_jobs, search_soft_skills, soft_skill_named,
};
pub use coverage::{Coverage, Found, Group, MAX_JOB_MISSING, Mark, Segment};
pub use suggest::NO_MATCHING_PROJECT;
