"""Paso 1: descarga PlantVillage (Hugging Face), filtra solo papa (Potato) y guarda
las imagenes en disco en formato ImageFolder (train/<clase>/*.jpg, val/<clase>/*.jpg),
listas para torchvision.datasets.ImageFolder en train.py.

Las 3 clases de salida son EXACTAMENTE las que usa el resto del proyecto
(lib/data/potato-visual-scope.ts / lib/agent/vision-v2.ts):
  - rancha_compatible        <- "Potato___Late_blight"
  - alternariosis_compatible <- "Potato___Early_blight"
  - sana                     <- "Potato___healthy"
"""

import re
from pathlib import Path

from datasets import load_dataset
from tqdm import tqdm

DATA_DIR = Path(__file__).parent / "data"
DATASET_ID = "BrandonFors/Plant-Diseases-PlantVillage-Dataset"

CLASS_MAP = [
    (re.compile(r"^potato.*late", re.IGNORECASE), "rancha_compatible"),
    (re.compile(r"^potato.*early", re.IGNORECASE), "alternariosis_compatible"),
    (re.compile(r"^potato.*healthy", re.IGNORECASE), "sana"),
]


def map_label_to_class(label_name: str) -> str | None:
    for pattern, class_name in CLASS_MAP:
        if pattern.search(label_name):
            return class_name
    return None


def save_split(dataset, label_names: list[str], split_name: str) -> dict[str, int]:
    counts: dict[str, int] = {}
    for index, row in enumerate(tqdm(dataset, desc=f"Guardando {split_name}")):
        label_name = label_names[row["label"]]
        class_name = map_label_to_class(label_name)
        if class_name is None:
            continue
        out_dir = DATA_DIR / split_name / class_name
        out_dir.mkdir(parents=True, exist_ok=True)
        image = row["image"].convert("RGB")
        image.save(out_dir / f"{split_name}_{index}.jpg", quality=92)
        counts[class_name] = counts.get(class_name, 0) + 1
    return counts


def main() -> None:
    print(f"Descargando {DATASET_ID} desde Hugging Face (puede tardar varios minutos la primera vez)...")
    dataset = load_dataset(DATASET_ID)
    print("Splits disponibles:", list(dataset.keys()))

    label_names = dataset[list(dataset.keys())[0]].features["label"].names
    potato_labels = [name for name in label_names if map_label_to_class(name) is not None]
    print("Etiquetas de papa detectadas:", potato_labels)
    if not potato_labels:
        raise SystemExit(f"No se encontraron etiquetas de papa entre: {label_names}")

    counts_by_split = {}
    for split_name in dataset.keys():
        counts_by_split[split_name] = save_split(dataset[split_name], label_names, split_name)

    print("\nResumen de imágenes guardadas:")
    for split_name, counts in counts_by_split.items():
        total = sum(counts.values())
        print(f"  {split_name}: {counts} (total {total})")

    if not any(counts_by_split.values()):
        raise SystemExit("No se guardó ninguna imagen de papa.")

    print(f"\nListo. Datos guardados en {DATA_DIR}")


if __name__ == "__main__":
    main()
