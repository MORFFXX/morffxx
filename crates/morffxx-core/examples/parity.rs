use morffxx_core::*;
use std::io::{self, Read, Write};
fn main() -> io::Result<()> {
    let mut input = Vec::new();
    io::stdin()
        .take(4096 * 2160 * 8 + 1)
        .read_to_end(&mut input)?;
    let (a, b) = input.split_at(input.len() / 2);
    let mut out = io::BufWriter::new(io::stdout().lock());
    let seed = 161803;
    let count = frame_count(5., 30).unwrap();
    for word in [count, seed_word(seed)] {
        out.write_all(&word.to_le_bytes())?;
    }
    for i in 0..count {
        out.write_all(&progress(i, count).unwrap().to_le_bytes())?;
    }
    for word in luminance(a, b)
        .expect("two equal RGBA images")
        .into_iter()
        .chain(permutation(a.len() / 4, seed).unwrap())
    {
        out.write_all(&word.to_le_bytes())?;
    }
    if let Some(width) = std::env::args().nth(1) {
        let w = width.parse::<usize>().expect("width");
        let h = a.len() / 4 / w;
        assert_eq!(w * h * 4, a.len());
        for mode in [Geometry::Direct, Geometry::Mirror, Geometry::Radial] {
            for word in geometry(w, h, mode).unwrap() {
                out.write_all(&word.to_le_bytes())?;
            }
        }
    }
    out.flush()
}
