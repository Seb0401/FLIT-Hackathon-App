"""Paso 2: fine-tuning de MobileNetV3-Small (preentrenado en ImageNet vía timm) sobre
las 3 clases de papa preparadas por prepare_dataset.py. No se entrena nada desde cero:
solo se ajustan los pesos de un backbone ya entrenado a nuestro problema puntual.
"""

import argparse
import json
from pathlib import Path

import timm
import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torchvision import datasets, transforms
from tqdm import tqdm

DATA_DIR = Path(__file__).parent / "data"
CHECKPOINT_DIR = Path(__file__).parent / "checkpoints"
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]
IMAGE_SIZE = 224

# Mismo orden que VisualClassification en lib/agent/vision-v2.ts (subconjunto de papa).
CLASS_ORDER = ["rancha_compatible", "alternariosis_compatible", "sana"]


def pick_val_dir() -> Path:
    for candidate in ("test", "val", "validation"):
        path = DATA_DIR / candidate
        if path.exists():
            return path
    raise SystemExit(
        f"No se encontró un split de validación en {DATA_DIR} (se esperaba test/val/validation). "
        "Corre prepare_dataset.py primero."
    )


def build_transforms():
    train_tf = transforms.Compose([
        transforms.RandomResizedCrop(IMAGE_SIZE, scale=(0.7, 1.0)),
        transforms.RandomHorizontalFlip(),
        transforms.ColorJitter(brightness=0.25, contrast=0.25, saturation=0.2),
        transforms.ToTensor(),
        transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
    ])
    val_tf = transforms.Compose([
        transforms.Resize(int(IMAGE_SIZE * 1.14)),
        transforms.CenterCrop(IMAGE_SIZE),
        transforms.ToTensor(),
        transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
    ])
    return train_tf, val_tf


def ordered_class_to_idx(dataset_classes: list[str]) -> dict[str, int]:
    missing = set(CLASS_ORDER) - set(dataset_classes)
    if missing:
        raise SystemExit(f"Faltan carpetas de clase en los datos: {missing}. Encontradas: {dataset_classes}")
    return {name: index for index, name in enumerate(CLASS_ORDER)}


def remap_targets(dataset: datasets.ImageFolder, class_to_idx: dict[str, int]) -> None:
    # ImageFolder asigna índices alfabéticamente; los forzamos al orden de CLASS_ORDER
    # para que coincida exactamente con VisualClassification en el resto del proyecto.
    old_idx_to_class = {v: k for k, v in dataset.class_to_idx.items()}
    dataset.samples = [(path, class_to_idx[old_idx_to_class[old_idx]]) for path, old_idx in dataset.samples]
    dataset.targets = [label for _, label in dataset.samples]
    dataset.class_to_idx = class_to_idx


def confusion_matrix(preds: list[int], targets: list[int], num_classes: int) -> list[list[int]]:
    matrix = [[0] * num_classes for _ in range(num_classes)]
    for target, pred in zip(targets, preds):
        matrix[target][pred] += 1
    return matrix


def print_classification_report(preds: list[int], targets: list[int], target_names: list[str]) -> None:
    num_classes = len(target_names)
    matrix = confusion_matrix(preds, targets, num_classes)
    print(f"{'clase':<28}{'precision':>10}{'recall':>10}{'f1':>10}{'soporte':>10}")
    for class_idx, name in enumerate(target_names):
        tp = matrix[class_idx][class_idx]
        predicted_positive = sum(matrix[row][class_idx] for row in range(num_classes))
        actual_positive = sum(matrix[class_idx])
        precision = tp / predicted_positive if predicted_positive else 0.0
        recall = tp / actual_positive if actual_positive else 0.0
        f1 = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
        print(f"{name:<28}{precision:>10.3f}{recall:>10.3f}{f1:>10.3f}{actual_positive:>10d}")


def evaluate(model, loader, device) -> tuple[float, list[int], list[int]]:
    model.eval()
    correct, total = 0, 0
    all_preds, all_targets = [], []
    with torch.no_grad():
        for images, targets in loader:
            images, targets = images.to(device), targets.to(device)
            outputs = model(images)
            preds = outputs.argmax(dim=1)
            correct += (preds == targets).sum().item()
            total += targets.size(0)
            all_preds.extend(preds.cpu().tolist())
            all_targets.extend(targets.cpu().tolist())
    return correct / max(1, total), all_preds, all_targets


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--epochs", type=int, default=15)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=3e-4)
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Usando dispositivo: {device}")

    train_tf, val_tf = build_transforms()
    train_dir = DATA_DIR / "train"
    if not train_dir.exists():
        raise SystemExit(f"No se encontró {train_dir}. Corre prepare_dataset.py primero.")
    val_dir = pick_val_dir()

    train_dataset = datasets.ImageFolder(train_dir, transform=train_tf)
    val_dataset = datasets.ImageFolder(val_dir, transform=val_tf)

    class_to_idx = ordered_class_to_idx(sorted(train_dataset.class_to_idx.keys()))
    remap_targets(train_dataset, class_to_idx)
    remap_targets(val_dataset, class_to_idx)
    print(f"Clases (orden fijo): {class_to_idx}")
    print(f"Train: {len(train_dataset)} imágenes · Val: {len(val_dataset)} imágenes")

    train_loader = DataLoader(train_dataset, batch_size=args.batch_size, shuffle=True, num_workers=2, pin_memory=True)
    val_loader = DataLoader(val_dataset, batch_size=args.batch_size, shuffle=False, num_workers=2, pin_memory=True)

    model = timm.create_model("mobilenetv3_small_100", pretrained=True, num_classes=len(CLASS_ORDER))
    model.to(device)

    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)
    criterion = nn.CrossEntropyLoss()

    CHECKPOINT_DIR.mkdir(parents=True, exist_ok=True)
    best_acc = 0.0

    for epoch in range(1, args.epochs + 1):
        model.train()
        running_loss = 0.0
        for images, targets in tqdm(train_loader, desc=f"Época {epoch}/{args.epochs}"):
            images, targets = images.to(device), targets.to(device)
            optimizer.zero_grad()
            outputs = model(images)
            loss = criterion(outputs, targets)
            loss.backward()
            optimizer.step()
            running_loss += loss.item() * images.size(0)
        scheduler.step()

        val_acc, _, _ = evaluate(model, val_loader, device)
        train_loss = running_loss / len(train_dataset)
        print(f"Época {epoch}: loss={train_loss:.4f} · val_acc={val_acc:.4f}")

        if val_acc > best_acc:
            best_acc = val_acc
            torch.save(model.state_dict(), CHECKPOINT_DIR / "best.pt")
            print(f"  → nuevo mejor checkpoint guardado (val_acc={val_acc:.4f})")

    with open(CHECKPOINT_DIR / "classes.json", "w", encoding="utf-8") as handle:
        json.dump(class_to_idx, handle, ensure_ascii=False, indent=2)

    # Reporte final con el mejor checkpoint.
    model.load_state_dict(torch.load(CHECKPOINT_DIR / "best.pt", map_location=device))
    val_acc, preds, targets = evaluate(model, val_loader, device)
    idx_to_class = {v: k for k, v in class_to_idx.items()}
    target_names = [idx_to_class[i] for i in range(len(CLASS_ORDER))]
    print(f"\n=== Mejor accuracy de validación: {val_acc:.4f} ===")
    print_classification_report(preds, targets, target_names)
    print("\nMatriz de confusión (filas=real, columnas=predicho):")
    print(" " * 12 + "".join(f"{name[:10]:>12}" for name in target_names))
    matrix = confusion_matrix(preds, targets, len(target_names))
    for name, row in zip(target_names, matrix):
        print(f"{name[:10]:<12}" + "".join(f"{value:>12d}" for value in row))


if __name__ == "__main__":
    main()
