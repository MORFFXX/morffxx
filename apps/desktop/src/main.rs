use base64::{engine::general_purpose::STANDARD, Engine};
use eframe::egui;
use serde_json::{json, Value};
use std::{error::Error, fs, io::Read};
type Result<T> = std::result::Result<T, Box<dyn Error>>;
#[derive(Default)]
struct Studio {
    project: Value,
    contract: Value,
    selected: Vec<String>,
    preview: Option<egui::TextureHandle>,
    progress: f64,
    message: String,
    draft: Option<String>,
    export: Option<std::sync::mpsc::Receiver<String>>,
}
fn post(action: &str, data: Value) -> Result<ureq::Response> {
    let bytes = serde_json::to_vec(&data)?;
    Ok(ureq::AgentBuilder::new()
        .redirects(0)
        .build()
        .post(&format!("http://127.0.0.1:3000/api/v1/{action}"))
        .set("Content-Type", "application/json")
        .send_bytes(&bytes)?)
}
fn export_file(path: &std::path::Path, project: Value, progress: f64) -> Result<()> {
    let (action, mime) = if project["outputFormat"] == "PNG" {
        ("frame", "image/png")
    } else {
        ("video", "video/mp4")
    };
    let response = post(action, json!({"project":project,"t":progress}))?;
    if response.content_type() != mime {
        return Err("Unexpected media type".into());
    }
    let mut output = fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(path)?;
    let result = std::io::copy(&mut response.into_reader().take(260_000_001), &mut output);
    drop(output);
    if !matches!(result, Ok(1..=260_000_000)) {
        fs::remove_file(path)?;
        return Err("Incomplete export".into());
    }
    Ok(())
}
fn canonical(file: &Value) -> Result<Value> {
    let response = post("master", file.clone())?;
    Ok(serde_json::from_reader(
        response.into_reader().take(33_000_000),
    )?)
}
fn choose_images() -> Result<Option<Value>> {
    let mut images = Vec::new();
    for title in ["Source image", "Destination image"] {
        let Some(path) = rfd::FileDialog::new()
            .set_title(title)
            .add_filter("Images", &["jpg", "jpeg", "png"])
            .pick_file()
        else {
            return Ok(None);
        };
        if fs::metadata(&path)?.len() > 11_999_990 {
            return Err("Image too large".into());
        }
        let bytes = fs::read(path)?;
        let mime = if bytes.starts_with(&[137, 80, 78, 71]) {
            "png"
        } else {
            "jpeg"
        };
        images.push(format!(
            "data:image/{mime};base64,{}",
            STANDARD.encode(bytes)
        ))
    }
    Ok(Some(json!(images)))
}
impl Studio {
    fn frame_count(&self) -> Result<u32> {
        morffxx_core::frame_count(
            self.project["duration"]
                .as_f64()
                .ok_or("Missing duration")?,
            self.project["fps"].as_u64().ok_or("Missing fps")? as u32,
        )
        .ok_or_else(|| "Invalid timing".into())
    }
    fn render(&mut self, ctx: &egui::Context) -> Result<()> {
        if self.project["images"].is_null() {
            return Err("Choose images for this preset".into());
        }
        let count = self.frame_count()?;
        let frame = (self.progress * f64::from(count - 1)).round() as u32;
        self.progress = morffxx_core::progress(frame, count).ok_or("Invalid frame")?;
        let mut p = self.project.clone();
        let w = p["width"].as_f64().ok_or("Invalid project")?;
        let h = p["height"].as_f64().ok_or("Invalid project")?;
        let scale = (720. / w.max(h)).min(1.);
        p["width"] = json!((w * scale).round().max(2.) as u32);
        p["height"] = json!((h * scale).round().max(2.) as u32);
        let mut bytes = vec![];
        post("frame", json!({"project":p,"t":self.progress}))?
            .into_reader()
            .take(8000000)
            .read_to_end(&mut bytes)?;
        let img = image::load_from_memory(&bytes)?.to_rgba8();
        self.preview = Some(ctx.load_texture(
            "preview",
            egui::ColorImage::from_rgba_unmultiplied(
                [img.width() as usize, img.height() as usize],
                img.as_raw(),
            ),
            Default::default(),
        ));
        Ok(())
    }
    fn controls(&mut self, ui: &mut egui::Ui) -> Result<()> {
        ui.heading("morffxx Studio");
        if ui.button("Open master").clicked() {
            if let Some(path) = rfd::FileDialog::new()
                .add_filter("morffxx", &["morffxx", "morffxx-preset"])
                .pick_file()
            {
                if fs::metadata(&path)?.len() > 33000000 {
                    return Err("File exceeds limit".into());
                }
                let candidate: Value = serde_json::from_slice(&fs::read(path)?)?;
                let mut next = canonical(&candidate)?;
                self.contract = ureq::AgentBuilder::new()
                    .redirects(0)
                    .build()
                    .get("http://127.0.0.1:3000/api/v1/contract")
                    .call()?
                    .into_json()?;
                if next["images"].is_null() && !self.project["images"].is_null() {
                    next["images"] = self.project["images"].clone();
                }
                self.draft = None;
                self.project = next;
                self.selected.clear();
                self.preview = None;
                if !self.project["images"].is_null() {
                    self.render(ui.ctx())?;
                }
            }
        }
        if self.project.is_null() {
            ui.label("Start the local Studio server and open a .morffxx project.");
            return Ok(());
        }
        if ui.button("Preset JSON").clicked() {
            let mut file = self.project.clone();
            file.as_object_mut()
                .ok_or("Invalid master")?
                .remove("images");
            self.draft = Some(serde_json::to_string_pretty(&file)?);
        }
        if let Some(text) = &mut self.draft {
            ui.add(
                egui::TextEdit::multiline(text)
                    .code_editor()
                    .desired_rows(14),
            );
            if ui.button("Apply settings").clicked() {
                let file: Value = serde_json::from_str(text)?;
                if file.get("images").is_some() {
                    return Err("Use Open for projects containing images".into());
                }
                let mut next = canonical(&file)?;
                if let Some(images) = self.project.get("images") {
                    next["images"] = images.clone();
                }
                self.project = next;
                self.draft = None;
                self.selected.clear();
                self.preview = None;
            }
            if ui.button("Cancel").clicked() {
                self.draft = None;
            }
            return Ok(());
        }
        if ui.button("Choose image pair").clicked() {
            if let Some(images) = choose_images()? {
                let mut next = self.project.clone();
                next["images"] = images;
                self.project = canonical(&next)?;
                self.preview = None;
                self.render(ui.ctx())?;
            }
        }
        for (title, include) in [("Save project", true), ("Save preset", false)] {
            if ui
                .add_enabled(
                    !include || !self.project["images"].is_null(),
                    egui::Button::new(title),
                )
                .clicked()
            {
                let mut file = self.project.clone();
                if !include {
                    file.as_object_mut()
                        .ok_or("Invalid master")?
                        .remove("images");
                }
                let valid = canonical(&file)?;
                if let Some(path) = rfd::FileDialog::new()
                    .set_file_name(if include {
                        "project.morffxx"
                    } else {
                        "preset.morffxx"
                    })
                    .save_file()
                {
                    fs::write(path, serde_json::to_vec_pretty(&valid)?)?
                }
            }
        }
        let props = &self.contract["schema"]["properties"];
        for key in ["width", "height", "duration", "fps", "seed", "delay"] {
            let (data, spec) = if key == "seed" || key == "delay" {
                (
                    &mut self.project["graph"],
                    &props["graph"]["properties"][key],
                )
            } else {
                (&mut self.project, &props[key])
            };
            let mut v = data[key].as_f64().ok_or("Missing value")?;
            let integer = spec["type"] == "integer";
            let min = spec["minimum"].as_f64().ok_or("Missing lower bound")?;
            let max = spec["maximum"].as_f64().ok_or("Missing upper bound")?;
            if ui
                .add(
                    egui::DragValue::new(&mut v)
                        .range(min..=max)
                        .speed(if integer { 1. } else { 0.01 })
                        .prefix(format!("{key} ")),
                )
                .changed()
            {
                data[key] = if integer {
                    json!(v.round() as u64)
                } else {
                    json!(v)
                };
                self.preview = None;
            }
        }
        for key in ["mapping", "outputFormat"] {
            let (data, options) = if key == "mapping" {
                (&mut self.project["graph"], &self.contract["mappings"])
            } else {
                (&mut self.project, &props[key]["enum"])
            };
            egui::ComboBox::from_label(key)
                .selected_text(data[key].as_str().unwrap_or(""))
                .show_ui(ui, |ui| {
                    if let Some(values) = options.as_array() {
                        for option in values {
                            if ui
                                .selectable_value(
                                    &mut data[key],
                                    option.clone(),
                                    option.as_str().unwrap_or(""),
                                )
                                .changed()
                            {
                                self.preview = None;
                            }
                        }
                    }
                });
        }
        ui.separator();
        let graph = &self.project["graph"];
        let nodes = graph["nodes"].as_array().ok_or("Missing nodes")?;
        for n in nodes {
            let id = n["id"].as_str().ok_or("Missing ID")?.to_owned();
            let mut on = self.selected.contains(&id);
            if ui
                .checkbox(&mut on, format!("{} · {} → {}", n["type"], id, n["parent"]))
                .changed()
            {
                self.selected.retain(|x| x != &id);
                if on {
                    self.selected.push(id)
                }
            }
        }
        let mut op = Value::Null;
        if let Some(first) = nodes.iter().find(|n| {
            self.selected
                .iter()
                .any(|i| Some(i.as_str()) == n["id"].as_str())
        }) {
            if ui.button("Group selection").clicked() {
                let id = (1..)
                    .map(|i| format!("group-{i}"))
                    .find(|s| nodes.iter().all(|n| n["id"].as_str() != Some(s.as_str())))
                    .unwrap();
                op = json!({"graph":graph,"ids":self.selected,"newGroup":id});
            }
            let mut enabled = first["enabled"].as_bool().unwrap_or(false);
            if ui.checkbox(&mut enabled, "Enabled").changed() {
                op = json!({"graph":graph,"ids":self.selected,"patch":{"enabled":enabled}})
            }
            let def = self.contract["definitions"]
                .as_array()
                .and_then(|defs| defs.iter().find(|d| d["type"] == first["type"]))
                .ok_or("Unknown node")?;
            ui.label(def["description"].as_str().unwrap_or(""));
            for key in ["strength", "rate"] {
                let spec = &def["parameters"][key];
                let range = spec["min"].as_f64().ok_or("Lower bound")?
                    ..=spec["max"].as_f64().ok_or("Upper bound")?;
                let label = spec["label"].as_str().unwrap_or(key);
                let mut value = first[key].as_f64().ok_or("Invalid parameter")?;
                if ui
                    .add(
                        egui::DragValue::new(&mut value)
                            .speed(spec["step"].as_f64().unwrap_or(0.01))
                            .range(range)
                            .prefix(format!("{label} ")),
                    )
                    .changed()
                {
                    op = json!({"graph":graph,"ids":self.selected,"patch":{(key):value}});
                }
            }
        }
        if !op.is_null() {
            let next: Value = post("edit", op)?.into_json()?;
            self.project["graph"] = next;
            self.preview = None;
        }
        let count = self.frame_count()?;
        let mut frame = (self.progress * f64::from(count - 1)).round() as u32;
        ui.add(egui::Slider::new(&mut frame, 0..=count - 1).text("Frame"));
        let t = morffxx_core::progress(frame, count).ok_or("Invalid frame")?;
        if t != self.progress {
            self.preview = None;
            self.progress = t;
        }
        if ui.button("Render frame").clicked() {
            self.render(ui.ctx())?
        }
        if self.export.is_some() {
            ui.label("Exporting…");
        } else if ui
            .add_enabled(
                !self.project["images"].is_null(),
                egui::Button::new("Export to new file"),
            )
            .clicked()
        {
            let filename = if self.project["outputFormat"] == "PNG" {
                "frame.png"
            } else {
                "clip.mp4"
            };
            if let Some(path) = rfd::FileDialog::new().set_file_name(filename).save_file() {
                let (tx, rx) = std::sync::mpsc::channel();
                let ctx = ui.ctx().clone();
                let project = self.project.clone();
                let progress = self.progress;
                self.export = Some(rx);
                std::thread::spawn(move || {
                    let status = match export_file(&path, project, progress) {
                        Ok(()) => format!("Saved {}", path.display()),
                        Err(error) => error.to_string(),
                    };
                    let _ = tx.send(status);
                    ctx.request_repaint();
                });
            }
        }
        Ok(())
    }
}
impl eframe::App for Studio {
    fn update(&mut self, ctx: &egui::Context, _: &mut eframe::Frame) {
        if let Some(status) = self.export.as_ref().and_then(|rx| rx.try_recv().ok()) {
            self.message = status;
            self.export = None;
        }
        ctx.set_visuals(egui::Visuals::dark());
        egui::SidePanel::left("controls")
            .resizable(true)
            .show(ctx, |ui| {
                egui::ScrollArea::vertical().show(ui, |ui| {
                    if let Err(e) = self.controls(ui) {
                        self.message = e.to_string()
                    }
                    if !self.message.is_empty() && ui.button(&self.message).clicked() {
                        self.message.clear()
                    }
                });
            });
        egui::CentralPanel::default().show(ctx, |ui| {
            if let Some(tex) = &self.preview {
                ui.add(egui::Image::new(tex).max_size(ui.available_size()));
            }
        });
    }
}
fn main() -> eframe::Result<()> {
    eframe::run_native(
        "morffxx Desktop",
        Default::default(),
        Box::new(|_| {
            Ok(Box::new(Studio {
                progress: 0.5,
                ..Default::default()
            }))
        }),
    )
}
