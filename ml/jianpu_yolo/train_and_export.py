import shutil
from pathlib import Path
import torch
from ultralytics import YOLO


def main() -> None:
    base = Path(__file__).resolve().parent
    data_yaml = base / "dataset" / "data.yaml"
    if not data_yaml.exists():
        raise FileNotFoundError(f"Missing dataset config: {data_yaml}")

    device = 0 if torch.cuda.is_available() else "cpu"
    print(f"Training YOLO11n on device={device} (CUDA={torch.cuda.is_available()})")

    model = YOLO("yolo11n.pt")
    results = model.train(
        data=str(data_yaml),
        epochs=35,
        imgsz=640,
        batch=16,
        device=device,
        project=str(base / "runs"),
        name="jianpu_yolo11n",
        exist_ok=True,
        workers=4,
        patience=10,
        close_mosaic=5,
        # 简谱对水平/垂直翻转不对称，关闭翻转增强
        fliplr=0.0,
        flipud=0.0,
        degrees=3.0,
        scale=0.25,
    )
    print("Training finished:", results.save_dir)

    best_pt = Path(results.save_dir) / "weights" / "best.pt"
    best_model = YOLO(str(best_pt))
    onnx_path = Path(
        best_model.export(
            format="onnx",
            imgsz=640,
            simplify=True,
            opset=17,
            dynamic=False,
        )
    )
    print("Exported ONNX:", onnx_path)

    target_dir = base.parent.parent / "public" / "models"
    target_dir.mkdir(parents=True, exist_ok=True)
    target_onnx = target_dir / "jianpu-yolo.onnx"
    shutil.copy2(onnx_path, target_onnx)
    print(f"Copied model to {target_onnx} ({target_onnx.stat().st_size / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    main()
