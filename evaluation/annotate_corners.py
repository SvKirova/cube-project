import json
from pathlib import Path
import cv2

HERE = Path(__file__).resolve().parent
IMAGES = HERE.parent / "dataset" / "images"
OUTPUT = HERE / "corners.json"

saved = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
points = []

def on_click(event, x, y, flags, param):
    if event == cv2.EVENT_LBUTTONDOWN and len(points) < 4:
        points.append((x, y))

photos = sorted(p for p in IMAGES.rglob("*") if p.suffix.lower() in (".jpg", ".jpeg"))
print(f"Found {len(photos)} photos")
cv2.namedWindow("corners")
cv2.setMouseCallback("corners", on_click)

for number, path in enumerate(photos, 1):
    if path.stem in saved:
        continue
    image = cv2.imread(str(path))
    scale = min(1.0, 800 / max(image.shape[:2]))
    small = cv2.resize(image, None, fx=scale, fy=scale)
    points.clear()
    print(f"{number}/{len(photos)} {path.name}")
    while True:
        view = small.copy()
        for i, p in enumerate(points, 1):
            cv2.circle(view, p, 5, (0, 255, 0), -1)
            cv2.putText(view, str(i), (p[0] + 8, p[1]), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 0), 2)
        cv2.imshow("corners", view)
        key = cv2.waitKey(20) & 0xFF
        if key == ord("r"):
            points.clear()
        elif key == ord("q"):
            raise SystemExit("Stopped. Run again to continue.")
        elif key == 13 and len(points) == 4:  # Enter
            saved[path.stem] = [[x / scale, y / scale] for x, y in points]
            OUTPUT.write_text(json.dumps(saved))
            break

print("All photos are done.")