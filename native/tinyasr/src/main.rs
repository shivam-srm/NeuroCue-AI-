use std::io::{self, Read, Write};
use tinyasr::{Event, Models, Session, Word};

// Two fractional phases for 24 kHz -> 16 kHz. A windowed sinc low-pass
// suppresses aliasing above 8 kHz, retaining filter history between frames.
struct Resampler {
    taps: [[f32; 33]; 2],
    samples: [f32; 2432],
}

impl Resampler {
    fn new() -> Self {
        let mut taps = [[0.0; 33]; 2];
        for (phase, row) in taps.iter_mut().enumerate() {
            for (i, t) in row.iter_mut().enumerate() {
                let x = std::f32::consts::PI * (i as f32 - 16.0 - phase as f32 / 2.0);
                let sinc = if x == 0.0 { 0.60 } else { (0.60 * x).sin() / x };
                *t = sinc * (0.54 + 0.46 * (x / 16.0).cos());
            }
            let sum = row.iter().sum::<f32>();
            for t in row {
                *t /= sum;
            }
        }
        Self {
            taps,
            samples: [0.0; 2432],
        }
    }

    fn convert(&mut self, pcm: &[u8; 4800]) -> [f32; 1600] {
        for (x, pair) in self.samples[32..].iter_mut().zip(pcm.chunks_exact(2)) {
            *x = i16::from_le_bytes([pair[0], pair[1]]) as f32 / 32768.0;
        }
        let output = std::array::from_fn(|i| {
            self.taps[i % 2]
                .iter()
                .zip(&self.samples[i * 3 / 2..])
                .map(|(a, b)| a * b)
                .sum::<f32>()
                .clamp(-1.0, 1.0)
        });
        self.samples.copy_within(2400.., 0);
        output
    }
}

struct Turn<'a> {
    id: u32,
    session: Session<'a>,
    resampler: Resampler,
    committed: String,
    preview: String,
}

fn append(text: &mut String, words: Vec<Word>) {
    for word in words {
        if !word.join && !text.is_empty() {
            text.push(' ');
        }
        text.push_str(&word.text);
    }
}

impl Turn<'_> {
    fn update(&mut self, events: Vec<Event>, finished: bool) {
        let mut partial = String::new();
        for event in events {
            match event {
                Event::Commit(words) => append(&mut self.committed, words),
                Event::Replace(words) => {
                    self.committed.clear();
                    append(&mut self.committed, words);
                }
                Event::Partial { open, tail } => {
                    partial.clear();
                    append(&mut partial, open);
                    append(&mut partial, tail);
                }
                Event::Eou { .. } => {} // The host owns turn boundaries for both providers.
            }
        }
        let text = if finished || partial.is_empty() {
            self.committed.clone()
        } else {
            format!("{} {}", self.committed, partial)
        };
        let text = text.split_whitespace().collect::<Vec<_>>().join(" ");
        if finished || (!text.is_empty() && self.preview != text) {
            println!("{} {} {}", if finished { "F" } else { "P" }, self.id, text);
            self.preview = text;
        }
    }
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut args = std::env::args_os().skip(1);
    let mut models = Models::load_file(
        args.next().ok_or("missing model")?,
        args.next().ok_or("missing VAD")?,
    )?;
    models.set_threads(2);
    let mut turns: [Option<Turn>; 2] = [None, None];
    let mut input = io::stdin().lock();
    let mut header = [0u8; 5];
    println!("READY");
    io::stdout().flush()?;
    // Each packet carries a command, channel bit and little-endian turn ID.
    while input.read_exact(&mut header).is_ok() {
        let slot = &mut turns[(header[0] & 1) as usize];
        let id = u32::from_le_bytes(header[1..].try_into()?);
        match header[0] >> 1 {
            0 => {
                let mut pcm = [0u8; 4800];
                input.read_exact(&mut pcm)?;
                if slot.as_ref().map(|t| t.id) != Some(id) {
                    *slot = Some(Turn {
                        id,
                        session: Session::new(&models, "en", Default::default())?,
                        resampler: Resampler::new(),
                        committed: String::new(),
                        preview: String::new(),
                    });
                }
                let turn = slot.as_mut().unwrap();
                let events = turn.session.push(&turn.resampler.convert(&pcm));
                turn.update(events, false);
            }
            1 => {
                let mut turn = slot.take().filter(|t| t.id == id).ok_or("missing turn")?;
                let events = turn.session.finish();
                turn.update(events, true);
            }
            2 => *slot = None,
            _ => return Err("invalid command".into()),
        }
        io::stdout().flush()?;
    }
    Ok(())
}
