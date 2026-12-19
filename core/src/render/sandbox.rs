use std::sync::LazyLock;

use typst::diag::{FileError, FileResult};
use typst::foundations::{Bytes, Datetime, Duration};
use typst::syntax::{FileId, RootedPath, Source, VirtualPath, VirtualRoot};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Library, LibraryExt, World};

const COMMON: &str = include_str!("../../../templates/common.typ");

static FONTS: LazyLock<Vec<Font>> = LazyLock::new(|| {
    [
        &include_bytes!("../../../assets/fonts/Lato-Regular.ttf")[..],
        include_bytes!("../../../assets/fonts/Lato-Bold.ttf"),
        include_bytes!("../../../assets/fonts/Lato-Italic.ttf"),
    ]
    .into_iter()
    .flat_map(|b| Font::iter(Bytes::new(b)))
    .collect()
});
static BOOK: LazyLock<LazyHash<FontBook>> =
    LazyLock::new(|| LazyHash::new(FontBook::from_fonts(FONTS.iter())));
static LIBRARY: LazyLock<LazyHash<Library>> = LazyLock::new(|| LazyHash::new(Library::default()));

pub(super) struct Sandbox {
    main: Source,
    common: Source,
    cv: Bytes,
    photo: Option<(FileId, Bytes)>,
}

pub(super) fn file_id(path: &str) -> FileId {
    RootedPath::new(
        VirtualRoot::Project,
        VirtualPath::new(path).expect("virtual paths are built from checked parts"),
    )
    .intern()
}

fn not_found(id: FileId) -> FileError {
    FileError::NotFound(id.vpath().get_with_slash().into())
}

impl Sandbox {
    pub(super) fn new(
        template: &str,
        source: &str,
        cv: Vec<u8>,
        photo: Option<(String, Vec<u8>)>,
    ) -> Self {
        Sandbox {
            main: Source::new(file_id(&format!("/{template}.typ")), source.into()),
            common: Source::new(file_id("/common.typ"), COMMON.into()),
            cv: Bytes::new(cv),
            photo: photo.map(|(path, bytes)| (file_id(&path), Bytes::new(bytes))),
        }
    }
}

impl World for Sandbox {
    fn library(&self) -> &LazyHash<Library> {
        &LIBRARY
    }
    fn book(&self) -> &LazyHash<FontBook> {
        &BOOK
    }
    fn main(&self) -> FileId {
        self.main.id()
    }
    fn source(&self, id: FileId) -> FileResult<Source> {
        [&self.main, &self.common]
            .into_iter()
            .find(|s| s.id() == id)
            .cloned()
            .ok_or_else(|| not_found(id))
    }
    fn file(&self, id: FileId) -> FileResult<Bytes> {
        match &self.photo {
            Some((p, bytes)) if *p == id => Ok(bytes.clone()),
            _ if id == file_id("/cv.json") => Ok(self.cv.clone()),
            _ => Err(not_found(id)),
        }
    }
    fn font(&self, index: usize) -> Option<Font> {
        FONTS.get(index).cloned()
    }
    fn today(&self, _offset: Option<Duration>) -> Option<Datetime> {
        None
    }
}
