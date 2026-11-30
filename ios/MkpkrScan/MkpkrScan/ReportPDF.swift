import UIKit

/// Informe en PDF del escaneo: plano con cotas, paredes, huecos, instalaciones y medidas sueltas.
enum ReportPDF {
    static func make(_ rec: ScanRecord, plan: UIImage?) -> Data {
        let page = CGRect(x: 0, y: 0, width: 595, height: 842)   // A4 a 72 ppp
        let m: CGFloat = 40
        let sum = rec.summary
        let renderer = UIGraphicsPDFRenderer(bounds: page)
        return renderer.pdfData { ctx in
            var y: CGFloat = m
            var pageNo = 0

            func footer() {
                let s = "Mkpkr Scan · \(rec.name) · página \(pageNo)" as NSString
                s.draw(at: CGPoint(x: m, y: page.height - 28), withAttributes: [.font: UIFont.systemFont(ofSize: 8), .foregroundColor: UIColor.gray])
            }
            func newPage() {
                ctx.beginPage()
                pageNo += 1
                y = m
                footer()
            }
            func need(_ h: CGFloat) {
                if y + h > page.height - m - 16 { newPage() }
            }
            func text(_ s: String, size: CGFloat = 10, bold: Bool = false, color: UIColor = .black, indent: CGFloat = 0, gap: CGFloat = 3) {
                let attr: [NSAttributedString.Key: Any] = [.font: bold ? UIFont.boldSystemFont(ofSize: size) : UIFont.systemFont(ofSize: size), .foregroundColor: color]
                let w = page.width - 2 * m - indent
                let box = (s as NSString).boundingRect(with: CGSize(width: w, height: 10000), options: [.usesLineFragmentOrigin], attributes: attr, context: nil)
                let h = ceil(box.height)
                need(h)
                (s as NSString).draw(with: CGRect(x: m + indent, y: y, width: w, height: h), options: [.usesLineFragmentOrigin], attributes: attr, context: nil)
                y += h + gap
            }
            func heading(_ s: String) {
                need(40)
                y += 8
                text(s.uppercased(), size: 9, bold: true, color: .darkGray, gap: 2)
                let line = UIBezierPath()
                line.move(to: CGPoint(x: m, y: y))
                line.addLine(to: CGPoint(x: page.width - m, y: y))
                UIColor.lightGray.setStroke()
                line.lineWidth = 0.5
                line.stroke()
                y += 6
            }
            func row(_ left: String, _ right: String) {
                let font = UIFont.systemFont(ofSize: 10)
                let mono = UIFont.monospacedDigitSystemFont(ofSize: 10, weight: .regular)
                let wl = (page.width - 2 * m) * 0.42, wr = (page.width - 2 * m) * 0.58
                let hl = ceil((left as NSString).boundingRect(with: CGSize(width: wl, height: 10000), options: [.usesLineFragmentOrigin], attributes: [.font: font], context: nil).height)
                let hr = ceil((right as NSString).boundingRect(with: CGSize(width: wr, height: 10000), options: [.usesLineFragmentOrigin], attributes: [.font: mono], context: nil).height)
                let h = max(hl, hr)
                need(h)
                (left as NSString).draw(with: CGRect(x: m, y: y, width: wl, height: h), options: [.usesLineFragmentOrigin], attributes: [.font: font, .foregroundColor: UIColor.black], context: nil)
                (right as NSString).draw(with: CGRect(x: m + wl, y: y, width: wr, height: h), options: [.usesLineFragmentOrigin], attributes: [.font: mono, .foregroundColor: UIColor.darkGray], context: nil)
                y += h + 4
            }

            newPage()
            text(rec.name, size: 20, bold: true, gap: 2)
            let df = DateFormatter()
            df.locale = Locale(identifier: "es_ES")
            df.dateStyle = .long
            df.timeStyle = .short
            text("Toma de medidas con LiDAR · \(df.string(from: rec.date))", size: 10, color: .darkGray, gap: 10)

            if let plan {
                let side = min(page.width - 2 * m, 400)
                plan.draw(in: CGRect(x: (page.width - side) / 2, y: y, width: side, height: side))
                y += side + 6
                text("Cotas en cm. Las letras nombran cada pared; los círculos son instalaciones (A agua, D desagüe, E enchufe, H humos, G gas).", size: 8, color: .gray)
            }

            heading("Resumen")
            row("Superficie", m2(sum.area))
            row("Perímetro de pared", meters(sum.perimeter))
            row("Altura libre", cm(sum.height))

            let issues = sum.qualityIssues(wallPhotos: rec.wallPhotos)
            if !issues.isEmpty {
                heading("A revisar")
                for i in issues { text("• " + i, size: 9, color: UIColor(red: 0.6, green: 0.35, blue: 0, alpha: 1)) }
            }

            heading("Paredes")
            for (i, w) in sum.walls.enumerated() {
                var v = sum.isOpen(i) ? "lado abierto · \(cm(w.length))" : "escáner \(cm(w.length))"
                if let real = rec.realLengths[i] {
                    v += " · láser " + String(format: "%.1f cm", real).replacingOccurrences(of: ".", with: ",")
                }
                row("Pared \(RoomSummary.letter(i))", v)
            }

            if !sum.openings.isEmpty {
                heading("Puertas y ventanas")
                for o in sum.openings {
                    var v = "\(cm(o.width)) × \(cm(o.height))"
                    if o.kind == .ventana { v += " · antepecho \(cm(o.sill))" }
                    let place = sum.describe(o)
                    row(o.kind.title, place.isEmpty ? v : v + "\n" + place)
                }
            }

            heading("Instalaciones")
            if rec.fixtures.isEmpty { text("Sin instalaciones marcadas.", color: .gray) }
            for f in rec.fixtures {
                row(f.kind.title + (f.source == .auto ? " (detectada, revisar)" : ""), sum.describe(f))
            }

            if !sum.objects.isEmpty {
                heading("Detectado en la cocina")
                for o in sum.objects {
                    row(o.name, "\(Int((o.size.x * 100).rounded())) × \(Int((o.size.z * 100).rounded())) × \(Int((o.size.y * 100).rounded())) cm (ancho × fondo × alto)")
                }
            }

            if !rec.measures.isEmpty {
                heading("Medidas sueltas")
                for mm in rec.measures {
                    row(mm.label, String(format: "%.1f cm", mm.centimeters).replacingOccurrences(of: ".", with: ","))
                }
            }

            y += 10
            text("Medidas tomadas con el sensor LiDAR del iPhone: orientativas (±1–3 cm). Confirma con láser las que decidan la fabricación.", size: 8, color: .gray)
        }
    }
}
