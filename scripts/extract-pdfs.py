"""Extract numbered questions to a review file; never guesses an answer key."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
PDF_DIR = ROOT / "pdfs"
OUT = ROOT / "src" / "data" / "revisao-pdfs.json"
QUESTION_START = re.compile(r"(?m)^\s*(\d{1,3})[.)]\s+")
OPTION_START = re.compile(r"(?m)^\s*([a-gA-G])[).]\s*")
KEY_MARKER = re.compile(r"(?i)\b(gabarito|respostas corretas|answer key)\b")


def clean(value: str) -> str:
    value = re.sub(r"Parte integrante.*", "", value, flags=re.I | re.S)
    return re.sub(r"\s+", " ", value).strip()


def get_text(pdf: Path) -> str:
    reader = PdfReader(str(pdf))
    text = "\n".join(page.extract_text() or "" for page in reader.pages)
    if text.strip():
        return text
    # OCR is only attempted for image-only PDFs and requires optional packages plus Tesseract.
    try:
        import fitz
        import pytesseract
        from PIL import Image
        from io import BytesIO

        doc = fitz.open(pdf)
        return "\n".join(pytesseract.image_to_string(Image.open(BytesIO(page.get_pixmap(dpi=220).tobytes("png"))), lang="por+eng") for page in doc)
    except Exception as exc:
        raise RuntimeError(f"sem texto extraível; OCR indisponível: {exc}") from exc


def parse_questions(text: str, filename: str) -> list[dict]:
    starts = list(QUESTION_START.finditer(text))
    parsed = []
    for i, match in enumerate(starts):
        block = text[match.end():starts[i + 1].start() if i + 1 < len(starts) else len(text)]
        option_matches = list(OPTION_START.finditer(block))
        if not option_matches:
            continue
        prompt = clean(block[:option_matches[0].start()])
        choices = [clean(block[opt.end():option_matches[j + 1].start() if j + 1 < len(option_matches) else len(block)]) for j, opt in enumerate(option_matches)]
        choices = [choice for choice in choices if choice]
        if not prompt or len(choices) < 2:
            continue
        parsed.append({
            "id": f"pdf-{Path(filename).stem.lower().replace(' ', '-').replace('.', '')}-{int(match.group(1)):03}",
            "enunciado": prompt,
            "tipo": "true-false" if {c.lower() for c in choices} <= {"verdadeiro", "falso", "certo", "errado"} else "multiple-choice",
            "alternativas": choices,
            "gabarito": None,
            "explicacao": None,
            "assunto": Path(filename).stem.replace("Arquitetura de Redes - Teste - ", ""),
            "tags": [],
            "banca": None,
            "orgao": None,
            "cargo": None,
            "ano": None,
            "dificuldade": None,
            "fonte": "pdf",
            "idioma": "pt-BR",
            "urlFonte": None,
            "arquivo": filename,
            "numeroNoPdf": int(match.group(1)),
            "statusRevisao": "gabarito ausente no material fornecido; validar antes de publicar",
        })
    return parsed


def key_map(text: str) -> dict[int, str]:
    marker = KEY_MARKER.search(text)
    if not marker:
        return {}
    section = text[marker.end():]
    return {int(number): letter.upper() for number, letter in re.findall(r"(?m)^\s*(\d{1,3})\s*[).:\-]\s*([a-gA-G])\b", section)}


def normalized_stem(filename: str) -> str:
    stem = Path(filename).stem.lower()
    stem = re.sub(r"(?:[-_ ]+(?:gabarito|respostas?|answer[ -]?key))+$", "", stem)
    return re.sub(r"[^a-z0-9]+", "", stem)


def main() -> int:
    files = sorted(PDF_DIR.glob("*.pdf"))
    if not files:
        print(f"Nenhum PDF encontrado em {PDF_DIR}")
        return 1
    extracted, failed, texts = [], [], {}
    for pdf in files:
        try:
            text = get_text(pdf)
            texts[pdf.name] = text
        except Exception as exc:
            failed.append({"arquivo": pdf.name, "motivo": str(exc)})
    separate_keys = {normalized_stem(name): key_map(text) for name, text in texts.items() if re.search(r"(?i)(gabarito|respostas?|answer[ -]?key)", name)}
    confirmed = 0
    for pdf in files:
        if pdf.name not in texts:
            continue
        text = texts[pdf.name]
        if re.search(r"(?i)(gabarito|respostas?|answer[ -]?key)", pdf.name):
            continue
        questions = parse_questions(text, pdf.name)
        keys = key_map(text) or separate_keys.get(normalized_stem(pdf.stem + " - Gabarito"), {})
        for question in questions:
            letter = keys.get(question["numeroNoPdf"])
            if letter and ord(letter.lower()) - ord('a') < len(question["alternativas"]):
                question["gabarito"] = question["alternativas"][ord(letter.lower()) - ord('a')]
                question["statusRevisao"] = "gabarito identificado no PDF; confirmar correspondência antes de publicar"
                confirmed += 1
        extracted.extend(questions)
        if not questions:
            if not texts[pdf.name].strip():
                failed.append({"arquivo": pdf.name, "motivo": "PDF sem texto e sem OCR disponível"})
            else:
                failed.append({"arquivo": pdf.name, "motivo": "texto lido, mas nenhuma questão numerada foi reconhecida"})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "relatorio": {"pdfs": len(files), "questoesExtraidas": len(extracted), "questoesComGabarito": confirmed, "incertasOuFalhas": failed},
        "questoes": extracted,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"PDFs: {len(files)} | questões extraídas: {len(extracted)} | gabaritos localizados: {confirmed} | falhas/incertas: {len(failed)}")
    for item in failed:
        print(f"- {item['arquivo']}: {item['motivo']}")
    print(f"Relatório salvo em {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
