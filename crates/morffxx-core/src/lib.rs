#![forbid(unsafe_code)]
const MAX: usize = 4096 * 2160;

pub fn frame_count(seconds: f64, fps: u32) -> Option<u32> {
    if !(0.1..=60.).contains(&seconds) || !(1..=120).contains(&fps) {
        return None;
    }
    Some(((seconds * fps as f64).round() as u32).max(2))
}
pub fn progress(index: u32, count: u32) -> Option<f64> {
    if index >= count || count < 2 {
        return None;
    }
    Some(index as f64 / (count - 1) as f64)
}
pub fn seed_word(mut i: u32) -> u32 {
    i = (i ^ (i >> 16)).wrapping_mul(0x7feb352d);
    i = (i ^ (i >> 15)).wrapping_mul(0x846ca68b);
    i ^ (i >> 16)
}
pub fn permutation(n: usize, seed: u32) -> Option<Vec<u32>> {
    if !(1..=MAX).contains(&n) {
        return None;
    }
    let mut result: Vec<_> = (0..n as u32).collect();
    for i in (1..n).rev() {
        let j = (seed_word(seed ^ i as u32) as u64 * (i + 1) as u64) >> 32;
        result.swap(i, j as usize);
    }
    Some(result)
}
fn rank(image: &[u8]) -> Vec<u32> {
    let key = |p: &[u8]| 54 * p[0] as usize + 183 * p[1] as usize + 19 * p[2] as usize;
    stable_order(image.len() / 4, |i| key(&image[4 * i..4 * i + 4]))
}
fn stable_order(n: usize, key: impl Fn(usize) -> usize) -> Vec<u32> {
    let mut bins = vec![0usize; 65536];
    for p in 0..n {
        bins[key(p)] += 1
    }
    let mut sum = 0;
    for b in &mut bins {
        let count = *b;
        *b = sum;
        sum += count
    }
    let mut order = vec![0; sum];
    for i in 0..n {
        let cursor = &mut bins[key(i)];
        order[*cursor] = i as u32;
        *cursor += 1;
    }
    order
}
/// Stable, raster-order ties. Alpha does not contribute to v1 ranking.
pub fn luminance(a: &[u8], b: &[u8]) -> Option<Vec<u32>> {
    if a.len() != b.len() || a.is_empty() || a.len() > MAX * 4 || !a.as_chunks::<4>().1.is_empty() {
        return None;
    }
    let mut result = vec![0; a.len() / 4];
    for (i, j) in rank(a).into_iter().zip(rank(b)) {
        result[i as usize] = j
    }
    Some(result)
}

#[derive(Clone, Copy)]
pub enum Geometry {
    Direct,
    Mirror,
    Radial,
}

/// Existing v1 geometry mappings in row-major order.
pub fn geometry(w: usize, h: usize, mode: Geometry) -> Option<Vec<u32>> {
    if !(1..=4096).contains(&w) || !(1..=4096).contains(&h) || w * h > MAX {
        return None;
    }
    let n = w * h;
    Some(match mode {
        Geometry::Direct => (0..n as u32).collect(),
        Geometry::Mirror => (0..n).map(|i| (i + w - 1 - 2 * (i % w)) as u32).collect(),
        Geometry::Radial => {
            let order = stable_order(n, |i| {
                // Twice the pixel-center offset, then 16 bins per pixel.
                let x = (2 * (i % w) + 1).abs_diff(w);
                let y = (2 * (i / w) + 1).abs_diff(h);
                ((x * x + y * y) * 64).isqrt()
            });
            let mut result = vec![0; n];
            for (&i, &j) in order.iter().zip(order.iter().rev()) {
                result[i as usize] = j;
            }
            result
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn geometry_involutions() {
        use Geometry::*;
        assert_eq!(geometry(3, 2, Mirror).unwrap(), [2, 1, 0, 5, 4, 3]);
        assert_eq!(geometry(3, 1, Radial).unwrap(), [0, 2, 1]);
        for mode in [Direct, Mirror, Radial] {
            for (w, h) in [(1, 1), (5, 8), (8, 5), (4096, 1)] {
                let m = geometry(w, h, mode).unwrap();
                for (i, &j) in m.iter().enumerate() {
                    assert_eq!(m[j as usize], i as u32);
                }
            }
            assert!(geometry(0, 1, mode).is_none());
            assert!(geometry(4096, 2161, mode).is_none());
            assert!(geometry(usize::MAX, 1, mode).is_none());
        }
    }
    #[test]
    fn reference() {
        assert_eq!(seed_word(161803), 2830154534);
        assert_eq!(permutation(8, 161803).unwrap(), [1, 7, 4, 2, 6, 5, 3, 0]);
        assert_eq!(
            luminance(&[0; 8], &[255, 255, 255, 0, 0, 0, 0, 255]).unwrap(),
            [1, 0]
        );
        assert_eq!(frame_count(5., 30), Some(150));
        assert_eq!(progress(149, 150), Some(1.));
    }
    #[test]
    fn invalid() {
        assert!(frame_count(f64::NAN, 24).is_none());
        assert!(progress(1, 1).is_none());
        assert!(luminance(&[0; 3], &[0; 3]).is_none());
        assert!(permutation(MAX + 1, 0).is_none());
    }
}
