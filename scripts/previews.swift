// From the portfolio root, run swift scripts/previews.swift.
// Optional argument: a local Robot Cues checkout to build its iPad sharing card.
import AppKit

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent("docs")
let W = 1200, H = 630
let paper = NSRect(x: 0, y: 0, width: W, height: H)

func ink(_ hex: Int) -> NSColor {
    NSColor(srgbRed: CGFloat(hex >> 16) / 255, green: CGFloat((hex >> 8) & 255) / 255,
            blue: CGFloat(hex & 255) / 255, alpha: 1)
}
func box(_ x: CGFloat, _ top: CGFloat, _ w: CGFloat, _ h: CGFloat) -> NSRect {
    NSRect(x: x, y: 630-top-h, width: w, height: h)
}
func rounded(_ b: NSRect, _ r: CGFloat, _ color: Int) {
    ink(color).setFill()
    NSBezierPath(roundedRect: b, xRadius: r, yRadius: r).fill()
}
func layer(_ draw: () -> Void) {
    NSGraphicsContext.saveGraphicsState()
    draw()
    NSGraphicsContext.restoreGraphicsState()
}
func tilt(_ angle: CGFloat, _ b: NSRect, _ draw: () -> Void) {
    layer {
        let tr = NSAffineTransform()
        tr.translateX(by: b.midX, yBy: b.midY)
        tr.rotate(byDegrees: angle)
        tr.translateX(by: -b.midX, yBy: -b.midY)
        tr.concat()
        draw()
    }
}
func label(_ text: String, _ y: CGFloat, _ size: CGFloat, _ color: Int,
           x: CGFloat = 78, weight: NSFont.Weight = .semibold, kern: CGFloat = -0.036) {
    let s = NSAttributedString(string: text, attributes: [
        .font: NSFont.systemFont(ofSize: size, weight: weight),
        .foregroundColor: ink(color), .kern: size * kern
    ])
    precondition(s.size().width + x < 1199, "Line too long: " + text)
    s.draw(at: NSPoint(x: x, y: 630-y-s.size().height))
}
func photo(_ file: String, _ frame: NSRect, crop: NSRect = .zero, dir: URL = root) {
    guard let img = NSImage(contentsOf: dir.appendingPathComponent(file)) else { fatalError(file) }
    img.draw(in: frame, from: crop, operation: .sourceOver, fraction: 1)
}
func shadow() {
    let shade = NSShadow()
    shade.shadowBlurRadius = 28
    shade.shadowOffset = NSSize(width: 0, height: -14)
    shade.shadowColor = ink(0x181926).withAlphaComponent(0.25)
    shade.set()
}
func render(_ url: URL, _ paint: () -> Void) throws {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: W, pixelsHigh: H,
            bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
            bytesPerRow: W*4, bitsPerPixel: 32)!
    let ctx = NSGraphicsContext(bitmapImageRep: bitmap)!
    layer {
        NSGraphicsContext.current = ctx
        ctx.imageInterpolation = .high
        paint()
        ctx.flushGraphics()
    }
    let data = bitmap.representation(using: .jpeg, properties: [.compressionFactor: 0.91])!
    try data.write(to: url, options: .atomic)
    print(url.lastPathComponent, data.count)
}
let carbon = 0x131c2b, blue = 0x145dc4
func signature(_ color: Int = 0x414d63) {
    label("Yang Qian    /    UH Mānoa", 507, 26, color, weight: .medium, kern: -0.013)
}
try render(root.appendingPathComponent("hashtag2action/preview.jpg")) {
    NSGradient(starting: ink(0xf6f6f8), ending: ink(0xf2dac4))!.draw(in: paper, angle: -14)
    label("ICCV 2025 Workshop  ·  Oral", 130, 26, blue, kern: -0.01)
    label("Hashtag2Action", 192, 69, carbon, weight: .bold, kern: -0.049)
    label("Learning actions from", 303, 40, 0x333e50, weight: .medium)
    label("283,582 TikTok clips.", 351, 40, 0x333e50, weight: .medium)
    signature()
    func still(_ x: CGFloat, _ y: CGFloat, _ angle: CGFloat, _ file: String, _ col: CGFloat, _ row: CGFloat, _ rows: CGFloat) {
        let frame = box(x,y,192,273)
        tilt(angle,frame) {
            layer {shadow(); rounded(frame,21,0xffffff)}
            NSBezierPath(roundedRect: frame, xRadius: 21, yRadius: 21).addClip()
            photo(file,frame,crop:NSRect(x: col*206, y: (rows-1-row)*293, width: 206, height: 293))
        }
    }
    still(623,200,13,"assets/actions.webp",0,1,3)
    still(919,200,-13,"hashtag2action/scenes.webp",2,0,4)
    still(771,151,0,"assets/actions.webp",1,1,3)
}
try render(root.appendingPathComponent("vlm-psychophysics/preview.jpg")) {
    let scene = box(0,-80,1200,800)
    photo("assets/covers/pines.webp",scene)
    ink(0x031222).withAlphaComponent(0.38).setFill()
    paper.fill()
    NSGradient(starting: ink(0x08182a).withAlphaComponent(0.97),
               ending: ink(0x08182a).withAlphaComponent(0))!.draw(in: paper, angle: 0)
    let dial = box(739,123,384,384)
    let ring = NSBezierPath(ovalIn: dial)
    layer {
        ring.addClip()
        tilt(-16,dial) { photo("assets/covers/pines.webp",scene) }
    }
    ink(0xffffff).setStroke()
    ring.lineWidth = 2
    ring.stroke()
    for i in 0..<24 {
        let tick = NSBezierPath()
        let a = CGFloat(i) * .pi / 12
        for d: CGFloat in [204, i % 2 == 0 ? 224 : 211] {
            let p = NSPoint(x: dial.midX+cos(a)*d, y: dial.midY+sin(a)*d)
            if d == 204 { tick.move(to:p) } else { tick.line(to:p) }
        }
        tick.lineWidth = i % 2 == 0 ? 3 : 1.4
        tick.stroke()
    }
    label("Video Psychophysics", 121, 31, 0xb9dcff)
    label("25,440 videos.", 189, 78, 0xffffff, weight: .bold)
    label("Five tests.", 278, 78, 0xffffff, weight: .bold)
    signature(0xf6f7fb)
}
func robot(_ demo: URL?) {
    rounded(paper,0,0xe3eeff)
    photo("assets/k1.webp",box(407,45,812,586))
    label("Robot Cues", 108, 33, blue)
    label("When a robot", 188, 76, carbon, weight: .bold)
    label("gives the cue.", 269, 76, blue, weight: .bold)
    signature()
    if let data = demo {
        let outer = box(833,335,312,226)
        tilt(-2,outer) {
            layer {shadow(); rounded(outer,20,0x191e29)}
            rounded(outer.insetBy(dx: 10, dy: 10),12,0xf5f7fa)
            label("Picture memory  ·  Demo",362,15,carbon,x:901,kern:-0.01)
            for (i, animal) in ["cat","dog","lion","tiger","elephant","monkey"].enumerated() {
                let tile = box(862+CGFloat(i % 3)*87,395+CGFloat(i / 3)*69,79,61)
                if i < 2 { rounded(tile.insetBy(dx:-2,dy:-2),9,blue) }
                rounded(tile,8,0xffffff)
                photo("tasks/demo-assets/"+animal+".webp",tile.insetBy(dx:14,dy:5),dir:data)
            }
            rounded(box(944,541,90,3),1.5,carbon)
        }
    }
}
try render(root.appendingPathComponent("robot-cues/preview.jpg")) { robot(nil) }
if CommandLine.arguments.count == 2 {
    let dir = URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent("public")
    try render(dir.appendingPathComponent("assets/study-preview.jpg")) { robot(dir) }
}
try render(root.appendingPathComponent("bin-picking/preview.jpg")) {
    rounded(paper,0,0x092830)
    photo("assets/bpc/rotation.webp",box(557,-8,648,648))
    label("CVPR 2025 · PIRA Workshop", 108, 26, 0x94e7da,kern:-0.01)
    label("OpenCV", 181, 84, 0xffffff, weight:.bold)
    label("Bin Picking", 268, 84, 0xffffff, weight:.bold)
    signature(0xe1f5f3)
}
