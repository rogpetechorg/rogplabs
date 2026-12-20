"""Prepare o brief e gere um preview estático no repositório que possui a página."""
import argparse
from html import escape
import json
from pathlib import Path
import re
import tempfile
from urllib.parse import urlsplit

SUPPORT = Path(__file__).resolve().parents[1]
ROOT = SUPPORT.parent if SUPPORT.name == ".rogp-orca" else SUPPORT
MARKER = "<!-- Preview gerado por landing_page.py -->"
FIELDS = ("titulo", "descricao", "publico", "cta", "destino", "fonte")
STYLE = """
:root{color-scheme:light;background:#f8f7f2;color:#172521;font:1rem/1.6 system-ui,sans-serif}
*{box-sizing:border-box}
body{margin:0}
main{width:min(100% - 2rem,66rem);margin:auto;padding:clamp(2rem,11vw,8rem) 0}
h1{max-width:18ch;margin:0 0 1.25rem;font-size:clamp(2.3rem,7vw,5.5rem);line-height:1.03;overflow-wrap:anywhere}
p{max-width:53ch;margin:0 0 1.75rem;font-size:clamp(1.1rem,2vw,1.3rem);overflow-wrap:anywhere}
a{display:inline-flex;min-height:44px;align-items:center;padding:.7rem 1.4rem;border-radius:.4rem;background:#224e3f;color:white;font-weight:650}
a:focus-visible{outline:3px solid #a74721;outline-offset:4px}
img{display:block;max-width:100%;height:auto;margin-top:2.5rem;border-radius:.6rem}
""".strip()


def locate(slug):
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,63}", slug):
        raise ValueError("Use um slug com letras minúsculas, números e hífens.")
    directory = ROOT / "landings" / slug
    if directory.resolve() != directory:
        raise ValueError("A pasta da landing precisa ficar no projeto, sem links simbólicos.")
    return directory


def read_brief(directory):
    source = directory / "brief.json"
    if source.is_symlink() or source.stat().st_size > 65536:
        raise ValueError("Use um brief.json local com até 64 KiB.")
    data = json.loads(source.read_text(encoding="utf-8"))
    for field in FIELDS:
        value = data.get(field)
        if not isinstance(value, str) or not value.strip() or len(value) > 2500:
            raise ValueError(f"Preencha {field} com o conteúdo e a fonte da oferta.")
    target = urlsplit(data["destino"])
    if target.scheme != "https" or not target.hostname or target.username or target.password:
        raise ValueError("O destino do CTA precisa ser uma URL HTTPS válida da oferta.")
    return data


def hero(directory, data):
    image = data.get("imagem")
    if image is None:
        return ""
    path = directory / image["arquivo"]
    if not path.is_relative_to(directory) or path.resolve() != path or not path.is_file():
        raise ValueError("A imagem precisa ser um arquivo da pasta da landing.")
    if path.suffix.lower() not in {".avif", ".webp", ".jpg", ".jpeg", ".png"}:
        raise ValueError("Use o arquivo raster aprovado para a imagem.")
    width, height = image["largura"], image["altura"]
    if type(width) is not int or type(height) is not int or min(width, height) < 1:
        raise ValueError("Informe as dimensões reais da imagem.")
    return f'<img src="{escape(image["arquivo"])}" width="{width}" height="{height}" alt="{escape(image["alt"])}">'


def render(directory):
    data = read_brief(directory)
    title = escape(data["titulo"])
    description = escape(data["descricao"])
    image = hero(directory, data)
    return f"""<!doctype html>
{MARKER}
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="description" content="{description}">
<title>{title}</title>
<style>{STYLE}</style>
</head>
<body>
<main>
<h1>{title}</h1>
<p>{description}</p>
<a href="{escape(data["destino"])}">{escape(data["cta"])}</a>
{image}
</main>
</body>
</html>
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("acao", choices=("iniciar", "gerar"))
    parser.add_argument("slug")
    args = parser.parse_args()
    try:
        dest = locate(args.slug)
        if args.acao == "iniciar":
            dest.mkdir(parents=True, exist_ok=True)
            output = dest / "brief.json"
            with output.open("x", encoding="utf-8") as stream:
                json.dump({**dict.fromkeys(FIELDS, ""), "imagem": None}, stream, indent=2)
                stream.write("\n")
        else:
            output = dest / "index.html"
            if output.is_symlink():
                raise ValueError("O destino do preview é um link simbólico.")
            if output.exists():
                with output.open(encoding="utf-8") as current:
                    prefix = current.read(128)
                if MARKER not in prefix:
                    raise ValueError("Já existe um index.html editado no projeto. Use outra campanha.")
            content = render(dest)
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=dest, delete=False) as tmp:
                tmp.write(content)
            Path(tmp.name).replace(output)
        print(output)
    except (OSError, ValueError, TypeError, KeyError) as exc:
        parser.exit(1, f"Landing indisponível: {exc}\n")


if __name__ == "__main__":
    main()
