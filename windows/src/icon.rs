// Версия: 1.0 (21.12)
// Значок приложения: общий для трея, окна, панели задач и ресурса exe (build.rs).

/// Квадратная иконка RGBA: круг цвета приложения (#8F7FB8) со светлой «точкой» внутри. Чистая функция — проверяется тестом.
pub fn icon_rgba(size: u32) -> Vec<u8> {
    let mut px = vec![0u8; (size * size * 4) as usize];
    let c = (size as f32 - 1.0) / 2.0;
    let outer = size as f32 / 2.0 - 0.5;
    let inner = outer * 0.38;
    for y in 0..size {
        for x in 0..size {
            let d = ((x as f32 - c).powi(2) + (y as f32 - c).powi(2)).sqrt();
            let i = ((y * size + x) * 4) as usize;
            if d <= inner {
                px[i..i + 4].copy_from_slice(&[0xF3, 0xEF, 0xFA, 0xFF]);
            } else if d <= outer {
                px[i..i + 4].copy_from_slice(&[0x8F, 0x7F, 0xB8, 0xFF]);
            } else if d <= outer + 1.0 {
                // сглаженный край
                let a = ((outer + 1.0 - d) * 255.0) as u8;
                px[i..i + 4].copy_from_slice(&[0x8F, 0x7F, 0xB8, a]);
            }
        }
    }
    px
}
