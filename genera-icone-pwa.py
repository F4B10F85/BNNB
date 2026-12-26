from pathlib import Path
from PIL import Image

folder = Path(__file__).parent / "client-app" / "IMAGES"

source_path = folder / "BN-app-icon.png"

if not source_path.exists():
    raise FileNotFoundError(f"Immagine non trovata: {source_path}")

# Immagine originale con trasparenza
image = Image.open(source_path).convert("RGBA")

# Generazione icone per smartphone con sfondo bianco
icons = {
    "icon-192.png": 192,
    "icon-512.png": 512,
    "apple-touch-icon.png": 180
}

for filename, size in icons.items():

    resized = image.resize(
        (size, size),
        Image.Resampling.LANCZOS
    )

    # Creazione sfondo bianco
    background = Image.new("RGBA", (size, size), "#FFFFFF")

    # Sovrapposizione del logo mantenendo la trasparenza
    background.alpha_composite(resized)

    # Salvataggio PNG senza trasparenza
    background.convert("RGB").save(folder / filename, "PNG")

    print(f"Creato: {filename}")

print("Icone smartphone aggiornate.")
print("Favicon PC lasciata invariata.")