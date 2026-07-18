"""Paso 3: exporta el mejor checkpoint a ONNX (para onnxruntime-web en el navegador) y
verifica que la salida del grafo ONNX coincide con la del modelo PyTorch original antes
de copiarlo a public/models/. Si no coincide dentro de tolerancia, el script falla en vez
de dejar un modelo silenciosamente roto en la app.
"""

import json
import shutil
from pathlib import Path

import numpy as np
import onnxruntime as ort
import timm
import torch
from PIL import Image
from torchvision import transforms

CHECKPOINT_DIR = Path(__file__).parent / "checkpoints"
DATA_DIR = Path(__file__).parent / "data"
PUBLIC_MODELS_DIR = Path(__file__).parent.parent / "public" / "models"
MODEL_NAME = "potato-vision-v1"
IMAGE_SIZE = 224
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]


def load_model(class_to_idx: dict[str, int]) -> torch.nn.Module:
    model = timm.create_model("mobilenetv3_small_100", pretrained=False, num_classes=len(class_to_idx))
    state_dict = torch.load(CHECKPOINT_DIR / "best.pt", map_location="cpu")
    model.load_state_dict(state_dict)
    model.eval()
    return model


def sample_val_images(class_to_idx: dict[str, int], per_class: int = 2) -> list[tuple[Path, int]]:
    for split in ("test", "val", "validation"):
        val_dir = DATA_DIR / split
        if val_dir.exists():
            break
    else:
        raise SystemExit("No se encontró split de validación en ml/data/.")

    samples: list[tuple[Path, int]] = []
    for class_name, idx in class_to_idx.items():
        class_dir = val_dir / class_name
        files = sorted(class_dir.glob("*.jpg"))[:per_class]
        samples.extend((f, idx) for f in files)
    return samples


def preprocess(image_path: Path) -> np.ndarray:
    tf = transforms.Compose([
        transforms.Resize(int(IMAGE_SIZE * 1.14)),
        transforms.CenterCrop(IMAGE_SIZE),
        transforms.ToTensor(),
        transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
    ])
    image = Image.open(image_path).convert("RGB")
    tensor = tf(image).unsqueeze(0)
    return tensor.numpy()


def main() -> None:
    classes_path = CHECKPOINT_DIR / "classes.json"
    if not classes_path.exists():
        raise SystemExit(f"No se encontró {classes_path}. Corre train.py primero.")
    class_to_idx = json.loads(classes_path.read_text(encoding="utf-8"))

    model = load_model(class_to_idx)

    PUBLIC_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    onnx_path = PUBLIC_MODELS_DIR / f"{MODEL_NAME}.onnx"

    dummy_input = torch.randn(1, 3, IMAGE_SIZE, IMAGE_SIZE)
    torch.onnx.export(
        model,
        dummy_input,
        str(onnx_path),
        input_names=["pixel_values"],
        output_names=["logits"],
        dynamic_axes={"pixel_values": {0: "batch"}, "logits": {0: "batch"}},
        opset_version=17,
        dynamo=False,
    )
    print(f"Exportado a {onnx_path}")

    # Verificación de paridad: mismas imágenes de validación por PyTorch y por ONNX Runtime.
    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    samples = sample_val_images(class_to_idx)
    if not samples:
        raise SystemExit("No hay imágenes de validación para verificar paridad.")

    max_diff = 0.0
    mismatches = 0
    idx_to_class = {v: k for k, v in class_to_idx.items()}
    for image_path, true_idx in samples:
        input_array = preprocess(image_path)
        with torch.no_grad():
            torch_logits = model(torch.from_numpy(input_array)).numpy()
        onnx_logits = session.run(["logits"], {"pixel_values": input_array})[0]

        diff = float(np.abs(torch_logits - onnx_logits).max())
        max_diff = max(max_diff, diff)
        torch_pred = int(torch_logits.argmax())
        onnx_pred = int(onnx_logits.argmax())
        status = "OK" if torch_pred == onnx_pred else "MISMATCH"
        if torch_pred != onnx_pred:
            mismatches += 1
        print(f"  {image_path.name}: real={idx_to_class[true_idx]} torch={idx_to_class[torch_pred]} onnx={idx_to_class[onnx_pred]} [{status}] (diff={diff:.6f})")

    print(f"\nDiferencia máxima de logits PyTorch vs ONNX: {max_diff:.6f}")
    if max_diff > 1e-3 or mismatches > 0:
        raise SystemExit(
            f"Paridad PyTorch/ONNX falló (diff={max_diff:.6f}, {mismatches} predicciones distintas). "
            "No se confirma el modelo exportado."
        )
    print("Paridad verificada: el modelo ONNX coincide con PyTorch.")

    labels_path = PUBLIC_MODELS_DIR / f"{MODEL_NAME}.labels.json"
    labels_path.write_text(
        json.dumps({"classOrder": [idx_to_class[i] for i in range(len(idx_to_class))]}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Etiquetas guardadas en {labels_path}")

    size_mb = onnx_path.stat().st_size / (1024 * 1024)
    print(f"\nTamaño del modelo: {size_mb:.1f} MB")


if __name__ == "__main__":
    main()
