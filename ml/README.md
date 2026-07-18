# Fine-tuning del modelo de visión local (papa: rancha / alternariosis / sana)

Pipeline separado del proyecto Next.js (no toca `package.json` ni `node_modules`).
Produce `public/models/potato-vision-v1.onnx`, consumido por `lib/local/vision-local.ts`
para diagnóstico **on-device**, sin depender de Gemini ni de red.

No se entrena ningún modelo desde cero: se parte de MobileNetV3-Small preentrenado en
ImageNet (vía `timm`) y solo se ajustan sus pesos a las 3 clases de papa.

## Requisitos

- Python 3.10+ (probado con 3.14).
- GPU NVIDIA opcional pero recomendada (sin GPU, funciona por CPU, solo más lento).

## Instalación

```bash
# 1. PyTorch con CUDA (revisa tu driver con `nvidia-smi`; si tu driver soporta CUDA 12.6+
#    usa cu126, si no, instala la versión CPU-only quitando --index-url)
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu126

# 2. El resto de dependencias
pip install -r ml/requirements.txt
```

## Pasos (en orden)

```bash
python ml/prepare_dataset.py   # descarga PlantVillage (HF), filtra papa, guarda en ml/data/
python ml/train.py             # fine-tuning, ~15 épocas por defecto
python ml/export_onnx.py       # exporta a ONNX + verifica paridad + copia a public/models/
```

Tiempos aproximados en una GPU tipo RTX 4060 (8GB): descarga del dataset filtrado a papa,
unos minutos; entrenamiento, 10-20 minutos para ~15 épocas sobre ~2000 imágenes; export,
menos de un minuto. En CPU, cuenta con 3-5x más tiempo de entrenamiento.

`train.py` acepta `--epochs`, `--batch-size`, `--lr` si quieres ajustar.

## Salida

- `public/models/potato-vision-v1.onnx` — el modelo, servido como asset estático por Next.js.
- `public/models/potato-vision-v1.labels.json` — orden exacto de las 3 clases (debe coincidir
  con `VisualClassification` en `lib/agent/vision-v2.ts`).
- `ml/checkpoints/best.pt` + `ml/checkpoints/classes.json` — checkpoint de PyTorch, no se
  usa en producción, solo para re-exportar o seguir entrenando.

## Preprocesamiento — debe coincidir con el navegador

`train.py`/`export_onnx.py` usan resize a 224×224 (con `Resize(256)`+`CenterCrop(224)` en
validación) y normalización ImageNet (`mean=[0.485,0.456,0.406]`, `std=[0.229,0.224,0.225]`).
`lib/local/vision-local.ts` replica exactamente estos mismos números — si alguno cambia acá,
debe cambiar también allá, o el modelo dará predicciones incorrectas en el navegador aunque
la exportación ONNX sea técnicamente válida.

## Fuera de alcance de este pipeline (posible trabajo futuro)

- **Destilación con Gemini**: usar las clasificaciones de `lib/agent/vision-v2.ts` (Gemini)
  como etiquetas para una segunda ronda de fine-tuning sobre fotos reales de celular, en vez
  de depender solo de las imágenes de laboratorio de PlantVillage. Tiene sentido una vez que
  el modelo base (este pipeline) esté validado y haya un set de fotos reales acumulado.
- Ampliar a las categorías `otro_problema` / `incierto` (hoy el modelo local solo distingue
  las 3 clases con etiqueta de enfermedad de papa en PlantVillage).
